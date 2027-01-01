-- ============================================================================
-- SASP HR Portal — Final FTO Workplace Permission Matrix (Server-Side RLS)
-- ============================================================================
-- Run ONCE in Supabase Dashboard -> SQL Editor.
--
-- Exact Rank Rules:
--   - Admin (`is_admin = true` or `role = 'Admin'`): Full access everywhere.
--   - OVERWATCH & FTH (and unassigned HR/HC): Full access to ALL FTO Workplace
--     pages including FTO Logs, FTO Roster edit/status, Enroll New Joiner, etc.
--   - FTS: Full access to ALL FTO Workplace pages EXCEPT FTO Logs.
--   - FTI & FTO: Log interviews, Add Score (not creator), add training sessions
--     & checklists on existing trainees, post Shadow Notes.
--     NO FTO Logs, NO FTO Roster edit/status, NO Enroll New Joiner,
--     NO Add Question / Training Tip, NO blacklist/delete.
--   - FTT: Strictly read-only (view scores, roster, interview & training guides).
--
-- IMPORTANT: Explicit `fto_ranks` assignments (e.g. FTO / FTI / FTT) govern
-- HR & High Command accounts too; only true Admin overrides a lower FTO rank.
-- ============================================================================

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
  v_sub_dept text;
  v_led text[];
  v_explicit_rank text;
  v_explicit_status text;
  v_explicit_ow boolean;
  v_is_elevated boolean;
  v_parsed_rank text;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR v_emp_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT lower(trim(COALESCE(e.role, ''))),
         COALESCE(e.is_admin, false),
         e.titles,
         e.sub_department,
         e.led_sub_departments
    INTO v_role, v_is_admin, v_titles, v_sub_dept, v_led
  FROM public.employees e
  WHERE e.id = v_emp_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_is_elevated := v_is_admin OR v_role IN ('admin', 'high command', 'hr');

  SELECT r.fto_rank, r.status, COALESCE(r.is_overwatcher, false)
    INTO v_explicit_rank, v_explicit_status, v_explicit_ow
  FROM public.fto_ranks r
  WHERE r.employee_id = v_emp_id;

  IF v_explicit_ow OR v_explicit_rank = 'OVERWATCH' THEN
    IF v_explicit_status = 'Removed' AND NOT v_is_elevated THEN
      RETURN NULL;
    END IF;
    RETURN 'OVERWATCH';
  END IF;

  IF v_explicit_rank IS NOT NULL THEN
    IF v_explicit_status = 'Removed' THEN
      RETURN CASE WHEN (v_is_admin OR v_role = 'admin') THEN 'FTH' ELSE NULL END;
    END IF;
    RETURN v_explicit_rank;
  END IF;

  IF v_explicit_status = 'Removed' AND NOT v_is_elevated THEN
    RETURN NULL;
  END IF;

  v_parsed_rank := private.parse_fto_rank_from_titles(v_titles);
  IF v_parsed_rank IS NOT NULL THEN
    RETURN v_parsed_rank;
  END IF;

  IF v_is_elevated THEN
    RETURN 'FTH';
  END IF;

  IF v_led IS NOT NULL AND EXISTS (
    SELECT 1 FROM unnest(v_led) AS d WHERE lower(d) = 'ftd'
  ) THEN
    RETURN 'FTH';
  END IF;

  IF lower(COALESCE(v_sub_dept, '')) LIKE '%ftd%' THEN
    RETURN 'FTO';
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION private.can_log_fto_records()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL OR private.current_employee_id() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = private.current_employee_id()
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) = 'admin')
    ) THEN true
    ELSE private.fto_rank_level(private.current_fto_rank()) >= private.fto_rank_level('FTO')
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_manage_fto()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL OR private.current_employee_id() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = private.current_employee_id()
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) = 'admin')
    ) THEN true
    ELSE private.fto_rank_level(private.current_fto_rank()) >= private.fto_rank_level('FTS')
  END;
$$;

CREATE OR REPLACE FUNCTION private.can_edit_fto_roster()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.can_manage_fto();
$$;

CREATE OR REPLACE FUNCTION private.can_view_fto_logs()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL OR private.current_employee_id() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = private.current_employee_id()
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) = 'admin')
    ) THEN true
    ELSE private.current_fto_rank() IN ('OVERWATCH', 'FTH')
  END;
$$;

REVOKE ALL ON FUNCTION private.current_fto_rank() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_log_fto_records() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_manage_fto() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_edit_fto_roster() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_view_fto_logs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_fto_rank() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_log_fto_records() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_manage_fto() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_edit_fto_roster() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_fto_logs() TO authenticated;

-- FTO Roster edits: strictly OVERWATCH / FTH / FTS / Admin (and unassigned HR/HC)
DROP POLICY IF EXISTS "fto_ranks_insert" ON public.fto_ranks;
CREATE POLICY "fto_ranks_insert" ON public.fto_ranks
  FOR INSERT TO authenticated
  WITH CHECK (private.can_edit_fto_roster());

DROP POLICY IF EXISTS "fto_ranks_update" ON public.fto_ranks;
CREATE POLICY "fto_ranks_update" ON public.fto_ranks
  FOR UPDATE TO authenticated
  USING (private.can_edit_fto_roster())
  WITH CHECK (private.can_edit_fto_roster());

DROP POLICY IF EXISTS "fto_ranks_delete" ON public.fto_ranks;
CREATE POLICY "fto_ranks_delete" ON public.fto_ranks
  FOR DELETE TO authenticated
  USING (private.can_edit_fto_roster());

-- Enroll New Joiner (INSERT into fto_trainees): strictly OVERWATCH / FTH / FTS / Admin (and unassigned HR/HC)
DROP POLICY IF EXISTS "fto_trainees_insert" ON public.fto_trainees;
CREATE POLICY "fto_trainees_insert" ON public.fto_trainees
  FOR INSERT TO authenticated
  WITH CHECK (private.can_manage_fto());

-- Shadow Notes: FTT strictly read-only (FTO+ can post/delete own; FTS+ can delete any)
DROP POLICY IF EXISTS "fto_shadow_notes_insert" ON public.fto_shadow_notes;
CREATE POLICY "fto_shadow_notes_insert" ON public.fto_shadow_notes
  FOR INSERT TO authenticated
  WITH CHECK (private.can_log_fto_records());

DROP POLICY IF EXISTS "fto_shadow_notes_delete" ON public.fto_shadow_notes;
CREATE POLICY "fto_shadow_notes_delete" ON public.fto_shadow_notes
  FOR DELETE TO authenticated
  USING (
    private.can_manage_fto()
    OR (private.can_log_fto_records() AND author_id = private.current_employee_id())
  );

NOTIFY pgrst, 'reload schema';

-- Custom Interview Questions & Training Tips: allow FTI+ (OVERWATCH / FTH / FTS / FTI / Admin)
CREATE OR REPLACE FUNCTION private.can_edit_fto_guides()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN (SELECT auth.uid()) IS NULL OR private.current_employee_id() IS NULL THEN false
    WHEN EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.id = private.current_employee_id()
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) = 'admin')
    ) THEN true
    ELSE private.fto_rank_level(private.current_fto_rank()) >= private.fto_rank_level('FTI')
  END;
$$;

REVOKE ALL ON FUNCTION private.can_edit_fto_guides() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_edit_fto_guides() TO authenticated;

DROP POLICY IF EXISTS "fto_guides_insert" ON public.fto_guides;
CREATE POLICY "fto_guides_insert" ON public.fto_guides
  FOR INSERT TO authenticated
  WITH CHECK (private.can_edit_fto_guides());

DROP POLICY IF EXISTS "fto_guides_update" ON public.fto_guides;
CREATE POLICY "fto_guides_update" ON public.fto_guides
  FOR UPDATE TO authenticated
  USING (private.can_edit_fto_guides())
  WITH CHECK (private.can_edit_fto_guides());

DROP POLICY IF EXISTS "fto_guides_delete" ON public.fto_guides;
CREATE POLICY "fto_guides_delete" ON public.fto_guides
  FOR DELETE TO authenticated
  USING (private.can_edit_fto_guides());

NOTIFY pgrst, 'reload schema';
