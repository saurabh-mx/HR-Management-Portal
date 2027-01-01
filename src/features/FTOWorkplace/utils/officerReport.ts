import type {
  FTOInterviewRecord,
  FTOShadowNoteRecord,
  FTOTraineeRecord,
  InterviewScorecard,
  RosterEmployeeRow,
  TrainingSessionEntry,
} from '../types';
import { computeScorecardSummary } from './candidates';

export interface MatchedInterviewReport {
  interview: FTOInterviewRecord;
  role: 'Lead' | 'Panel FTO' | 'Co-FTO';
  individualScoreText: string | null;
  individualPercent: number | null;
  finalScoreText: string;
}

export interface MatchedTrainingSession {
  traineeId: string;
  traineeName: string;
  traineeBadge: string | null;
  session: TrainingSessionEntry;
}

export interface OfficerReportSummary {
  interviews: MatchedInterviewReport[];
  cadetInterviews: number;
  experiencedInterviews: number;
  passedCount: number;
  failedCount: number;
  pendingCount: number;
  passRate: number;
  avgScoreGiven: number | null;
  sessions: MatchedTrainingSession[];
  assignedTrainees: FTOTraineeRecord[];
  clearedTrainees: number;
  avgTrainingRating: number | null;
  phaseCounts: Record<number, number>;
  shadowNotes: FTOShadowNoteRecord[];
  lastActiveIso: string | null;
}

function matchesEmployee(
  emp: RosterEmployeeRow,
  id?: string | null,
  nameOrText?: string | null,
): boolean {
  if (id && emp.id && id === emp.id) return true;
  if (!nameOrText) return false;
  const hay = nameOrText.toLowerCase();
  const empName = (emp.name || '').trim().toLowerCase();
  return Boolean(empName && hay.includes(empName));
}

export function buildOfficerReport(
  emp: RosterEmployeeRow,
  allInterviews: FTOInterviewRecord[],
  allTrainees: FTOTraineeRecord[],
  allShadowNotes: FTOShadowNoteRecord[],
): OfficerReportSummary {
  const matchedInterviews: MatchedInterviewReport[] = [];
  let cadetInterviews = 0;
  let experiencedInterviews = 0;
  let passedCount = 0;
  let failedCount = 0;
  let pendingCount = 0;
  let decidedCount = 0;
  const givenPercents: number[] = [];
  let latestMs = 0;

  const trackDate = (iso?: string | null) => {
    if (!iso) return;
    const ms = new Date(iso).getTime();
    if (Number.isFinite(ms) && ms > latestMs) latestMs = ms;
  };

  for (const iv of allInterviews) {
    const sc = iv.scorecard || {};
    const evals = Array.isArray(sc.evaluations) ? sc.evaluations : [];
    const matchedEval = evals.find((ev) => matchesEmployee(emp, ev.officer_id, ev.officer_name));
    const isLead = matchesEmployee(emp, iv.interviewer_id, iv.interviewer_name);
    const isCo = !isLead && matchesEmployee(emp, null, iv.co_interviewers);

    if (!isLead && !matchedEval && !isCo) continue;

    trackDate(iv.interview_date);

    const finalSum = computeScorecardSummary(sc, iv.application_type);
    const finalScoreText =
      finalSum.ratedCount > 0
        ? `${finalSum.total}/${finalSum.max} (${finalSum.percent}%)`
        : iv.score !== null && iv.score !== undefined
          ? `${iv.score}%`
          : '—';

    let individualScoreText: string | null = null;
    let individualPercent: number | null = null;
    if (matchedEval) {
      const evSum = computeScorecardSummary(
        matchedEval.ratings as InterviewScorecard,
        iv.application_type,
      );
      if (evSum.ratedCount > 0) {
        individualScoreText = `${evSum.total}/${evSum.max} (${evSum.percent}%)`;
        individualPercent = evSum.percent;
        if (evSum.percent !== null) givenPercents.push(evSum.percent);
      }
    } else if (isLead && finalSum.percent !== null) {
      individualPercent = finalSum.percent;
      givenPercents.push(finalSum.percent);
    }

    if (iv.application_type === 'Cadet Interview') cadetInterviews++;
    else experiencedInterviews++;

    if (iv.outcome === 'Passed') {
      passedCount++;
      decidedCount++;
    } else if (iv.outcome === 'Failed' || iv.outcome === 'Blacklisted') {
      failedCount++;
      decidedCount++;
    } else if (iv.outcome === 'Pending' || iv.outcome === 'Scheduled') {
      pendingCount++;
    }

    matchedInterviews.push({
      interview: iv,
      role: isLead ? 'Lead' : matchedEval ? 'Panel FTO' : 'Co-FTO',
      individualScoreText,
      individualPercent,
      finalScoreText,
    });
  }

  matchedInterviews.sort(
    (a, b) =>
      new Date(b.interview.interview_date).getTime() -
      new Date(a.interview.interview_date).getTime(),
  );

  const sessions: MatchedTrainingSession[] = [];
  const ratingVals: number[] = [];
  const phaseCounts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const assignedTrainees: FTOTraineeRecord[] = [];
  let clearedTrainees = 0;

  for (const tr of allTrainees) {
    if (matchesEmployee(emp, tr.assigned_fto_id, tr.assigned_fto_name)) {
      assignedTrainees.push(tr);
      if (tr.status === 'Cleared for Solo') clearedTrainees++;
    }
    for (const s of tr.sessions || []) {
      if (matchesEmployee(emp, null, s.trainer_name)) {
        sessions.push({
          traineeId: tr.id,
          traineeName: tr.trainee_name,
          traineeBadge: tr.badge_number,
          session: s,
        });
        if (typeof s.rating === 'number' && Number.isFinite(s.rating)) {
          ratingVals.push(s.rating);
        }
        phaseCounts[s.phase] = (phaseCounts[s.phase] || 0) + 1;
        trackDate(s.date);
      }
    }
  }

  sessions.sort((a, b) => new Date(b.session.date).getTime() - new Date(a.session.date).getTime());

  const shadowNotes = allShadowNotes
    .filter((n) => matchesEmployee(emp, n.author_id, n.author_name))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  shadowNotes.forEach((n) => trackDate(n.created_at));

  return {
    interviews: matchedInterviews,
    cadetInterviews,
    experiencedInterviews,
    passedCount,
    failedCount,
    pendingCount,
    passRate: decidedCount > 0 ? Math.round((passedCount / decidedCount) * 100) : 0,
    avgScoreGiven:
      givenPercents.length > 0
        ? Math.round(givenPercents.reduce((a, b) => a + b, 0) / givenPercents.length)
        : null,
    sessions,
    assignedTrainees,
    clearedTrainees,
    avgTrainingRating:
      ratingVals.length > 0
        ? Math.round((ratingVals.reduce((a, b) => a + b, 0) / ratingVals.length) * 10) / 10
        : null,
    phaseCounts,
    shadowNotes,
    lastActiveIso: latestMs > 0 ? new Date(latestMs).toISOString() : null,
  };
}
