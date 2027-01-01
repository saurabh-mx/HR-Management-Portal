import type { FTOInterviewRecord } from '../types';

export function normalizeLookupKey(value?: string | null): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isSameCandidate(
  a: Pick<FTOInterviewRecord, 'candidate_name' | 'citizen_id' | 'discord_tag'>,
  b: Pick<FTOInterviewRecord, 'candidate_name' | 'citizen_id' | 'discord_tag'>,
): boolean {
  const aCid = normalizeLookupKey(a.citizen_id);
  const bCid = normalizeLookupKey(b.citizen_id);
  if (aCid && bCid && aCid === bCid) return true;

  const aDiscord = normalizeLookupKey(a.discord_tag).replace(/#0$/, '');
  const bDiscord = normalizeLookupKey(b.discord_tag).replace(/#0$/, '');
  if (aDiscord && bDiscord && aDiscord === bDiscord) return true;

  const aName = normalizeLookupKey(a.candidate_name);
  const bName = normalizeLookupKey(b.candidate_name);
  return Boolean(aName && bName && aName === bName);
}

/**
 * Returns all interview attempts matching a candidate (by Citizen ID, Discord Tag, or Name),
 * sorted oldest -> newest so Attempt #1 is always the candidate's very first application.
 */
export function getCandidateHistory(
  target: Pick<FTOInterviewRecord, 'candidate_name' | 'citizen_id' | 'discord_tag'>,
  allInterviews: FTOInterviewRecord[],
): FTOInterviewRecord[] {
  const hasAny =
    normalizeLookupKey(target.candidate_name).length > 0 ||
    normalizeLookupKey(target.citizen_id).length > 0 ||
    normalizeLookupKey(target.discord_tag).length > 0;
  if (!hasAny) return [];

  return allInterviews
    .filter((row) => isSameCandidate(target, row))
    .sort((a, b) => new Date(a.interview_date).getTime() - new Date(b.interview_date).getTime());
}

export interface AttemptMeta {
  attemptNumber: number;
  totalAttempts: number;
  groupKey: string;
}

/**
 * Groups interviews into unique candidates using union-find across
 * Citizen ID, Discord Tag, and normalized Name so linked attempts stay unified.
 */
export function computeAttemptMap(interviews: FTOInterviewRecord[]): Map<string, AttemptMeta> {
  const n = interviews.length;
  const parent = Array.from({ length: n }, (_, i) => i);

  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) {
      parent[cur] = parent[parent[cur]];
      cur = parent[cur];
    }
    return cur;
  };

  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const keyIndex = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const row = interviews[i];
    const keys: string[] = [];
    const cid = normalizeLookupKey(row.citizen_id);
    const discord = normalizeLookupKey(row.discord_tag).replace(/#0$/, '');
    const name = normalizeLookupKey(row.candidate_name);
    if (cid) keys.push(`cid:${cid}`);
    if (discord) keys.push(`dsc:${discord}`);
    if (name) keys.push(`nam:${name}`);

    for (const k of keys) {
      const existing = keyIndex.get(k);
      if (existing !== undefined) {
        union(i, existing);
      } else {
        keyIndex.set(k, i);
      }
    }
  }

  const groups = new Map<number, FTOInterviewRecord[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = groups.get(root) || [];
    list.push(interviews[i]);
    groups.set(root, list);
  }

  const result = new Map<string, AttemptMeta>();
  for (const [root, list] of groups.entries()) {
    const sorted = [...list].sort(
      (a, b) => new Date(a.interview_date).getTime() - new Date(b.interview_date).getTime(),
    );
    const total = sorted.length;
    sorted.forEach((row, idx) => {
      result.set(row.id, {
        attemptNumber: idx + 1,
        totalAttempts: total,
        groupKey: `g-${root}`,
      });
    });
  }

  return result;
}

export function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205' || error.code === '42P01') return true;
  const msg = (error.message || '').toLowerCase();
  return msg.includes('could not find the table') || (msg.includes('relation') && msg.includes('does not exist'));
}

function escapeCsvCell(raw: unknown): string {
  let str = String(raw ?? '');
  // Neutralize spreadsheet formula injection when exported to Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildInterviewsCsv(
  interviews: FTOInterviewRecord[],
  attemptMap: Map<string, AttemptMeta>,
): string {
  const headers = [
    'Attempt',
    'Total Attempts',
    'Candidate Name',
    'Citizen ID',
    'Discord Tag',
    'Phone',
    'Application Type',
    'Interview Date',
    'Location',
    'Interviewer',
    'Interviewer FTO Rank',
    'Co-Interviewers',
    'Outcome',
    'Score',
    'Reapply Eligible Date',
    'Strengths',
    'Weaknesses',
    'Notes',
  ];

  const rows = interviews.map((row) => {
    const meta = attemptMap.get(row.id);
    return [
      meta?.attemptNumber ?? 1,
      meta?.totalAttempts ?? 1,
      row.candidate_name,
      row.citizen_id || '',
      row.discord_tag || '',
      row.phone_number || '',
      row.application_type,
      row.interview_date,
      row.location,
      row.interviewer_name,
      row.interviewer_fto_rank || '',
      row.co_interviewers || '',
      row.outcome,
      row.score ?? '',
      row.reapply_eligible_date || '',
      row.strengths || '',
      row.weaknesses || '',
      row.notes || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
