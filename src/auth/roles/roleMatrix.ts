import type { Employee } from '@/types';

/**
 * Validates if the user has True Admin privileges.
 */
export function isTrueAdmin(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  return !!user.is_admin;
}

/**
 * Validates if the user is High Command, HR, or an Admin.
 */
export function isHighCommandOrHR(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  if (user.is_admin) return true;
  const role = (user.role || '').toLowerCase();
  return ['high command', 'hr'].includes(role);
}

/**
 * Validates if the user is Command, High Command, or an Admin.
 */
export function isCommandOrHigher(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  if (user.is_admin) return true;
  const role = (user.role || '').toLowerCase();
  return ['admin', 'high command', 'command', 'hr'].includes(role);
}

/**
 * Validates if the user can toggle admin safe mode (Admin role only).
 */
export function canToggleAdminSafeMode(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  if (user.is_admin) return true;
  const role = (user.role || '').toLowerCase();
  return ['admin'].includes(role);
}

/**
 * Validates if the user is a Student / Cadet (including Solo Cadet / Solo Student).
 */
export function isStudentOrCadet(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  const role = (user.role || '').trim().toLowerCase();
  const rank = (user.rank || '').trim().toLowerCase();
  return (
    role === 'student' ||
    role === 'solo student' ||
    rank === 'student' ||
    rank === 'cadet' ||
    rank === 'solo cadet' ||
    rank === 'solo student'
  );
}

export type FTORank = 'OVERWATCH' | 'FTH' | 'FTS' | 'FTI' | 'FTO' | 'FTT';

export const FTO_RANK_ORDER: Record<FTORank, number> = {
  OVERWATCH: 5,
  FTH: 5,
  FTS: 4,
  FTI: 3,
  FTO: 2,
  FTT: 1,
};

/**
 * Extracts the highest FTO rank code found in an employee's `titles` string.
 * Note: Intentionally does NOT match generic "Overwatch" strings (e.g. "ASD OVERWATCH" / "HEAT Overwatch").
 */
export function parseFTORankFromTitles(titles?: string | null): FTORank | null {
  if (!titles) return null;
  if (/\bFTH\b/i.test(titles)) return 'FTH';
  if (/\bFTS\b/i.test(titles)) return 'FTS';
  if (/\bFTI\b/i.test(titles)) return 'FTI';
  if (/\bFTO\b/i.test(titles)) return 'FTO';
  if (/\bFTT\b/i.test(titles)) return 'FTT';
  return null;
}

/**
 * Validates if the user belongs to or leads FTD (Field Training Division).
 */
export function isFTDMember(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  if (user.cert_fto) return true;
  if ((user.sub_department || '').toLowerCase().includes('ftd')) return true;
  if (parseFTORankFromTitles(user.titles)) return true;
  if (Array.isArray(user.led_sub_departments)) {
    if (user.led_sub_departments.some(d => d.toLowerCase() === 'ftd')) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether the user holds an elevated portal role (Admin, High Command, or HR).
 */
function isElevatedPortalRole(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  const role = (user.role || '').trim().toLowerCase();
  return isTrueAdmin(user) || role === 'admin' || role === 'high command' || role === 'hr';
}

/**
 * Resolves an officer's effective FTO Workplace rank (OVERWATCH = FTH > FTS > FTI > FTO > FTT).
 * Mirrors the server-side SQL helper `private.current_fto_rank()`.
 *
 * IMPORTANT: Always preserves an officer's explicit `fto_ranks` assignment (e.g., an HR officer
 * assigned as `FTS` resolves to `FTS`, NOT `FTH`). `isElevatedPortalRole` only acts as a fallback
 * when no explicit `fto_ranks` row or FTO rank title exists.
 */
export function resolveUserFTORank(
  user: Partial<Employee> | null | undefined,
  explicitRank?: FTORank | null,
  explicitStatus?: string | null,
  isOverwatcher?: boolean | null,
): FTORank | null {
  if (!user) return null;
  const isElevated = isElevatedPortalRole(user);

  // Preserve explicit OVERWATCH designation even for High Command / HR / Admin accounts
  if (isOverwatcher || explicitRank === 'OVERWATCH') {
    if (explicitStatus === 'Removed' && !isElevated) return null;
    return 'OVERWATCH';
  }
  // Preserve explicit assigned FTO rank (FTH / FTS / FTI / FTO / FTT) even for HR / HC / Admin
  if (explicitRank) {
    if (explicitStatus === 'Removed') {
      return isElevated ? 'FTH' : null;
    }
    return explicitRank;
  }
  if (explicitStatus === 'Removed' && !isElevated) return null;
  const fromTitles = parseFTORankFromTitles(user.titles);
  if (fromTitles) return fromTitles;
  if (isElevated) {
    return 'FTH';
  }
  if (Array.isArray(user.led_sub_departments) && user.led_sub_departments.some(d => d.toLowerCase() === 'ftd')) {
    return 'FTH';
  }
  if ((user.sub_department || '').toLowerCase().includes('ftd')) {
    return 'FTO';
  }
  return null;
}

/**
 * Validates if the user can open the FTO Workplace (FTT-FTH, OVERWATCH, FTD dept, High Command, HR, Admin).
 * Does NOT grant access from stray `cert_fto` flags alone — officer must be on `fto_ranks`,
 * hold an FTO rank title (`FTT`–`FTH`), belong to/lead `FTD`, or be `High Command` / `HR` / `Admin`.
 */
export function canAccessFTOWorkplace(
  user: Partial<Employee> | null | undefined,
  explicitRank?: FTORank | null,
  explicitStatus?: string | null,
  isOverwatcher?: boolean | null,
): boolean {
  if (!user) return false;
  if (isElevatedPortalRole(user)) return true;
  return resolveUserFTORank(user, explicitRank, explicitStatus, isOverwatcher) !== null;
}

/**
 * FTO (2) and above — plus HR, High Command, and Admin — can log/update interviews and conduct training sessions.
 */
export function canLogFTORecords(
  rank: FTORank | null | undefined,
  user?: Partial<Employee> | null,
): boolean {
  if (isElevatedPortalRole(user)) return true;
  if (!rank) return false;
  return FTO_RANK_ORDER[rank] >= FTO_RANK_ORDER.FTO;
}

/**
 * FTS (4), FTH (5), OVERWATCH (5), HR, High Command, and Admins have full FTO management permissions.
 */
export function canManageFTO(
  rank: FTORank | null | undefined,
  user?: Partial<Employee> | null,
): boolean {
  if (isElevatedPortalRole(user)) return true;
  if (!rank) return false;
  return FTO_RANK_ORDER[rank] >= FTO_RANK_ORDER.FTS;
}

/**
 * Strictly gates editing the FTO Roster (status changes, rank assignments, edits, deletes)
 * to FTH, OVERWATCH, HR, High Command, and Admin only (NOT FTS/FTI/FTO/FTT).
 * Mirrors `private.can_edit_fto_roster()` in SQL.
 */
export function canEditFTORoster(
  user: Partial<Employee> | null | undefined,
  resolvedRank: FTORank | null | undefined,
): boolean {
  if (!user) return false;
  const role = (user.role || '').trim().toLowerCase();
  if (isTrueAdmin(user) || role === 'admin' || role === 'high command' || role === 'hr') {
    return true;
  }
  return resolvedRank === 'OVERWATCH' || resolvedRank === 'FTH';
}

/**
 * Strictly gates the FTO Logs page to OVERWATCH, FTH, and Admin only (NOT FTS/FTI/FTO/FTT).
 * Mirrors `private.can_view_fto_logs()` in SQL.
 */
export function canViewFTOLogs(
  user: Partial<Employee> | null | undefined,
  resolvedRank: FTORank | null | undefined,
): boolean {
  if (!user) return false;
  const role = (user.role || '').trim().toLowerCase();
  if (isTrueAdmin(user) || role === 'admin') return true;
  return resolvedRank === 'OVERWATCH' || resolvedRank === 'FTH';
}

/**
 * Validates if the user can review Cadet Academy test results (FTD, HR, High Command, or Admin).
 */
export function canReviewCadetTests(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  const role = (user.role || '').trim().toLowerCase();
  return isTrueAdmin(user) || role === 'admin' || isHighCommandOrHR(user) || isFTDMember(user);
}

/**
 * Validates if the user can access the Cadet Academy / Testing Hub.
 * Allowed: Student (Cadet), FTD, HR, High Command, and Admin.
 */
export function canAccessCadetAcademy(user: Partial<Employee> | null | undefined): boolean {
  if (!user) return false;
  return isStudentOrCadet(user) || canReviewCadetTests(user);
}

/**
 * Validates if the user can review SOI applications for a specific sub-department.
 * They must be High Command, HR, OR their department/role must indicate leadership for that sub-department.
 */
export function canReviewSOI(user: Partial<Employee> | null | undefined, targetSubDepartment: string): boolean {
  if (!user) return false;
  if (isHighCommandOrHR(user)) return true;

  // Check if they are explicitly assigned to lead this sub-department
  if (user.led_sub_departments && Array.isArray(user.led_sub_departments)) {
    if (user.led_sub_departments.some(d => d.toLowerCase() === targetSubDepartment.toLowerCase())) {
      return true;
    }
  }

  // Fallback to text-parsing for legacy or unconfigured users
  const userDept = (user.department || '').toLowerCase();
  const userRole = (user.role || '').toLowerCase();
  const userRank = (user.rank || '').toLowerCase();
  
  const isTargetDept = userDept.includes(targetSubDepartment.toLowerCase()) || userRank.includes(targetSubDepartment.toLowerCase());
  const isLeader = ['instructor', 'supervisor', 'lead', 'command', 'head'].some(keyword => 
    userRole.includes(keyword) || userRank.includes(keyword) || userDept.includes(keyword)
  );

  return isTargetDept && isLeader;
}
