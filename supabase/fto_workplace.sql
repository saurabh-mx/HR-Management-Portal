-- ============================================================================
-- SASP HR Portal — FTO Workplace Schema & Row-Level Security (RLS)
-- ============================================================================
-- Run this entire script ONCE in your Supabase Dashboard -> SQL Editor.
--
-- What this creates:
--   1. Non-exposed `private` schema helpers that resolve the signed-in officer
--      using server-controlled identities (`auth.identities` for Discord OAuth
--      and `public.auth_credentials` + JWT email for Officer ID logins).
--      Never trusts user-editable `user_metadata`.
--   2. Dedicated tables with RLS enabled (no `anon` access):
--      - public.fto_ranks         (FTH / FTS / FTI / FTO / FTT assignments)
--      - public.fto_interviews    (Interview sheet & repeat-candidate history)
--      - public.fto_trainees      (New-joiner training progress & session logs)
--      - public.fto_guides        (Custom interview questions & training tips)
--      - public.fto_shadow_notes  (Shadow observations from FTT+ officers)
--
-- Rank Hierarchy & Permissions:
--   FTH (5) > FTS (4) > FTI (3) > FTO (2) > FTT (1)
--   - HR, High Command, and Admins receive effective FTH-level access.
--   - FTT (1): Read workplace data + add/delete own shadow notes.
--   - FTO (2) / FTI (3): Log interviews & trainee sessions/checklists (cannot
--     blacklist candidates, override finalized decisions, approve solo
--     clearance, edit guides, manage ranks, or delete core records).
--   - FTS (4) / FTH (5): Full management (assign FTO ranks, edit guides,
--     approve solo clearance, blacklist/override outcomes, delete records).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

-- ─── Private Auth & Rank Resolution Helpers ──────────────────────────────────

CREATE OR REPLACE FUNCTION private.current_employee_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := COALESCE(auth.jwt() ->> 'email', '');
  v_emp_id uuid;
  v_username text;
  v_discord text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  -- 1. Custom Officer ID login: <username>@hr-portal.internal -> auth_credentials
  IF v_email ILIKE '%@hr-portal.internal' THEN
    v_username := split_part(v_email, '@', 1);
    SELECT ac.officer_id INTO v_emp_id
    FROM public.auth_credentials ac
    WHERE lower(ac.username) = lower(v_username)
    LIMIT 1;
    IF v_emp_id IS NOT NULL THEN
      RETURN v_emp_id;
    END IF;
  END IF;

  -- 2. Discord OAuth login: read server-controlled auth.identities (NOT user_metadata)
  SELECT split_part(
    COALESCE(
      i.identity_data ->> 'preferred_username',
      i.identity_data ->> 'user_name',
      i.identity_data ->> 'name'
    ),
    '#',
    1
  )
  INTO v_discord
  FROM auth.identities i
  WHERE i.user_id = v_uid
    AND i.provider = 'discord'
  LIMIT 1;

  IF v_discord IS NOT NULL AND v_discord <> '' THEN
    SELECT e.id INTO v_emp_id
    FROM public.employees e
    WHERE lower(e.discord_tag) = lower(v_discord)
    LIMIT 1;
    IF v_emp_id IS NOT NULL THEN
      RETURN v_emp_id;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.fto_rank_level(p_rank text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE upper(trim(COALESCE(p_rank, '')))
    WHEN 'FTH' THEN 5
    WHEN 'FTS' THEN 4
    WHEN 'FTI' THEN 3
    WHEN 'FTO' THEN 2
    WHEN 'FTT' THEN 1
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION private.parse_fto_rank_from_titles(p_titles text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN COALESCE(p_titles, '') ~* '\mFTH\M' THEN 'FTH'
    WHEN COALESCE(p_titles, '') ~* '\mFTS\M' THEN 'FTS'
    WHEN COALESCE(p_titles, '') ~* '\mFTI\M' THEN 'FTI'
    WHEN COALESCE(p_titles, '') ~* '\mFTO\M' THEN 'FTO'
    WHEN COALESCE(p_titles, '') ~* '\mFTT\M' THEN 'FTT'
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION private.current_fto_rank()
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_emp_id uuid := private.current_employee_id();
  v_role text;
  v_is_admin boolean;
  v_titles text;
  v_cert_fto boolean;
  v_sub_dept text;
  v_led text[];
  v_explicit_rank text;
  v_parsed_rank text;
BEGIN
  IF v_emp_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT e.role, COALESCE(e.is_admin, false), e.titles, COALESCE(e.cert_fto, false), e.sub_department, e.led_sub_departments
  INTO v_role, v_is_admin, v_titles, v_cert_fto, v_sub_dept, v_led
  FROM public.employees e
  WHERE e.id = v_emp_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- HR, High Command, and Admins always receive effective FTH-level access
  IF v_is_admin OR lower(trim(COALESCE(v_role, ''))) IN ('admin', 'high command', 'hr') THEN
    RETURN 'FTH';
  END IF;

  -- Check authoritative fto_ranks table first
  SELECT fr.fto_rank INTO v_explicit_rank
  FROM public.fto_ranks fr
  WHERE fr.employee_id = v_emp_id
    AND fr.status = 'Active';

  IF v_explicit_rank IS NOT NULL THEN
    RETURN v_explicit_rank;
  END IF;

  -- Fallback: parse from employees.titles
  v_parsed_rank := private.parse_fto_rank_from_titles(v_titles);
  IF v_parsed_rank IS NOT NULL THEN
    RETURN v_parsed_rank;
  END IF;

  -- Fallback: FTD lead without explicit title -> FTH
  IF v_led IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(v_led) AS d WHERE lower(d) = 'ftd'
  ) THEN
    RETURN 'FTH';
  END IF;

  -- Fallback: general FTD member / cert_fto without assigned rank -> FTO
  IF v_cert_fto OR lower(COALESCE(v_sub_dept, '')) LIKE '%ftd%' THEN
    RETURN 'FTO';
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.can_access_fto_workplace()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.current_fto_rank() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION private.can_log_fto_records()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.fto_rank_level(private.current_fto_rank()) >= 2;
$$;

CREATE OR REPLACE FUNCTION private.can_manage_fto()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.fto_rank_level(private.current_fto_rank()) >= 4;
$$;

REVOKE ALL ON FUNCTION private.current_employee_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.fto_rank_level(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.parse_fto_rank_from_titles(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.current_fto_rank() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_access_fto_workplace() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_log_fto_records() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_manage_fto() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.current_employee_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.fto_rank_level(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.parse_fto_rank_from_titles(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_fto_rank() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_fto_workplace() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_log_fto_records() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_manage_fto() TO authenticated;

-- ─── Updated-At Trigger Helper ───────────────────────────────────────────────

CREATE OR REPLACE FUNCTION private.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.touch_updated_at() FROM PUBLIC, anon;

-- ─── 1. FTO Ranks Table ──────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.fto_ranks (
  employee_id uuid PRIMARY KEY REFERENCES public.employees(id) ON DELETE CASCADE,
  fto_rank text NOT NULL CHECK (fto_rank IN ('FTH', 'FTS', 'FTI', 'FTO', 'FTT')),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive', 'On Leave')),
  specialty text,
  mentor_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  notes text,
  updated_by_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  updated_by_name text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_fto_ranks_updated_at ON public.fto_ranks;
CREATE TRIGGER trg_fto_ranks_updated_at
  BEFORE UPDATE ON public.fto_ranks
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE public.fto_ranks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fto_ranks FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fto_ranks TO authenticated;

DROP POLICY IF EXISTS "fto_ranks_select" ON public.fto_ranks;
CREATE POLICY "fto_ranks_select" ON public.fto_ranks
  FOR SELECT TO authenticated
  USING (private.can_access_fto_workplace());

DROP POLICY IF EXISTS "fto_ranks_insert" ON public.fto_ranks;
CREATE POLICY "fto_ranks_insert" ON public.fto_ranks
  FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_fto());

DROP POLICY IF EXISTS "fto_ranks_update" ON public.fto_ranks;
CREATE POLICY "fto_ranks_update" ON public.fto_ranks
  FOR UPDATE TO authenticated
  USING (private.can_manage_fto())
  WITH CHECK (private.can_manage_fto());

DROP POLICY IF EXISTS "fto_ranks_delete" ON public.fto_ranks;
CREATE POLICY "fto_ranks_delete" ON public.fto_ranks
  FOR DELETE TO authenticated
  USING (private.can_manage_fto());

-- ─── 2. FTO Interview Sheet ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.fto_interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_name text NOT NULL,
  citizen_id text,
  discord_tag text,
  phone_number text,
  application_type text NOT NULL DEFAULT 'Cadet Intake'
    CHECK (application_type IN ('Cadet Intake', 'Lateral Transfer', 'Re-hire / Reinstatement', 'Department Transfer', 'Other')),
  interview_date timestamptz NOT NULL DEFAULT now(),
  location text NOT NULL,
  interviewer_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  interviewer_name text NOT NULL,
  interviewer_fto_rank text,
  co_interviewers text,
  outcome text NOT NULL DEFAULT 'Pending'
    CHECK (outcome IN ('Pending', 'Scheduled', 'Passed', 'Failed', 'No-Show', 'Deferred', 'Blacklisted')),
  score integer CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  strengths text,
  weaknesses text,
  notes text,
  reapply_eligible_date date,
  reviewed_by_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  reviewed_by_name text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fto_interviews_candidate_name
  ON public.fto_interviews (lower(trim(candidate_name)));
CREATE INDEX IF NOT EXISTS idx_fto_interviews_citizen_id
  ON public.fto_interviews (lower(trim(citizen_id)))
  WHERE citizen_id IS NOT NULL AND citizen_id <> '';
CREATE INDEX IF NOT EXISTS idx_fto_interviews_discord_tag
  ON public.fto_interviews (lower(trim(discord_tag)))
  WHERE discord_tag IS NOT NULL AND discord_tag <> '';
CREATE INDEX IF NOT EXISTS idx_fto_interviews_date
  ON public.fto_interviews (interview_date DESC);
CREATE INDEX IF NOT EXISTS idx_fto_interviews_outcome
  ON public.fto_interviews (outcome);

DROP TRIGGER IF EXISTS trg_fto_interviews_updated_at ON public.fto_interviews;
CREATE TRIGGER trg_fto_interviews_updated_at
  BEFORE UPDATE ON public.fto_interviews
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE public.fto_interviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fto_interviews FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fto_interviews TO authenticated;

DROP POLICY IF EXISTS "fto_interviews_select" ON public.fto_interviews;
CREATE POLICY "fto_interviews_select" ON public.fto_interviews
  FOR SELECT TO authenticated
  USING (private.can_access_fto_workplace());

DROP POLICY IF EXISTS "fto_interviews_insert" ON public.fto_interviews;
CREATE POLICY "fto_interviews_insert" ON public.fto_interviews
  FOR INSERT TO authenticated
  WITH CHECK (
    private.can_manage_fto()
    OR (
      private.can_log_fto_records()
      AND interviewer_id = private.current_employee_id()
      AND outcome <> 'Blacklisted'
    )
  );

DROP POLICY IF EXISTS "fto_interviews_update" ON public.fto_interviews;
CREATE POLICY "fto_interviews_update" ON public.fto_interviews
  FOR UPDATE TO authenticated
  USING (
    private.can_manage_fto()
    OR (
      private.can_log_fto_records()
      AND (
        outcome IN ('Pending', 'Scheduled')
        OR interviewer_id = private.current_employee_id()
      )
      AND outcome <> 'Blacklisted'
    )
  )
  WITH CHECK (
    private.can_manage_fto()
    OR (
      private.can_log_fto_records()
      AND outcome <> 'Blacklisted'
    )
  );

DROP POLICY IF EXISTS "fto_interviews_delete" ON public.fto_interviews;
CREATE POLICY "fto_interviews_delete" ON public.fto_interviews
  FOR DELETE TO authenticated
  USING (private.can_manage_fto());

-- ─── 3. FTO New-Joiner Training Tracker ──────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.fto_trainees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_name text NOT NULL,
  employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  badge_number text,
  citizen_id text,
  discord_tag text,
  join_type text NOT NULL DEFAULT 'New Cadet'
    CHECK (join_type IN ('New Cadet', 'Solo Cadet', 'Lateral Transfer', 'Re-hire')),
  assigned_fto_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  assigned_fto_name text,
  current_phase integer NOT NULL DEFAULT 0 CHECK (current_phase >= 0 AND current_phase <= 6),
  status text NOT NULL DEFAULT 'In Training'
    CHECK (status IN ('In Training', 'Ready for Eval', 'Cleared for Solo', 'Needs Remediation', 'On Hold', 'Dropped')),
  checklist_progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  sessions jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  cleared_by_name text,
  cleared_at timestamptz,
  created_by_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fto_trainees_status ON public.fto_trainees (status);
CREATE INDEX IF NOT EXISTS idx_fto_trainees_phase ON public.fto_trainees (current_phase);
CREATE INDEX IF NOT EXISTS idx_fto_trainees_name ON public.fto_trainees (lower(trim(trainee_name)));

DROP TRIGGER IF EXISTS trg_fto_trainees_updated_at ON public.fto_trainees;
CREATE TRIGGER trg_fto_trainees_updated_at
  BEFORE UPDATE ON public.fto_trainees
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE public.fto_trainees ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fto_trainees FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fto_trainees TO authenticated;

DROP POLICY IF EXISTS "fto_trainees_select" ON public.fto_trainees;
CREATE POLICY "fto_trainees_select" ON public.fto_trainees
  FOR SELECT TO authenticated
  USING (private.can_access_fto_workplace());

DROP POLICY IF EXISTS "fto_trainees_insert" ON public.fto_trainees;
CREATE POLICY "fto_trainees_insert" ON public.fto_trainees
  FOR INSERT TO authenticated
  WITH CHECK (
    private.can_manage_fto()
    OR (
      private.can_log_fto_records()
      AND created_by_id = private.current_employee_id()
      AND status <> 'Cleared for Solo'
    )
  );

DROP POLICY IF EXISTS "fto_trainees_update" ON public.fto_trainees;
CREATE POLICY "fto_trainees_update" ON public.fto_trainees
  FOR UPDATE TO authenticated
  USING (
    private.can_manage_fto()
    OR (
      private.can_log_fto_records()
      AND status <> 'Cleared for Solo'
    )
  )
  WITH CHECK (
    private.can_manage_fto()
    OR (
      private.can_log_fto_records()
      AND status <> 'Cleared for Solo'
    )
  );

DROP POLICY IF EXISTS "fto_trainees_delete" ON public.fto_trainees;
CREATE POLICY "fto_trainees_delete" ON public.fto_trainees
  FOR DELETE TO authenticated
  USING (private.can_manage_fto());

-- ─── 4. Custom Interview Questions & Training Guides ─────────────────────────

CREATE TABLE IF NOT EXISTS public.fto_guides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('interview_question', 'training_tip')),
  category text NOT NULL,
  title text NOT NULL,
  guidance text NOT NULL,
  red_flags text,
  min_rank text NOT NULL DEFAULT 'FTO' CHECK (min_rank IN ('FTT', 'FTO', 'FTI', 'FTS', 'FTH')),
  sort_order integer NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fto_guides_kind ON public.fto_guides (kind, category);

DROP TRIGGER IF EXISTS trg_fto_guides_updated_at ON public.fto_guides;
CREATE TRIGGER trg_fto_guides_updated_at
  BEFORE UPDATE ON public.fto_guides
  FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

ALTER TABLE public.fto_guides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fto_guides FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fto_guides TO authenticated;

DROP POLICY IF EXISTS "fto_guides_select" ON public.fto_guides;
CREATE POLICY "fto_guides_select" ON public.fto_guides
  FOR SELECT TO authenticated
  USING (private.can_access_fto_workplace());

DROP POLICY IF EXISTS "fto_guides_insert" ON public.fto_guides;
CREATE POLICY "fto_guides_insert" ON public.fto_guides
  FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_fto());

DROP POLICY IF EXISTS "fto_guides_update" ON public.fto_guides;
CREATE POLICY "fto_guides_update" ON public.fto_guides
  FOR UPDATE TO authenticated
  USING (private.can_manage_fto())
  WITH CHECK (private.can_manage_fto());

DROP POLICY IF EXISTS "fto_guides_delete" ON public.fto_guides;
CREATE POLICY "fto_guides_delete" ON public.fto_guides
  FOR DELETE TO authenticated
  USING (private.can_manage_fto());

-- ─── 5. FTO / FTT Shadow Notes ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.fto_shadow_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type text NOT NULL CHECK (target_type IN ('interview', 'trainee')),
  target_id uuid NOT NULL,
  author_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  author_name text NOT NULL,
  author_fto_rank text,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fto_shadow_notes_target
  ON public.fto_shadow_notes (target_type, target_id, created_at DESC);

ALTER TABLE public.fto_shadow_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fto_shadow_notes FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON TABLE public.fto_shadow_notes TO authenticated;

DROP POLICY IF EXISTS "fto_shadow_notes_select" ON public.fto_shadow_notes;
CREATE POLICY "fto_shadow_notes_select" ON public.fto_shadow_notes
  FOR SELECT TO authenticated
  USING (private.can_access_fto_workplace());

DROP POLICY IF EXISTS "fto_shadow_notes_insert" ON public.fto_shadow_notes;
CREATE POLICY "fto_shadow_notes_insert" ON public.fto_shadow_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    private.can_access_fto_workplace()
    AND author_id = private.current_employee_id()
  );

DROP POLICY IF EXISTS "fto_shadow_notes_delete" ON public.fto_shadow_notes;
CREATE POLICY "fto_shadow_notes_delete" ON public.fto_shadow_notes
  FOR DELETE TO authenticated
  USING (
    private.can_manage_fto()
    OR author_id = private.current_employee_id()
  );

-- Notify PostgREST to reload schema cache immediately
NOTIFY pgrst, 'reload schema';
