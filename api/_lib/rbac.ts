import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type AccessTier = 'officer' | 'hr_high_command' | 'admin';

export interface EmployeeRecord {
  id: string;
  name: string;
  role: string;
  is_admin: boolean;
  department?: string | null;
  rank?: string | null;
  badge_number?: string | null;
  discord_tag?: string | null;
  status?: string | null;
  citizen_id?: string | null;
  phone_number?: string | null;
  department_join_date?: string | null;
  duration_in_department?: string | null;
  last_promotion_date?: string | null;
  days_since_last_promoted?: number | null;
  sub_department?: string | null;
  led_sub_departments?: string[] | null;
  titles?: string | null;
  notes?: string | null;
  cert_fto?: boolean | null;
  cert_asd?: boolean | null;
  cert_heat?: boolean | null;
  cert_swat?: boolean | null;
  cert_cid?: boolean | null;
  cert_meu?: boolean | null;
  cert_k9?: boolean | null;
  cert_sop?: boolean | null;
  callsign?: string | null;
  avatar_url?: string | null;
}

export interface ResolvedCaller {
  authUserId: string;
  authEmail: string;
  tier: AccessTier;
  employee: EmployeeRecord;
  displayIdentity: string;
  siteUrl: string;
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const EMPLOYEE_SAFE_COLUMNS = [
  'id',
  'name',
  'role',
  'is_admin',
  'department',
  'rank',
  'badge_number',
  'discord_tag',
  'status',
  'citizen_id',
  'phone_number',
  'department_join_date',
  'duration_in_department',
  'last_promotion_date',
  'days_since_last_promoted',
  'sub_department',
  'led_sub_departments',
  'titles',
  'notes',
  'cert_fto',
  'cert_asd',
  'cert_heat',
  'cert_swat',
  'cert_cid',
  'cert_meu',
  'cert_k9',
  'cert_sop',
  'callsign',
  'avatar_url',
].join(', ');

export { EMPLOYEE_SAFE_COLUMNS };

export function getSupabaseAdmin(): SupabaseClient {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new HttpError(
      500,
      'AI assistant backend is not configured. Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY on the server.'
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export function resolveAccessTier(employee: Pick<EmployeeRecord, 'role' | 'is_admin'>): AccessTier {
  if (employee.is_admin === true) {
    return 'admin';
  }
  const normalizedRole = (employee.role || '').trim().toLowerCase();
  if (normalizedRole === 'admin') {
    return 'admin';
  }
  if (normalizedRole === 'high command' || normalizedRole === 'hr') {
    return 'hr_high_command';
  }
  // Strict 3-tier model: all other roles (Student, Patrol Officer, Supervisor, Command, etc.)
  // are scoped strictly to their own records and public portal resources.
  return 'officer';
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

/**
 * Quotes a literal value for safe inclusion inside PostgREST `.or(...)` filters
 * so characters like commas or parentheses cannot break filter syntax.
 */
export function quotePostgrestValue(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function sanitizeSiteUrl(request: Request): string {
  const configured = process.env.SITE_URL || process.env.VITE_SITE_URL;
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fallback to request origin below
    }
  }

  const originHeader = request.headers.get('origin');
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fallback to request URL below
    }
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return 'https://sasp-portal-beryl.vercel.app';
  }
}

/**
 * Checks whether a stored officer identifier string (such as "Alex Hawk (LT-705)",
 * "Alex Hawk (HS-710)" after a badge/rank change, or "A. Hawk (LT-705)") belongs
 * to the given caller. Prevents prefix collisions like "Sam" matching "Samantha"
 * or badge "10" matching "101".
 */
export function matchesOfficerRecord(
  recordIdentifier: string | null | undefined,
  caller: Pick<EmployeeRecord, 'name' | 'badge_number'>
): boolean {
  if (!recordIdentifier) return false;

  const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const raw = normalize(recordIdentifier);
  const callerName = normalize(caller.name || '');
  const callerBadge = normalize(caller.badge_number || '');

  if (!raw || !callerName) return false;

  const badgeParenMatch = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (badgeParenMatch) {
    const recordName = normalize(badgeParenMatch[1]);
    const recordBadge = normalize(badgeParenMatch[2]);
    // Exact badge match (covers abbreviated names like "A. Hawk (LT-705)")
    if (callerBadge && recordBadge === callerBadge) return true;
    // Exact full name match (covers historical records under a previous badge after promotion, e.g. "Alex Hawk (HS-710)")
    if (recordName === callerName) return true;
    return false;
  }

  if (callerBadge && raw === `${callerName} #${callerBadge}`) return true;

  // Exact full name match when no badge suffix is attached
  return raw === callerName;
}

export function listCertifications(employee: EmployeeRecord): string[] {
  const certs: Array<[boolean | null | undefined, string]> = [
    [employee.cert_fto, 'FTO'],
    [employee.cert_asd, 'ASD'],
    [employee.cert_heat, 'HEAT'],
    [employee.cert_swat, 'SWAT'],
    [employee.cert_cid, 'CID'],
    [employee.cert_meu, 'MEU'],
    [employee.cert_k9, 'K9'],
    [employee.cert_sop, 'SOP'],
  ];
  return certs.filter(([enabled]) => Boolean(enabled)).map(([, label]) => label);
}

/**
 * Authenticates the incoming Supabase JWT and resolves the caller's exact
 * employee record and RBAC tier from Postgres. Never trusts client-supplied roles or IDs.
 */
export async function authenticateAndResolveCaller(
  request: Request,
  supabaseAdmin: SupabaseClient
): Promise<ResolvedCaller> {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1]?.trim();

  if (!accessToken) {
    throw new HttpError(401, 'Missing authentication token. Please sign in to use the AI assistant.');
  }

  const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);
  if (authError || !authData?.user) {
    throw new HttpError(401, 'Invalid or expired session. Please sign in again.');
  }

  const user = authData.user;
  const email = (user.email || '').trim();
  const userMeta = (user.user_metadata || {}) as Record<string, unknown>;
  const isCustomOfficerLogin = Boolean(
    userMeta.officer_id || email.toLowerCase().endsWith('@hr-portal.internal')
  );

  let employee: EmployeeRecord | null = null;

  if (isCustomOfficerLogin) {
    let resolvedOfficerId = typeof userMeta.officer_id === 'string' ? userMeta.officer_id.trim() : '';

    if (!resolvedOfficerId && email) {
      const username = email.split('@')[0]?.trim();
      if (username) {
        // Strictly select only officer_id — never read password hashes or secrets
        const { data: cred } = await supabaseAdmin
          .from('auth_credentials')
          .select('officer_id')
          .eq('username', username)
          .maybeSingle();

        if (cred && typeof cred.officer_id === 'string') {
          resolvedOfficerId = cred.officer_id;
        }
      }
    }

    if (resolvedOfficerId) {
      const { data, error: empError } = await supabaseAdmin
        .from('employees')
        .select(EMPLOYEE_SAFE_COLUMNS)
        .eq('id', resolvedOfficerId)
        .maybeSingle();
      if (empError) {
        console.error('[api/chat] Employee lookup by id failed:', empError.message);
        throw new HttpError(500, 'Failed to verify officer profile on the server.');
      }
      employee = (data as unknown as EmployeeRecord | null) ?? null;
    }
  } else {
    let discordId = '';
    if (typeof userMeta.preferred_username === 'string' && userMeta.preferred_username.trim()) {
      discordId = userMeta.preferred_username.trim();
    } else if (typeof userMeta.name === 'string' && userMeta.name.trim()) {
      discordId = userMeta.name.trim();
    } else if (email) {
      discordId = email.split('@')[0]?.trim() || '';
    }

    discordId = discordId.split('#')[0]?.trim() || '';

    if (discordId) {
      const { data, error: empError } = await supabaseAdmin
        .from('employees')
        .select(EMPLOYEE_SAFE_COLUMNS)
        .ilike('discord_tag', escapeLikePattern(discordId))
        .maybeSingle();
      if (empError) {
        console.error('[api/chat] Employee lookup by discord_tag failed:', empError.message);
        throw new HttpError(500, 'Failed to verify officer profile on the server.');
      }
      employee = (data as unknown as EmployeeRecord | null) ?? null;
    }
  }

  if (!employee) {
    throw new HttpError(403, 'Access denied. Your account is not linked to an active roster record.');
  }

  const tier = resolveAccessTier(employee);
  const badgeSuffix = employee.badge_number ? ` (${employee.badge_number})` : '';

  return {
    authUserId: user.id,
    authEmail: email,
    tier,
    employee,
    displayIdentity: `${employee.name}${badgeSuffix}`,
    siteUrl: sanitizeSiteUrl(request),
  };
}

export async function logAiQueryAudit(
  supabaseAdmin: SupabaseClient,
  caller: ResolvedCaller,
  promptPreview: string
): Promise<void> {
  try {
    const truncated = promptPreview.replace(/\s+/g, ' ').trim().slice(0, 220);
    await supabaseAdmin.from('audit_logs').insert([
      {
        admin_email: caller.displayIdentity || caller.authEmail || 'System',
        action_type: 'AI_ASSISTANT_QUERY',
        target_employee: caller.displayIdentity,
        details: `[tier=${caller.tier}] ${truncated || '(empty query)'}`,
      },
    ]);
  } catch (err) {
    console.error('[api/chat] Failed to write AI query audit log:', err);
  }
}
