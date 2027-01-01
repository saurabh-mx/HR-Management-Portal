import {
  CADET_SCORECARD_CRITERIA,
  SCORECARD_CRITERIA,
  type ApplicationType,
  type FTOEvaluationEntry,
  type FTOInterviewRecord,
  type InterviewScorecard,
  type ScorecardCriterionKey,
} from '../types';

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

export function sanitizeHttpUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getCriteriaForType(applicationType?: ApplicationType | string | null) {
  return applicationType === 'Cadet Interview' ? CADET_SCORECARD_CRITERIA : SCORECARD_CRITERIA;
}

export function computeScorecardSummary(
  scorecard?: InterviewScorecard | null,
  applicationType?: ApplicationType | string | null,
): {
  total: number;
  max: number;
  ratedCount: number;
  percent: number | null;
} {
  const criteria = getCriteriaForType(applicationType);
  const max = criteria.length * 5;
  if (!scorecard) {
    return { total: 0, max, ratedCount: 0, percent: null };
  }
  let total = 0;
  let ratedCount = 0;
  for (const item of criteria) {
    const value = scorecard[item.key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      total += value;
      ratedCount++;
    }
  }
  const roundedTotal = Math.round(total * 10) / 10;
  return {
    total: roundedTotal,
    max,
    ratedCount,
    percent: ratedCount > 0 ? Math.round((roundedTotal / max) * 100) : null,
  };
}

export function getVerdictFromPercent(percent: number | null): {
  label: string;
  badgeClass: string;
} | null {
  if (percent === null || !Number.isFinite(percent)) return null;
  if (percent >= 85) {
    return {
      label: 'Strong Pass',
      badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    };
  }
  if (percent >= 70) {
    return {
      label: 'Pass',
      badgeClass: 'bg-green-500/20 text-green-200 border-green-400/40',
    };
  }
  if (percent >= 55) {
    return {
      label: 'Borderline / Deferred',
      badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
    };
  }
  return {
    label: 'Fail / Needs Work',
    badgeClass: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  };
}

/**
 * Averages individual FTO evaluations per criterion and computes the final
 * average total (/20 or /35) and percentage (/100).
 */
export function computeAverageFromEvaluations(
  evaluations: FTOEvaluationEntry[],
  applicationType?: ApplicationType | string | null,
): {
  averagedRatings: Partial<Record<ScorecardCriterionKey, number | null>>;
  total: number;
  max: number;
  ratedCount: number;
  percent: number | null;
  evaluatorCount: number;
  verdict: { label: string; badgeClass: string } | null;
  perEvaluatorSummaries: Array<{
    id: string;
    officer_name: string;
    total: number;
    max: number;
    ratedCount: number;
    percent: number | null;
  }>;
} {
  const criteria = getCriteriaForType(applicationType);
  const max = criteria.length * 5;
  const averagedRatings: Partial<Record<ScorecardCriterionKey, number | null>> = {};

  for (const c of criteria) {
    const vals: number[] = [];
    for (const ev of evaluations) {
      const v = ev.ratings?.[c.key];
      if (typeof v === 'number' && Number.isFinite(v)) {
        vals.push(v);
      }
    }
    if (vals.length > 0) {
      const avg = vals.reduce((acc, x) => acc + x, 0) / vals.length;
      averagedRatings[c.key] = Math.round(avg * 10) / 10;
    } else {
      averagedRatings[c.key] = null;
    }
  }

  const perEvaluatorSummaries = evaluations.map((ev) => {
    let sum = 0;
    let count = 0;
    for (const c of criteria) {
      const v = ev.ratings?.[c.key];
      if (typeof v === 'number' && Number.isFinite(v)) {
        sum += v;
        count++;
      }
    }
    const roundedSum = Math.round(sum * 10) / 10;
    return {
      id: ev.id,
      officer_name: ev.officer_name,
      total: roundedSum,
      max,
      ratedCount: count,
      percent: count > 0 ? Math.round((roundedSum / max) * 100) : null,
    };
  });

  const scoredEvaluators = perEvaluatorSummaries.filter((s) => s.ratedCount > 0);
  let total = 0;
  let ratedCount = 0;
  for (const c of criteria) {
    const v = averagedRatings[c.key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      total += v;
      ratedCount++;
    }
  }
  const roundedTotal = Math.round(total * 10) / 10;
  const percent =
    scoredEvaluators.length > 0
      ? Math.round(
          scoredEvaluators.reduce((acc, s) => acc + (s.percent || 0), 0) /
            scoredEvaluators.length,
        )
      : ratedCount > 0
        ? Math.round((roundedTotal / max) * 100)
        : null;

  return {
    averagedRatings,
    total: roundedTotal,
    max,
    ratedCount,
    percent,
    evaluatorCount: scoredEvaluators.length,
    verdict: getVerdictFromPercent(percent),
    perEvaluatorSummaries,
  };
}

export function buildAutoFinalRemark(
  evaluations: FTOEvaluationEntry[],
  applicationType?: ApplicationType | string | null,
): string {
  const avg = computeAverageFromEvaluations(evaluations, applicationType);
  if (avg.evaluatorCount === 0) return '';
  const header = `Final Average: ${avg.total}/${avg.max} (${avg.percent}%)${avg.verdict ? ` — ${avg.verdict.label}` : ''} across ${avg.evaluatorCount} ${avg.evaluatorCount === 1 ? 'FTO' : 'FTOs'}.`;
  const lines = evaluations
    .map((ev) => {
      const s = avg.perEvaluatorSummaries.find((x) => x.id === ev.id);
      const scorePart = s && s.ratedCount > 0 ? `${s.total}/${s.max} (${s.percent}%)` : 'No score';
      const remarkPart = ev.remarks?.trim() ? ` — ${ev.remarks.trim()}` : '';
      return `• ${ev.officer_name}: ${scorePart}${remarkPart}`;
    })
    .filter(Boolean);
  return [header, ...lines].join('\n');
}

export function formatScorecardText(fields: {
  applicationType: ApplicationType | string;
  name: string;
  phone: string;
  cid: string;
  discord: string;
  cv: string;
  scorecard: InterviewScorecard;
  officerPresent: string;
  reviewAllOver: string;
  pov: string;
  timestamp: string;
}): string {
  const fmt = (val?: number | null) =>
    typeof val === 'number' && Number.isFinite(val) ? `${val}/5` : '';
  const summary = computeScorecardSummary(fields.scorecard, fields.applicationType);
  const evals = (fields.scorecard.evaluations || []).filter(Boolean);
  const verdict = getVerdictFromPercent(summary.percent);
  const totalLine =
    summary.ratedCount > 0
      ? `Total${evals.length > 1 ? ' (Avg)' : ''} : ${summary.total}/${summary.max} (${summary.percent}%)${verdict ? ` - ${verdict.label}` : ''}`
      : '';

  const evalBreakdownLines =
    evals.length > 1
      ? [
          '',
          `Individual FTO Scores (${evals.length}):`,
          ...evals.map((ev) => {
            const evSum = computeScorecardSummary(ev.ratings as InterviewScorecard, fields.applicationType);
            const scoreStr = evSum.ratedCount > 0 ? `${evSum.total}/${evSum.max} (${evSum.percent}%)` : 'Unscored';
            const remStr = ev.remarks?.trim() ? ` | ${ev.remarks.trim()}` : '';
            return `- ${ev.officer_name}: ${scoreStr}${remStr}`;
          }),
        ]
      : [];

  if (fields.applicationType === 'Cadet Interview') {
    return [
      `Name : ${fields.name}`,
      `CID: ${fields.cid}`,
      `Discord ID: ${fields.discord}`,
      ``,
      `Everything Out of 5`,
      `CONFIDENCE: - ${fmt(fields.scorecard.confidence)}`,
      `Basic Knowledge:- ${fmt(fields.scorecard.basic_knowledge)}`,
      `Situation Awareness:- ${fmt(fields.scorecard.situation_awareness)}`,
      `INTRODUCTION:- ${fmt(fields.scorecard.introduction)}`,
      ...(totalLine ? [totalLine] : []),
      ...evalBreakdownLines,
      `Remarks: ${fields.reviewAllOver}`,
      `fto involved :- ${fields.officerPresent}`,
      `pov: ${fields.pov}`,
      `time stamp: ${fields.timestamp}`,
    ].join('\n');
  }

  return [
    `Name - ${fields.name}`,
    `Ph No - ${fields.phone}`,
    `CID - ${fields.cid}`,
    `Discord ID: ${fields.discord}`,
    `CV: ${fields.cv}`,
    `out of 5`,
    `SOP : ${fmt(fields.scorecard.sop)}`,
    `10-Codes : ${fmt(fields.scorecard.ten_codes)}`,
    `Situation Handling : ${fmt(fields.scorecard.situation_handling)}`,
    `Penal Codes : ${fmt(fields.scorecard.penal_codes)}`,
    `Case Laws : ${fmt(fields.scorecard.case_laws)}`,
    `Amendments : ${fmt(fields.scorecard.amendments)}`,
    `Basic Knowledge : ${fmt(fields.scorecard.basic_knowledge)}`,
    ...(totalLine ? [totalLine] : []),
    ...evalBreakdownLines,
    ``,
    `Officer Present : ${fields.officerPresent}`,
    `Review All Over : ${fields.reviewAllOver}`,
    ``,
    `POV: ${fields.pov}`,
    `Timestamp: ${fields.timestamp}`,
  ].join('\n');
}

export function buildInterviewsCsv(
  interviews: FTOInterviewRecord[],
  attemptMap: Map<string, AttemptMeta>,
): string {
  const headers = [
    'Attempt',
    'Total Attempts',
    'Application Type',
    'Name',
    'Ph No',
    'CID',
    'Discord ID',
    'CV',
    'Interview Date',
    'Where',
    'SOP (/5)',
    '10-Codes (/5)',
    'Situation Handling (/5)',
    'Penal Codes (/5)',
    'Case Laws (/5)',
    'Amendments (/5)',
    'Basic Knowledge (/5)',
    'CONFIDENCE (/5)',
    'Situation Awareness (/5)',
    'INTRODUCTION (/5)',
    'Total Score',
    'Max Score',
    'Score (/100)',
    'Officer Present / FTO Involved',
    'Review All Over / Remarks',
    'Outcome',
    'Reapply Eligible Date',
    'POV',
    'Timestamp',
    'Interviewer',
    'Interviewer FTO Rank',
  ];

  const rows = interviews.map((row) => {
    const meta = attemptMap.get(row.id);
    const sc = row.scorecard || {};
    const summary = computeScorecardSummary(sc, row.application_type);
    return [
      meta?.attemptNumber ?? 1,
      meta?.totalAttempts ?? 1,
      row.application_type,
      row.candidate_name,
      row.phone_number || '',
      row.citizen_id || '',
      row.discord_tag || '',
      sc.cv || '',
      row.interview_date,
      row.location,
      sc.sop ?? '',
      sc.ten_codes ?? '',
      sc.situation_handling ?? '',
      sc.penal_codes ?? '',
      sc.case_laws ?? '',
      sc.amendments ?? '',
      sc.basic_knowledge ?? '',
      sc.confidence ?? '',
      sc.situation_awareness ?? '',
      sc.introduction ?? '',
      summary.ratedCount > 0 ? summary.total : '',
      summary.ratedCount > 0 ? summary.max : '',
      row.score ?? '',
      row.co_interviewers || row.interviewer_name,
      row.notes || '',
      row.outcome,
      row.reapply_eligible_date || '',
      sc.pov || '',
      sc.timestamp || '',
      row.interviewer_name,
      row.interviewer_fto_rank || '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
