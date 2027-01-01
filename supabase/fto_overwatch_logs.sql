-- ============================================================================
-- SASP HR Portal — FTO OVERWATCH Role & Immutable FTO Audit Logs
-- ============================================================================
-- Run this ONCE in Supabase Dashboard -> SQL Editor.
--
-- What this sets up:
--   1. Adds formal `OVERWATCH` rank to `public.fto_ranks` (level 5 = equal to FTH).
--      Upgrades existing `is_overwatcher = true` rows to `fto_rank = 'OVERWATCH'`.
--   2. Adds `private.can_view_fto_logs()` granting FTO Logs access strictly to:
--        - OVERWATCH
--        - FTH
--        - Admin (`is_admin = true` or `role = 'Admin'`)
--      (FTS, FTI, FTO, and FTT CANNOT read FTO Logs.)
--   3. Creates immutable `public.fto_audit_logs` (SELECT-only for allowed roles;
--      NO client INSERT/UPDATE/DELETE — populated strictly by Postgres triggers).
--   4. Attaches automatic triggers on:
--        - public.fto_interviews
--        - public.fto_ranks
--        - public.fto_trainees
--        - public.fto_guides
--        - public.fto_shadow_notes
--   5. Enables Supabase Realtime on `public.fto_audit_logs`.
-- ============================================================================

-- 1. Allow 'OVERWATCH' in fto_ranks
ALTER TABLE public.fto_ranks
  DROP CONSTRAINT IF EXISTS fto_ranks_fto_rank_check;

ALTER TABLE public.fto_ranks
  ADD CONSTRAINT fto_ranks_fto_rank_check
  CHECK (fto_rank IN ('OVERWATCH', 'FTH', 'FTS', 'FTI', 'FTO', 'FTT'));

UPDATE public.fto_ranks
  SET fto_rank = 'OVERWATCH'
  WHERE is_overwatcher = true;

-- Also allow 'OVERWATCH' in fto_guides min_rank if desired
ALTER TABLE public.fto_guides
  DROP CONSTRAINT IF EXISTS fto_guides_min_rank_check;

ALTER TABLE public.fto_guides
  ADD CONSTRAINT fto_guides_min_rank_check
  CHECK (min_rank IN ('FTT', 'FTO', 'FTI', 'FTS', 'FTH', 'OVERWATCH'));

-- 2. Update rank level & resolution helpers (OVERWATCH = 5, equal to FTH)
CREATE OR REPLACE FUNCTION private.fto_rank_level(p_rank text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE upper(trim(COALESCE(p_rank, '')))
    WHEN 'OVERWATCH' THEN 5
    WHEN 'FTH' THEN 5
    WHEN 'FTS' THEN 4
    WHEN 'FTI' THEN 3
    WHEN 'FTO' THEN 2
    WHEN 'FTT' THEN 1
    ELSE 0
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
  v_explicit_status text;
  v_explicit_ow boolean;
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

  -- Check authoritative fto_ranks row first (preserves exact OVERWATCH label even for admins!)
  SELECT fr.fto_rank, fr.status, COALESCE(fr.is_overwatcher, false)
  INTO v_explicit_rank, v_explicit_status, v_explicit_ow
  FROM public.fto_ranks fr
  WHERE fr.employee_id = v_emp_id;

  IF v_explicit_ow OR v_explicit_rank = 'OVERWATCH' THEN
    IF v_explicit_status = 'Removed' AND NOT (v_is_admin OR lower(trim(COALESCE(v_role, ''))) IN ('admin', 'high command', 'hr')) THEN
      RETURN NULL;
    END IF;
    RETURN 'OVERWATCH';
  END IF;

  -- HR, High Command, and Admins receive effective FTH-level access
  IF v_is_admin OR lower(trim(COALESCE(v_role, ''))) IN ('admin', 'high command', 'hr') THEN
    RETURN 'FTH';
  END IF;

  IF v_explicit_rank IS NOT NULL THEN
    IF v_explicit_status = 'Removed' THEN
      RETURN NULL;
    END IF;
    RETURN v_explicit_rank;
  END IF;

  v_parsed_rank := private.parse_fto_rank_from_titles(v_titles);
  IF v_parsed_rank IS NOT NULL THEN
    RETURN v_parsed_rank;
  END IF;

  IF v_led IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(v_led) AS d WHERE lower(d) = 'ftd'
  ) THEN
    RETURN 'FTH';
  END IF;

  IF v_cert_fto OR lower(COALESCE(v_sub_dept, '')) LIKE '%ftd%' THEN
    RETURN 'FTO';
  END IF;

  RETURN NULL;
END;
$$;

-- Strict log reader gate: ONLY OVERWATCH, FTH, and Admin (NOT FTS/FTI/FTO/FTT)
CREATE OR REPLACE FUNCTION private.can_view_fto_logs()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_emp_id uuid := private.current_employee_id();
  v_role text;
  v_is_admin boolean;
  v_rank text;
BEGIN
  IF auth.uid() IS NULL OR v_emp_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT e.role, COALESCE(e.is_admin, false)
  INTO v_role, v_is_admin
  FROM public.employees e
  WHERE e.id = v_emp_id;

  IF FOUND AND (v_is_admin OR lower(trim(COALESCE(v_role, ''))) = 'admin') THEN
    RETURN true;
  END IF;

  v_rank := private.current_fto_rank();
  RETURN v_rank IN ('OVERWATCH', 'FTH');
END;
$$;

REVOKE ALL ON FUNCTION private.can_view_fto_logs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_view_fto_logs() TO authenticated;

-- 3. Immutable FTO Audit Logs table
CREATE TABLE IF NOT EXISTS public.fto_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  action text NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE')),
  record_id text,
  target_label text,
  actor_id uuid,
  actor_name text NOT NULL DEFAULT 'System',
  actor_rank text,
  summary text NOT NULL,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fto_audit_logs_created_at
  ON public.fto_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fto_audit_logs_table_action
  ON public.fto_audit_logs (table_name, action);
CREATE INDEX IF NOT EXISTS idx_fto_audit_logs_actor
  ON public.fto_audit_logs (lower(actor_name));

ALTER TABLE public.fto_audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fto_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.fto_audit_logs TO authenticated;

DROP POLICY IF EXISTS "fto_audit_logs_select" ON public.fto_audit_logs;
CREATE POLICY "fto_audit_logs_select" ON public.fto_audit_logs
  FOR SELECT TO authenticated
  USING (private.can_view_fto_logs());

-- 4. Automatic Trigger Function for all FTO Workplace tables
CREATE OR REPLACE FUNCTION private.log_fto_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_emp_id uuid := private.current_employee_id();
  v_actor_name text := 'System';
  v_badge text;
  v_actor_rank text := private.current_fto_rank();
  v_record_id text;
  v_target text;
  v_summary text;
  v_old jsonb := CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END;
  v_new jsonb := CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END;
  v_old_eval_cnt integer;
  v_new_eval_cnt integer;
  v_parts text[] := ARRAY[]::text[];
BEGIN
  IF v_emp_id IS NOT NULL THEN
    SELECT e.name, e.badge_number INTO v_actor_name, v_badge
    FROM public.employees e
    WHERE e.id = v_emp_id;
    IF v_actor_name IS NOT NULL AND v_badge IS NOT NULL AND trim(v_badge) <> '' THEN
      v_actor_name := v_actor_name || ' (' || trim(v_badge) || ')';
    END IF;
    v_actor_name := COALESCE(v_actor_name, 'Officer');
  END IF;

  IF TG_TABLE_NAME = 'fto_interviews' THEN
    v_record_id := COALESCE(v_new ->> 'id', v_old ->> 'id');
    v_target := COALESCE(v_new ->> 'candidate_name', v_old ->> 'candidate_name', 'Candidate');

    IF TG_OP = 'INSERT' THEN
      v_summary := 'Logged ' || COALESCE(v_new ->> 'application_type', 'interview')
        || ' at ' || COALESCE(v_new ->> 'location', 'unknown')
        || ' — Outcome: ' || COALESCE(v_new ->> 'outcome', 'Pending')
        || CASE WHEN v_new ->> 'score' IS NOT NULL THEN ', Score: ' || (v_new ->> 'score') || '%' ELSE '' END;
    ELSIF TG_OP = 'DELETE' THEN
      v_summary := 'Deleted interview record (' || COALESCE(v_old ->> 'application_type', '')
        || ', ' || COALESCE(v_old ->> 'outcome', '') || ')';
    ELSE
      IF (v_old ->> 'outcome') IS DISTINCT FROM (v_new ->> 'outcome') THEN
        v_parts := array_append(v_parts, 'Outcome: ' || COALESCE(v_old ->> 'outcome', '—') || ' → ' || COALESCE(v_new ->> 'outcome', '—'));
      END IF;
      IF (v_old ->> 'score') IS DISTINCT FROM (v_new ->> 'score') THEN
        v_parts := array_append(v_parts, 'Score: ' || COALESCE(v_old ->> 'score', '—') || '% → ' || COALESCE(v_new ->> 'score', '—') || '%');
      END IF;
      v_old_eval_cnt := CASE WHEN jsonb_typeof(v_old -> 'scorecard' -> 'evaluations') = 'array' THEN jsonb_array_length(v_old -> 'scorecard' -> 'evaluations') ELSE 0 END;
      v_new_eval_cnt := CASE WHEN jsonb_typeof(v_new -> 'scorecard' -> 'evaluations') = 'array' THEN jsonb_array_length(v_new -> 'scorecard' -> 'evaluations') ELSE 0 END;
      IF v_old_eval_cnt <> v_new_eval_cnt THEN
        v_parts := array_append(v_parts, 'Evaluators: ' || v_old_eval_cnt::text || ' → ' || v_new_eval_cnt::text);
      ELSIF (v_old -> 'scorecard') IS DISTINCT FROM (v_new -> 'scorecard') THEN
        v_parts := array_append(v_parts, 'Updated scorecard ratings/remarks');
      END IF;
      IF (v_old ->> 'notes') IS DISTINCT FROM (v_new ->> 'notes') THEN
        v_parts := array_append(v_parts, 'Updated final remarks');
      END IF;
      IF (v_old ->> 'location') IS DISTINCT FROM (v_new ->> 'location') THEN
        v_parts := array_append(v_parts, 'Location: ' || COALESCE(v_old ->> 'location', '—') || ' → ' || COALESCE(v_new ->> 'location', '—'));
      END IF;
      IF array_length(v_parts, 1) IS NULL THEN
        v_summary := 'Updated interview record';
      ELSE
        v_summary := array_to_string(v_parts, ' | ');
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'fto_ranks' THEN
    v_record_id := COALESCE(v_new ->> 'employee_id', v_old ->> 'employee_id');
    SELECT e.name INTO v_target
    FROM public.employees e
    WHERE e.id = v_record_id::uuid;
    v_target := COALESCE(v_target, v_record_id);

    IF TG_OP = 'INSERT' THEN
      v_summary := 'Added to FTO Roster: ' || COALESCE(v_new ->> 'fto_rank', '')
        || ' · ' || COALESCE(v_new ->> 'fto_department', 'ALL')
        || ' · ' || COALESCE(v_new ->> 'status', 'Active');
    ELSIF TG_OP = 'DELETE' THEN
      v_summary := 'Removed from FTO Roster (' || COALESCE(v_old ->> 'fto_rank', '') || ')';
    ELSE
      IF (v_old ->> 'fto_rank') IS DISTINCT FROM (v_new ->> 'fto_rank') THEN
        v_parts := array_append(v_parts, 'Rank: ' || COALESCE(v_old ->> 'fto_rank', '—') || ' → ' || COALESCE(v_new ->> 'fto_rank', '—'));
      END IF;
      IF (v_old ->> 'status') IS DISTINCT FROM (v_new ->> 'status') THEN
        v_parts := array_append(v_parts, 'FTO Status: ' || COALESCE(v_old ->> 'status', '—') || ' → ' || COALESCE(v_new ->> 'status', '—'));
      END IF;
      IF (v_old ->> 'fto_department') IS DISTINCT FROM (v_new ->> 'fto_department') THEN
        v_parts := array_append(v_parts, 'Dept: ' || COALESCE(v_old ->> 'fto_department', '—') || ' → ' || COALESCE(v_new ->> 'fto_department', '—'));
      END IF;
      v_summary := COALESCE(NULLIF(array_to_string(v_parts, ' | '), ''), 'Updated FTO roster profile');
    END IF;

  ELSIF TG_TABLE_NAME = 'fto_trainees' THEN
    v_record_id := COALESCE(v_new ->> 'id', v_old ->> 'id');
    v_target := COALESCE(v_new ->> 'trainee_name', v_old ->> 'trainee_name', 'Trainee');
    IF TG_OP = 'INSERT' THEN
      v_summary := 'Enrolled new trainee (' || COALESCE(v_new ->> 'join_type', 'New Cadet') || ')';
    ELSIF TG_OP = 'DELETE' THEN
      v_summary := 'Deleted trainee record';
    ELSE
      IF (v_old ->> 'status') IS DISTINCT FROM (v_new ->> 'status') THEN
        v_parts := array_append(v_parts, 'Status: ' || COALESCE(v_old ->> 'status', '—') || ' → ' || COALESCE(v_new ->> 'status', '—'));
      END IF;
      IF (v_old ->> 'current_phase') IS DISTINCT FROM (v_new ->> 'current_phase') THEN
        v_parts := array_append(v_parts, 'Phase: ' || COALESCE(v_old ->> 'current_phase', '0') || ' → ' || COALESCE(v_new ->> 'current_phase', '0'));
      END IF;
      IF (v_old -> 'sessions') IS DISTINCT FROM (v_new -> 'sessions') THEN
        v_parts := array_append(v_parts, 'Updated training sessions');
      END IF;
      IF (v_old -> 'checklist_progress') IS DISTINCT FROM (v_new -> 'checklist_progress') THEN
        v_parts := array_append(v_parts, 'Updated phase checklist');
      END IF;
      v_summary := COALESCE(NULLIF(array_to_string(v_parts, ' | '), ''), 'Updated trainee record');
    END IF;

  ELSIF TG_TABLE_NAME = 'fto_guides' THEN
    v_record_id := COALESCE(v_new ->> 'id', v_old ->> 'id');
    v_target := COALESCE(v_new ->> 'title', v_old ->> 'title', 'Guide');
    v_summary := initcap(lower(TG_OP)) || 'd ' || COALESCE(v_new ->> 'kind', v_old ->> 'kind', 'guide')
      || ' (' || COALESCE(v_new ->> 'category', v_old ->> 'category', '') || ')';

  ELSIF TG_TABLE_NAME = 'fto_shadow_notes' THEN
    v_record_id := COALESCE(v_new ->> 'target_id', v_old ->> 'target_id');
    v_target := COALESCE(v_new ->> 'target_type', v_old ->> 'target_type', 'record');
    v_summary := CASE TG_OP
      WHEN 'INSERT' THEN 'Added shadow note on ' || v_target
      WHEN 'DELETE' THEN 'Deleted shadow note on ' || v_target
      ELSE 'Updated shadow note on ' || v_target
    END;
  ELSE
    v_record_id := COALESCE(v_new ->> 'id', v_old ->> 'id');
    v_target := TG_TABLE_NAME;
    v_summary := TG_OP || ' on ' || TG_TABLE_NAME;
  END IF;

  INSERT INTO public.fto_audit_logs (
    table_name,
    action,
    record_id,
    target_label,
    actor_id,
    actor_name,
    actor_rank,
    summary,
    old_data,
    new_data
  ) VALUES (
    TG_TABLE_NAME,
    TG_OP,
    v_record_id,
    v_target,
    v_emp_id,
    v_actor_name,
    v_actor_rank,
    v_summary,
    v_old,
    v_new
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE ALL ON FUNCTION private.log_fto_change() FROM PUBLIC, anon, authenticated;

-- Attach triggers idempotently
DROP TRIGGER IF EXISTS trg_audit_fto_interviews ON public.fto_interviews;
CREATE TRIGGER trg_audit_fto_interviews
  AFTER INSERT OR UPDATE OR DELETE ON public.fto_interviews
  FOR EACH ROW EXECUTE FUNCTION private.log_fto_change();

DROP TRIGGER IF EXISTS trg_audit_fto_ranks ON public.fto_ranks;
CREATE TRIGGER trg_audit_fto_ranks
  AFTER INSERT OR UPDATE OR DELETE ON public.fto_ranks
  FOR EACH ROW EXECUTE FUNCTION private.log_fto_change();

DROP TRIGGER IF EXISTS trg_audit_fto_trainees ON public.fto_trainees;
CREATE TRIGGER trg_audit_fto_trainees
  AFTER INSERT OR UPDATE OR DELETE ON public.fto_trainees
  FOR EACH ROW EXECUTE FUNCTION private.log_fto_change();

DROP TRIGGER IF EXISTS trg_audit_fto_guides ON public.fto_guides;
CREATE TRIGGER trg_audit_fto_guides
  AFTER INSERT OR UPDATE OR DELETE ON public.fto_guides
  FOR EACH ROW EXECUTE FUNCTION private.log_fto_change();

DROP TRIGGER IF EXISTS trg_audit_fto_shadow_notes ON public.fto_shadow_notes;
CREATE TRIGGER trg_audit_fto_shadow_notes
  AFTER INSERT OR UPDATE OR DELETE ON public.fto_shadow_notes
  FOR EACH ROW EXECUTE FUNCTION private.log_fto_change();

-- Enable Supabase Realtime on fto_audit_logs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fto_audit_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fto_audit_logs;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
