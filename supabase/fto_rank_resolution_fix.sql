-- ============================================================================
-- SASP HR Portal — Preserve Real Explicit FTO Rank for HR / HC / Admin
-- ============================================================================
-- Run ONCE in Supabase Dashboard -> SQL Editor.
--
-- Fixes `private.current_fto_rank()` so an officer with an explicit
-- `public.fto_ranks` row (e.g. HR + FTS, Admin + FTO) keeps their ACTUAL
-- FTO rank instead of being overwritten to 'FTH'.
--
-- Also keeps `can_access_fto_workplace`, `can_log_fto_records`, and
-- `can_manage_fto` granting HR / High Command / Admin full elevated access,
-- while keeping `can_view_fto_logs` strictly restricted to:
--   OVERWATCH, FTH, and Admin (NOT FTS/FTI/FTO/FTT).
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

  -- 1. Preserve explicit OVERWATCH designation
  IF v_explicit_ow OR v_explicit_rank = 'OVERWATCH' THEN
    IF v_explicit_status = 'Removed' AND NOT v_is_elevated THEN
      RETURN NULL;
    END IF;
    RETURN 'OVERWATCH';
  END IF;

  -- 2. Preserve explicit assigned FTO rank (FTH / FTS / FTI / FTO / FTT) even for HR / HC / Admin
  IF v_explicit_rank IS NOT NULL THEN
    IF v_explicit_status = 'Removed' THEN
      RETURN CASE WHEN v_is_elevated THEN 'FTH' ELSE NULL END;
    END IF;
    RETURN v_explicit_rank;
  END IF;

  IF v_explicit_status = 'Removed' AND NOT v_is_elevated THEN
    RETURN NULL;
  END IF;

  -- 3. Check FTO rank parsed from titles
  v_parsed_rank := private.parse_fto_rank_from_titles(v_titles);
  IF v_parsed_rank IS NOT NULL THEN
    RETURN v_parsed_rank;
  END IF;

  -- 4. Fallback for elevated portal roles without an explicit FTO rank
  IF v_is_elevated THEN
    RETURN 'FTH';
  END IF;

  -- 5. FTD leadership / membership fallback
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

CREATE OR REPLACE FUNCTION private.can_access_fto_workplace()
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
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) IN ('admin', 'high command', 'hr'))
    ) THEN true
    ELSE private.current_fto_rank() IS NOT NULL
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
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) IN ('admin', 'high command', 'hr'))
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
        AND (COALESCE(e.is_admin, false) OR lower(trim(COALESCE(e.role, ''))) IN ('admin', 'high command', 'hr'))
    ) THEN true
    ELSE private.fto_rank_level(private.current_fto_rank()) >= private.fto_rank_level('FTS')
  END;
$$;

REVOKE ALL ON FUNCTION private.current_fto_rank() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_access_fto_workplace() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_log_fto_records() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_manage_fto() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_fto_rank() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_fto_workplace() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_log_fto_records() TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_manage_fto() TO authenticated;
