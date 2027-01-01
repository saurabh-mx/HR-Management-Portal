-- ============================================================================
-- SASP HR Portal — Add 'Failed' Trainee Status (FTS+) & Mark Current 'In Training' as Failed
-- ============================================================================
-- Run ONCE in Supabase Dashboard -> SQL Editor.
--
-- What this does:
--   1. Adds 'Failed' to the allowed `public.fto_trainees.status` CHECK constraint.
--   2. Adds a server-side trigger ensuring only FTS+ (FTS / FTH / OVERWATCH /
--      Admin, and unassigned HR/HC) can mark/change 'Failed' or 'Cleared for Solo'.
--   3. Marks ALL current `status = 'In Training'` trainee rows as `'Failed'`
--      (leaves 'Cleared for Solo', 'Ready for Eval', 'Dropped', etc. untouched).
-- ============================================================================

-- 1. Allow 'Failed' status
ALTER TABLE public.fto_trainees
  DROP CONSTRAINT IF EXISTS fto_trainees_status_check;

ALTER TABLE public.fto_trainees
  ADD CONSTRAINT fto_trainees_status_check
  CHECK (status IN (
    'In Training',
    'Ready for Eval',
    'Cleared for Solo',
    'Failed',
    'Needs Remediation',
    'On Hold',
    'Dropped'
  ));

-- 2. Enforce FTS+ gate for 'Failed' and 'Cleared for Solo' on API requests
CREATE OR REPLACE FUNCTION private.enforce_fto_trainee_status_gate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Allow privileged SQL Editor / service_role migrations (no JWT user)
  IF (SELECT auth.uid()) IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  IF (
    NEW.status IN ('Failed', 'Cleared for Solo')
    OR (TG_OP = 'UPDATE' AND OLD.status IN ('Failed', 'Cleared for Solo'))
  ) AND NOT private.can_manage_fto() THEN
    RAISE EXCEPTION 'Only FTS, FTH, OVERWATCH, or Admin can change Failed / Cleared for Solo status'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_fto_trainee_status_gate() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_enforce_fto_trainee_status_gate ON public.fto_trainees;
CREATE TRIGGER trg_enforce_fto_trainee_status_gate
  BEFORE INSERT OR UPDATE ON public.fto_trainees
  FOR EACH ROW EXECUTE FUNCTION private.enforce_fto_trainee_status_gate();

-- 3. Mark all current 'In Training' records as 'Failed'
UPDATE public.fto_trainees
SET status = 'Failed',
    updated_at = now()
WHERE status = 'In Training';

NOTIFY pgrst, 'reload schema';
