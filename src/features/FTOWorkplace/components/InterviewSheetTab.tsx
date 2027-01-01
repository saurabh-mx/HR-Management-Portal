import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  Download,
  Edit2,
  ExternalLink,
  History,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { supabase } from '@/lib/supabase/supabaseClient';
import { logAuditAction } from '@/lib/auditLogger';
import type { FTORank } from '@/auth/roles/roleMatrix';
import {
  INTERVIEW_LOCATIONS,
  INTERVIEW_OUTCOME_STYLES,
} from '../data/ftoContent';
import {
  APPLICATION_TYPES,
  INTERVIEW_OUTCOMES,
  type ApplicationType,
  type FTOEvaluationEntry,
  type FTOInterviewRecord,
  type FTORankRecord,
  type FTOShadowNoteRecord,
  type InterviewOutcome,
  type InterviewScorecard,
  type RosterEmployeeRow,
  type ScorecardCriterionKey,
} from '../types';
import {
  buildAutoFinalRemark,
  buildInterviewsCsv,
  computeAttemptMap,
  computeAverageFromEvaluations,
  computeScorecardSummary,
  formatScorecardText,
  getCandidateHistory,
  getCriteriaForType,
  getVerdictFromPercent,
  sanitizeHttpUrl,
} from '../utils/candidates';
import { ShadowNotesPanel } from './ShadowNotesPanel';
import { OfficerMentionInput } from './OfficerMentionInput';

interface InterviewSheetTabProps {
  interviews: FTOInterviewRecord[];
  shadowNotes: FTOShadowNoteRecord[];
  allEmployees: RosterEmployeeRow[];
  rankRecords: FTORankRecord[];
  currentUserId: string | null;
  currentUserName: string;
  currentFTORank: FTORank;
  canLog: boolean;
  canManage: boolean;
  dbReady: boolean;
  isRealtimeLive?: boolean;
  onInterviewCreated: (row: FTOInterviewRecord) => void;
  onInterviewUpdated: (row: FTOInterviewRecord) => void;
  onInterviewDeleted: (id: string) => void;
  onShadowNoteCreated: (note: FTOShadowNoteRecord) => void;
  onShadowNoteDeleted: (id: string) => void;
}

function toLocalDateTimeInput(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toLocalMonthKey(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function toLocalDateKey(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

function stripBadgeSuffix(name?: string | null): string {
  return (name || '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
    .toLowerCase();
}

function isRegisteringFTO(
  row: Pick<FTOInterviewRecord, 'interviewer_id' | 'interviewer_name'>,
  currentUserId: string | null,
  currentUserName: string,
): boolean {
  if (currentUserId && row.interviewer_id) {
    return row.interviewer_id === currentUserId;
  }
  const creatorName = stripBadgeSuffix(row.interviewer_name);
  const myName = stripBadgeSuffix(currentUserName);
  return Boolean(!row.interviewer_id && creatorName && myName && creatorName === myName);
}

interface InterviewFormDialogProps {
  editing: FTOInterviewRecord | null;
  allInterviews: FTOInterviewRecord[];
  allEmployees: RosterEmployeeRow[];
  rankRecords: FTORankRecord[];
  currentUserId: string | null;
  currentUserName: string;
  currentFTORank: FTORank;
  canManage: boolean;
  onClose: () => void;
  onSaved: (row: FTOInterviewRecord, mode: 'create' | 'edit') => void;
}

function InterviewFormDialog({
  editing,
  allInterviews,
  allEmployees,
  rankRecords,
  currentUserId,
  currentUserName,
  currentFTORank,
  canManage,
  onClose,
  onSaved,
}: InterviewFormDialogProps) {
  const existingLoc = editing?.location || INTERVIEW_LOCATIONS[0];
  const isPresetLoc = (INTERVIEW_LOCATIONS as readonly string[]).includes(existingLoc);

  const existingScorecard = editing?.scorecard || {};
  const [candidateName, setCandidateName] = useState(editing?.candidate_name || '');
  const [phoneNumber, setPhoneNumber] = useState(editing?.phone_number || '');
  const [citizenId, setCitizenId] = useState(editing?.citizen_id || '');
  const [discordTag, setDiscordTag] = useState(editing?.discord_tag || '');
  const [cv, setCv] = useState(existingScorecard.cv || '');
  const [evaluations, setEvaluations] = useState<FTOEvaluationEntry[]>(() => {
    const existingEvals = existingScorecard.evaluations;
    if (Array.isArray(existingEvals) && existingEvals.length > 0) {
      return existingEvals;
    }
    return [
      {
        id: editing?.interviewer_id || currentUserId || 'eval-1',
        officer_id: editing ? editing.interviewer_id : currentUserId,
        officer_name: editing?.interviewer_name || currentUserName,
        fto_rank: editing?.interviewer_fto_rank || currentFTORank,
        ratings: {
          sop: existingScorecard.sop ?? null,
          ten_codes: existingScorecard.ten_codes ?? null,
          situation_handling: existingScorecard.situation_handling ?? null,
          penal_codes: existingScorecard.penal_codes ?? null,
          case_laws: existingScorecard.case_laws ?? null,
          amendments: existingScorecard.amendments ?? null,
          basic_knowledge: existingScorecard.basic_knowledge ?? null,
          confidence: existingScorecard.confidence ?? null,
          situation_awareness: existingScorecard.situation_awareness ?? null,
          introduction: existingScorecard.introduction ?? null,
        },
        remarks: editing?.notes || '',
        submitted_at: editing?.updated_at || new Date().toISOString(),
      },
    ];
  });
  const [activeEvalId, setActiveEvalId] = useState<string>(() => {
    const existingEvals = existingScorecard.evaluations;
    if (Array.isArray(existingEvals) && existingEvals.length > 0) {
      const mine = existingEvals.find(
        (ev) =>
          (currentUserId && ev.officer_id === currentUserId) ||
          ev.officer_name.toLowerCase() === currentUserName.toLowerCase(),
      );
      return mine ? mine.id : existingEvals[0].id;
    }
    return editing?.interviewer_id || currentUserId || 'eval-1';
  });
  const [showAddEvalPicker, setShowAddEvalPicker] = useState(false);
  const [addEvalSearch, setAddEvalSearch] = useState('');
  const [officerPresent, setOfficerPresent] = useState(
    editing?.co_interviewers || editing?.interviewer_name || currentUserName,
  );
  const [reviewAllOver, setReviewAllOver] = useState(editing?.notes || '');
  const [pov, setPov] = useState(existingScorecard.pov || '');
  const [timestamp, setTimestamp] = useState(existingScorecard.timestamp || '');

  const [applicationType, setApplicationType] = useState<ApplicationType>(
    editing?.application_type || 'Cadet Interview',
  );
  const [interviewDate, setInterviewDate] = useState(toLocalDateTimeInput(editing?.interview_date));
  const [locationChoice, setLocationChoice] = useState(isPresetLoc ? existingLoc : 'Other');
  const [customLocation, setCustomLocation] = useState(isPresetLoc ? '' : existingLoc);
  const [outcome, setOutcome] = useState<InterviewOutcome>(editing?.outcome || 'Pending');
  const [reapplyDate, setReapplyDate] = useState(editing?.reapply_eligible_date || '');
  const [copiedForm, setCopiedForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isCadetFormat = applicationType === 'Cadet Interview';
  const activeCriteria = useMemo(() => getCriteriaForType(applicationType), [applicationType]);

  const activeEval =
    evaluations.find((ev) => ev.id === activeEvalId) || evaluations[0];

  const averageSummary = useMemo(
    () => computeAverageFromEvaluations(evaluations, applicationType),
    [evaluations, applicationType],
  );

  const sanitizedEvaluations = useMemo<FTOEvaluationEntry[]>(() => {
    const allowedKeys = new Set<string>(activeCriteria.map((c) => c.key));
    return evaluations.map((ev) => {
      const filteredRatings: Partial<Record<ScorecardCriterionKey, number | null>> = {};
      for (const key of allowedKeys) {
        filteredRatings[key as ScorecardCriterionKey] =
          ev.ratings?.[key as ScorecardCriterionKey] ?? null;
      }
      return {
        ...ev,
        ratings: filteredRatings,
        remarks: (ev.remarks || '').trim() || null,
      };
    });
  }, [evaluations, activeCriteria]);

  const scorecardDraft: InterviewScorecard = useMemo(() => {
    const avg = averageSummary.averagedRatings;
    if (isCadetFormat) {
      return {
        confidence: avg.confidence ?? null,
        basic_knowledge: avg.basic_knowledge ?? null,
        situation_awareness: avg.situation_awareness ?? null,
        introduction: avg.introduction ?? null,
        evaluations: sanitizedEvaluations,
        pov: pov.trim() || null,
        timestamp: timestamp.trim() || null,
      };
    }
    return {
      cv: cv.trim() || null,
      sop: avg.sop ?? null,
      ten_codes: avg.ten_codes ?? null,
      situation_handling: avg.situation_handling ?? null,
      penal_codes: avg.penal_codes ?? null,
      case_laws: avg.case_laws ?? null,
      amendments: avg.amendments ?? null,
      basic_knowledge: avg.basic_knowledge ?? null,
      evaluations: sanitizedEvaluations,
      pov: pov.trim() || null,
      timestamp: timestamp.trim() || null,
    };
  }, [isCadetFormat, cv, averageSummary.averagedRatings, sanitizedEvaluations, pov, timestamp]);

  const scorecardSummary = useMemo(
    () => computeScorecardSummary(scorecardDraft, applicationType),
    [scorecardDraft, applicationType],
  );

  const setCriterionScore = (key: ScorecardCriterionKey, value: number | null) => {
    setEvaluations((prev) =>
      prev.map((ev) =>
        ev.id === activeEval.id
          ? {
              ...ev,
              ratings: { ...ev.ratings, [key]: value },
              submitted_at: new Date().toISOString(),
            }
          : ev,
      ),
    );
  };

  const setActiveEvalRemarks = (remarks: string) => {
    setEvaluations((prev) =>
      prev.map((ev) =>
        ev.id === activeEval.id
          ? { ...ev, remarks, submitted_at: new Date().toISOString() }
          : ev,
      ),
    );
  };

  const addEvaluatorFromOfficer = (emp: RosterEmployeeRow, ftoRank: string | null) => {
    const label = emp.badge_number ? `${emp.name} (${emp.badge_number})` : emp.name;
    setEvaluations((prev) => {
      const existing = prev.find(
        (ev) =>
          (ev.officer_id && ev.officer_id === emp.id) ||
          ev.officer_name.toLowerCase() === label.toLowerCase() ||
          ev.officer_name.toLowerCase() === emp.name.toLowerCase(),
      );
      if (existing) {
        return prev;
      }
      const nextEntry: FTOEvaluationEntry = {
        id: emp.id || `eval-${Date.now()}`,
        officer_id: emp.id,
        officer_name: label,
        fto_rank: ftoRank,
        ratings: {},
        remarks: '',
        submitted_at: new Date().toISOString(),
      };
      // Keep the current FTO on their own tab so tagged co-FTOs can submit later.
      return [...prev, nextEntry];
    });
    setOfficerPresent((prev) => {
      if (prev.toLowerCase().includes(emp.name.toLowerCase())) return prev;
      const trimmed = prev.trim().replace(/[,\s]+$/, '');
      return trimmed ? `${trimmed}, ${label}` : label;
    });
  };

  const removeEvaluator = (id: string) => {
    setEvaluations((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((ev) => ev.id !== id);
      if (activeEvalId === id && next[0]) {
        setActiveEvalId(next[0].id);
      }
      return next;
    });
  };

  const addEvalCandidates = useMemo(() => {
    const q = addEvalSearch.trim().toLowerCase();
    return allEmployees
      .filter((emp) => {
        if (!q) return true;
        return (
          emp.name.toLowerCase().includes(q) ||
          (emp.badge_number || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [allEmployees, addEvalSearch]);

  const handleApplyAverageRemark = () => {
    const generated = buildAutoFinalRemark(evaluations, applicationType);
    if (generated) {
      setReviewAllOver(generated);
    }
  };

  const handleCopyDraftScorecard = async () => {
    const text = formatScorecardText({
      applicationType,
      name: candidateName.trim(),
      phone: phoneNumber.trim(),
      cid: citizenId.trim(),
      discord: discordTag.trim(),
      cv: cv.trim(),
      scorecard: scorecardDraft,
      officerPresent: officerPresent.trim(),
      reviewAllOver: reviewAllOver.trim(),
      pov: pov.trim(),
      timestamp: timestamp.trim(),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedForm(true);
      window.setTimeout(() => setCopiedForm(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted browser contexts
    }
  };

  const priorAttempts = useMemo(() => {
    return getCandidateHistory(
      { candidate_name: candidateName, citizen_id: citizenId, discord_tag: discordTag },
      allInterviews.filter((row) => row.id !== editing?.id),
    );
  }, [candidateName, citizenId, discordTag, allInterviews, editing?.id]);

  const allowedOutcomes = useMemo(
    () => (canManage ? INTERVIEW_OUTCOMES : INTERVIEW_OUTCOMES.filter((o) => o !== 'Blacklisted')),
    [canManage],
  );

  const canSkipRequired = canManage;
  const requireDetails = !canSkipRequired;
  const requireScorecard = !canSkipRequired && outcome !== 'Scheduled' && outcome !== 'No-Show';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = candidateName.trim();
    const resolvedLocation =
      locationChoice === 'Other' ? customLocation.trim() : locationChoice;
    const rawPov = pov.trim();
    const finalNotes =
      reviewAllOver.trim() ||
      (averageSummary.evaluatorCount > 1
        ? buildAutoFinalRemark(evaluations, applicationType)
        : '');

    const missing: string[] = [];
    if (!cleanName) missing.push('Name');
    if (requireDetails) {
      if (!isCadetFormat && !phoneNumber.trim()) missing.push('Ph No');
      if (!citizenId.trim()) missing.push('CID');
      if (!discordTag.trim()) missing.push('Discord ID');
      if (!isCadetFormat && !cv.trim()) missing.push('CV');
      if (!officerPresent.trim()) missing.push(isCadetFormat ? 'FTO Involved' : 'Officer Present');
      if (!resolvedLocation) missing.push('Where (Location)');
    }

    if (requireScorecard) {
      // Allow tagging co-FTOs who will score later — require all criteria on at least one evaluator
      // (preferring the caller's own tab if present).
      const hasFullyScoredEval = evaluations.some((ev) =>
        activeCriteria.every((c) => {
          const val = ev.ratings?.[c.key];
          return typeof val === 'number' && Number.isFinite(val);
        }),
      );
      if (!hasFullyScoredEval) {
        const myEval =
          evaluations.find(
            (ev) =>
              (currentUserId && ev.officer_id === currentUserId) ||
              ev.officer_name.toLowerCase() === currentUserName.toLowerCase(),
          ) || activeEval;
        const missingRatings = activeCriteria
          .filter((c) => {
            const val = myEval.ratings?.[c.key];
            return typeof val !== 'number' || !Number.isFinite(val);
          })
          .map((c) => c.label);
        if (missingRatings.length > 0) {
          missing.push(...missingRatings.map((label) => `${label} (/5)`));
        }
      }
      if (!finalNotes) missing.push(isCadetFormat ? 'Remarks' : 'Review All Over');
      if (!rawPov) missing.push('POV');
      if (!timestamp.trim()) missing.push(isCadetFormat ? 'Time Stamp' : 'Timestamp');
    }

    if (missing.length > 0) {
      setError(`Please fill in all required (*) fields: ${missing.join(', ')}.`);
      return;
    }

    const parsedDate = interviewDate ? new Date(interviewDate) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date and time.');
      return;
    }
    if (rawPov && !sanitizeHttpUrl(rawPov)) {
      setError('POV must be a valid http:// or https:// link.');
      return;
    }

    const payload = {
      candidate_name: cleanName,
      citizen_id: citizenId.trim() || null,
      discord_tag: discordTag.trim() || null,
      phone_number: isCadetFormat ? null : phoneNumber.trim() || null,
      application_type: applicationType,
      interview_date: parsedDate.toISOString(),
      location: resolvedLocation || 'TBD',
      co_interviewers: officerPresent.trim() || null,
      outcome,
      score: averageSummary.percent,
      reapply_eligible_date: reapplyDate || null,
      notes: finalNotes || null,
      scorecard: {
        ...scorecardDraft,
        pov: rawPov ? sanitizeHttpUrl(rawPov) : null,
      },
    };

    setSaving(true);
    try {
      if (editing) {
        const updatePayload = canManage
          ? {
              ...payload,
              reviewed_by_id: currentUserId,
              reviewed_by_name: currentUserName,
              reviewed_at: new Date().toISOString(),
            }
          : payload;

        const { data, error: updError } = await supabase
          .from('fto_interviews')
          .update(updatePayload)
          .eq('id', editing.id)
          .select()
          .single();

        if (updError) {
          const hint =
            updError.code === 'PGRST204' && updError.message.includes('scorecard')
              ? ' Re-run supabase/fto_workplace.sql in Supabase SQL Editor to add the scorecard column.'
              : '';
          setError(`${updError.message}${hint}`);
          return;
        }
        if (data) {
          logAuditAction(
            'FTO_INTERVIEW_UPDATED',
            cleanName,
            `Updated scorecard (${outcome}${scorecardSummary.ratedCount > 0 ? `, ${scorecardSummary.total}/${scorecardSummary.max}` : ''}) at ${resolvedLocation}`,
            currentUserName,
          );
          onSaved(data as FTOInterviewRecord, 'edit');
        }
      } else {
        const { data, error: insError } = await supabase
          .from('fto_interviews')
          .insert([
            {
              ...payload,
              interviewer_id: currentUserId,
              interviewer_name: currentUserName,
              interviewer_fto_rank: currentFTORank,
            },
          ])
          .select()
          .single();

        if (insError) {
          const hint =
            insError.code === 'PGRST204' && insError.message.includes('scorecard')
              ? ' Re-run supabase/fto_workplace.sql in Supabase SQL Editor to add the scorecard column.'
              : '';
          setError(`${insError.message}${hint}`);
          return;
        }
        if (data) {
          logAuditAction(
            'FTO_INTERVIEW_CREATED',
            cleanName,
            `Logged scorecard #${priorAttempts.length + 1} (${outcome}${scorecardSummary.ratedCount > 0 ? `, ${scorecardSummary.total}/${scorecardSummary.max}` : ''}) at ${resolvedLocation}`,
            currentUserName,
          );
          onSaved(data as FTOInterviewRecord, 'create');
        }
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const latestPrior = priorAttempts[priorAttempts.length - 1];
  const hasBlacklist = priorAttempts.some((p) => p.outcome === 'Blacklisted');

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white">
            {editing ? 'Update Interview Entry' : 'Log Candidate Interview'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Entering Name, Citizen ID, or Discord Tag automatically checks past applications.
          </DialogDescription>
        </DialogHeader>

        {/* Live Repeat-Candidate Alert */}
        {priorAttempts.length > 0 && (
          <div
            className={`rounded-xl border p-3.5 space-y-2 ${
              hasBlacklist
                ? 'bg-red-950/60 border-red-500/50 text-red-100'
                : 'bg-amber-950/40 border-amber-500/40 text-amber-100'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${hasBlacklist ? 'text-red-400' : 'text-amber-400'}`} />
              <div className="text-xs space-y-1">
                <p className="font-bold text-sm">
                  {hasBlacklist
                    ? 'BLACKLISTED CANDIDATE MATCHED'
                    : `Repeat Applicant — ${priorAttempts.length} prior ${priorAttempts.length === 1 ? 'application' : 'applications'} found`}
                </p>
                <p className="opacity-90">
                  This will be <strong>Attempt #{priorAttempts.length + (editing ? 0 : 1)}</strong>. Last seen{' '}
                  <strong>{new Date(latestPrior.interview_date).toLocaleDateString()}</strong> at{' '}
                  <strong>{latestPrior.location}</strong> ({latestPrior.outcome}
                  {latestPrior.reapply_eligible_date ? `, re-apply ${latestPrior.reapply_eligible_date}` : ''}).
                </p>
              </div>
            </div>
            <div className="space-y-1 pl-7 text-[11px] opacity-90">
              {priorAttempts.slice(-3).map((p, idx) => (
                <div key={p.id} className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold">#{priorAttempts.length - Math.min(3, priorAttempts.length) + idx + 1}:</span>
                  <span>{new Date(p.interview_date).toLocaleDateString()}</span>
                  <span>· {p.location}</span>
                  <span>· {p.outcome}</span>
                  {p.interviewer_name && <span>· by {p.interviewer_name}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-1">
          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          {/* Format Switcher at Top */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Application Type (Selects Scorecard Format)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {APPLICATION_TYPES.map((type) => {
                const active = applicationType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setApplicationType(type)}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border text-left transition-all ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg'
                        : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <p>{type}</p>
                    <p className={`text-[10px] font-normal mt-0.5 ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                      {type === 'Cadet Interview'
                        ? '4 ratings out of 5 (/20): Confidence, Basic, Awareness, Intro'
                        : '7 ratings out of 5 (/35): SOP, 10-Codes, Situation, Penal, Case Law, Amendments, Basic'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Candidate Details matching selected Scorecard */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                {isCadetFormat ? 'Cadet Details' : 'Candidate Details'}
              </h4>
              {canSkipRequired && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">
                  FTH / FTS / OVERWATCH / HR: optional bypass (only Name required)
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isCadetFormat ? 'Name :' : 'Name -'} <span className="text-rose-400">*</span>
                </label>
                <input
                  required
                  type="text"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="Full IC name"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
              </div>

              {!isCadetFormat && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Ph No - {requireDetails && <span className="text-rose-400">*</span>}
                  </label>
                  <input
                    required={requireDetails}
                    type="text"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Phone number"
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isCadetFormat ? 'CID:' : 'CID -'} {requireDetails && <span className="text-rose-400">*</span>}
                </label>
                <input
                  required={requireDetails}
                  type="text"
                  value={citizenId}
                  onChange={(e) => setCitizenId(e.target.value)}
                  placeholder="e.g. ABC12345"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className={`space-y-1 ${isCadetFormat ? 'sm:col-span-2' : ''}`}>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Discord ID: {requireDetails && <span className="text-rose-400">*</span>}
                </label>
                <input
                  required={requireDetails}
                  type="text"
                  value={discordTag}
                  onChange={(e) => setDiscordTag(e.target.value)}
                  placeholder="username / Discord ID"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
              </div>

              {!isCadetFormat && (
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    CV: {requireDetails && <span className="text-rose-400">*</span>}{' '}
                    <span className="text-slate-500 font-normal normal-case">(link or summary)</span>
                  </label>
                  <input
                    required={requireDetails}
                    type="text"
                    value={cv}
                    onChange={(e) => setCv(e.target.value)}
                    placeholder="https://docs.google.com/... or CV status/notes"
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Individual FTO Scorecard Ratings (Auto-Averaged) */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  {isCadetFormat ? 'Everything Out of 5' : 'Interview Scorecard — Out of 5'}
                </h4>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Each tagged FTO adds their own scores &amp; remarks; the final score is the automatic average.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-xs font-extrabold text-indigo-200">
                {evaluations.length > 1 ? 'Final Avg: ' : 'Total: '}
                {averageSummary.total}/{averageSummary.max}
                {averageSummary.percent !== null ? ` (${averageSummary.percent}%)` : ''}
              </span>
            </div>

            {/* Evaluator Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {evaluations.map((ev) => {
                const evSum = averageSummary.perEvaluatorSummaries.find((s) => s.id === ev.id);
                const isActive = ev.id === activeEval.id;
                return (
                  <div
                    key={ev.id}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                      isActive
                        ? 'bg-indigo-600/35 border-indigo-400 text-white shadow'
                        : 'bg-slate-950 border-white/10 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveEvalId(ev.id)}
                      className="flex items-center gap-1.5 font-semibold"
                    >
                      <span>{ev.officer_name}</span>
                      {evSum && evSum.ratedCount > 0 && (
                        <span className="text-[10px] text-cyan-200 font-bold">
                          {evSum.total}/{evSum.max}
                        </span>
                      )}
                    </button>
                    {evaluations.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeEvaluator(ev.id)}
                        className="text-slate-400 hover:text-rose-300"
                        title="Remove evaluator"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setShowAddEvalPicker((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-cyan-400/50 bg-cyan-500/10 hover:bg-cyan-500/20 px-2.5 py-1.5 text-xs font-bold text-cyan-200"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add FTO
              </button>
            </div>

            {showAddEvalPicker && (
              <div className="rounded-lg bg-slate-950 border border-cyan-500/30 p-2.5 space-y-2">
                <input
                  type="text"
                  value={addEvalSearch}
                  onChange={(e) => setAddEvalSearch(e.target.value)}
                  placeholder="Search roster by name or badge to add evaluator..."
                  className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                  {addEvalCandidates.map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => {
                        const explicit = rankRecords.find((r) => r.employee_id === emp.id);
                        addEvaluatorFromOfficer(emp, explicit?.fto_rank || null);
                        setAddEvalSearch('');
                        setShowAddEvalPicker(false);
                      }}
                      className="text-left px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-indigo-600/30 border border-white/10 text-xs text-slate-200 truncate"
                    >
                      {emp.name} {emp.badge_number ? `(${emp.badge_number})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Evaluator's Ratings */}
            <div className="text-[11px] text-indigo-200 font-semibold flex items-center justify-between gap-2 pt-1">
              <span>
                Scoring as: <strong className="text-white">{activeEval.officer_name}</strong>
                {activeEval.fto_rank ? ` (${activeEval.fto_rank})` : ''}
              </span>
              {(() => {
                const evSum = averageSummary.perEvaluatorSummaries.find((s) => s.id === activeEval.id);
                return evSum && evSum.ratedCount > 0 ? (
                  <span className="text-cyan-200 font-bold">
                    Individual: {evSum.total}/{evSum.max} ({evSum.percent}%)
                  </span>
                ) : null;
              })()}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {activeCriteria.map((criterion) => {
                const value = activeEval.ratings?.[criterion.key];
                const avgVal = averageSummary.averagedRatings[criterion.key];
                return (
                  <div
                    key={criterion.key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-950/90 border border-white/10 px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-200">
                        {criterion.label} : {requireScorecard && <span className="text-rose-400">*</span>}
                      </span>
                      {evaluations.length > 1 && typeof avgVal === 'number' && (
                        <span className="text-[10px] font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded px-1.5 py-0.5">
                          Avg {avgVal}/5
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[1, 2, 3, 4, 5].map((n) => {
                        const active = value === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setCriterionScore(criterion.key, active ? null : n)}
                            className={`w-8 h-8 rounded-lg text-xs font-extrabold border transition-all ${
                              active
                                ? n >= 4
                                  ? 'bg-emerald-600 text-white border-emerald-400'
                                  : n === 3
                                    ? 'bg-amber-600 text-white border-amber-400'
                                    : 'bg-rose-600 text-white border-rose-400'
                                : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                      <input
                        type="number"
                        min={0}
                        max={5}
                        step={0.5}
                        value={value === null || value === undefined ? '' : value}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setCriterionScore(criterion.key, null);
                            return;
                          }
                          const parsed = Number(raw);
                          if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 5) {
                            setCriterionScore(criterion.key, parsed);
                          }
                        }}
                        placeholder="/5"
                        className="w-14 h-8 rounded-lg border border-white/15 bg-slate-900 px-2 text-center text-xs text-white focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Individual Remark for Active FTO */}
            <div className="space-y-1 pt-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {activeEval.officer_name}&apos;s Individual Remark
              </label>
              <textarea
                rows={2}
                value={activeEval.remarks || ''}
                onChange={(e) => setActiveEvalRemarks(e.target.value)}
                placeholder="Write this FTO's own feedback on the candidate..."
                className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            {/* Live Average Result Summary */}
            {averageSummary.evaluatorCount > 0 && (
              <div className="rounded-xl bg-slate-950 border border-indigo-400/30 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-white">
                      Average Score: {averageSummary.total}/{averageSummary.max} ({averageSummary.percent}%)
                    </span>
                    {averageSummary.verdict && (
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${averageSummary.verdict.badgeClass}`}
                      >
                        {averageSummary.verdict.label}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      ({averageSummary.evaluatorCount} {averageSummary.evaluatorCount === 1 ? 'FTO scored' : 'FTOs scored'})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyAverageRemark}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-400/40"
                  >
                    <Sparkles className="w-3 h-3" />
                    Use Average Summary
                  </button>
                </div>
                {evaluations.length > 1 && (
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
                    {averageSummary.perEvaluatorSummaries.map((s) => (
                      <span
                        key={s.id}
                        className="rounded bg-slate-900 border border-white/10 px-2 py-0.5"
                      >
                        {s.officer_name}:{' '}
                        <strong className="text-cyan-200">
                          {s.ratedCount > 0 ? `${s.total}/${s.max} (${s.percent}%)` : 'Unscored'}
                        </strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Review & POV */}
          <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4 space-y-3">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              {isCadetFormat ? 'Remarks & FTO Involved' : 'Officer Review & POV'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isCadetFormat ? 'Remarks:' : 'Review All Over :'}{' '}
                  {requireScorecard && <span className="text-rose-400">*</span>}
                </label>
                <textarea
                  required={requireScorecard}
                  rows={3}
                  value={reviewAllOver}
                  onChange={(e) => setReviewAllOver(e.target.value)}
                  placeholder={
                    isCadetFormat
                      ? 'Confidence, communication, overall cadet interview remarks...'
                      : 'Overall performance, strengths, weaknesses, and final feedback...'
                  }
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isCadetFormat ? 'FTO Involved :-' : 'Officer Present :'}{' '}
                  {requireDetails && <span className="text-rose-400">*</span>}{' '}
                  <span className="text-indigo-300 font-normal normal-case">(type @ to tag from roster)</span>
                </label>
                <OfficerMentionInput
                  value={officerPresent}
                  onChange={setOfficerPresent}
                  onSelectOfficer={(emp, ftoRank) => addEvaluatorFromOfficer(emp, ftoRank)}
                  allEmployees={allEmployees}
                  rankRecords={rankRecords}
                  placeholder="e.g. Alex Hawk (LT-705), @name or @badge"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isCadetFormat ? 'POV' : 'POV:'}{' '}
                  {requireScorecard && <span className="text-rose-400">*</span>}{' '}
                  <span className="text-slate-500 font-normal normal-case">(https:// link)</span>
                </label>
                <input
                  required={requireScorecard}
                  type="url"
                  value={pov}
                  onChange={(e) => setPov(e.target.value)}
                  placeholder="https://youtu.be/... or medal link"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isCadetFormat ? 'Time Stamp' : 'Timestamp:'}{' '}
                  {requireScorecard && <span className="text-rose-400">*</span>}
                </label>
                <input
                  required={requireScorecard}
                  type="text"
                  value={timestamp}
                  onChange={(e) => setTimestamp(e.target.value)}
                  placeholder="e.g. 14:20 - 38:10 or Jan 1, 8:30 PM"
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>
          </div>

          {/* Scheduling & Decision */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                When (Date & Time) {requireDetails && <span className="text-rose-400">*</span>}
              </label>
              <input
                required={requireDetails}
                type="datetime-local"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Where (Location) {requireDetails && <span className="text-rose-400">*</span>}
              </label>
              <select
                value={locationChoice}
                onChange={(e) => setLocationChoice(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              >
                {INTERVIEW_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            {locationChoice === 'Other' && (
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Custom Location {requireDetails && <span className="text-rose-400">*</span>}
                </label>
                <input
                  required
                  type="text"
                  value={customLocation}
                  onChange={(e) => setCustomLocation(e.target.value)}
                  placeholder="Enter exact room, station, or channel"
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Outcome
              </label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as InterviewOutcome)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              >
                {allowedOutcomes.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Re-apply Eligible Date (if Failed / Deferred)
              </label>
              <input
                type="date"
                value={reapplyDate}
                onChange={(e) => setReapplyDate(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyDraftScorecard}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 mr-auto"
            >
              {copiedForm ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              {copiedForm ? 'Copied Scorecard' : 'Copy Scorecard'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 border border-indigo-400/40"
            >
              {saving ? 'Saving...' : editing ? 'Save Scorecard' : 'Log Scorecard'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface AddMyScoreDialogProps {
  interview: FTOInterviewRecord;
  currentUserId: string | null;
  currentUserName: string;
  currentFTORank: FTORank;
  onClose: () => void;
  onSubmitted: (updated: FTOInterviewRecord) => void;
}

function AddMyScoreDialog({
  interview,
  currentUserId,
  currentUserName,
  currentFTORank,
  onClose,
  onSubmitted,
}: AddMyScoreDialogProps) {
  const criteria = useMemo(
    () => getCriteriaForType(interview.application_type),
    [interview.application_type],
  );
  const baseEvals = useMemo<FTOEvaluationEntry[]>(() => {
    const sc = interview.scorecard || {};
    if (Array.isArray(sc.evaluations) && sc.evaluations.length > 0) {
      return sc.evaluations;
    }
    return [
      {
        id: interview.interviewer_id || 'eval-1',
        officer_id: interview.interviewer_id,
        officer_name: interview.interviewer_name,
        fto_rank: interview.interviewer_fto_rank,
        ratings: {
          sop: sc.sop ?? null,
          ten_codes: sc.ten_codes ?? null,
          situation_handling: sc.situation_handling ?? null,
          penal_codes: sc.penal_codes ?? null,
          case_laws: sc.case_laws ?? null,
          amendments: sc.amendments ?? null,
          basic_knowledge: sc.basic_knowledge ?? null,
          confidence: sc.confidence ?? null,
          situation_awareness: sc.situation_awareness ?? null,
          introduction: sc.introduction ?? null,
        },
        remarks: interview.notes || '',
        submitted_at: interview.updated_at,
      },
    ];
  }, [interview]);

  const existingMine = useMemo(
    () =>
      baseEvals.find(
        (ev) =>
          (currentUserId && ev.officer_id === currentUserId) ||
          ev.officer_name.toLowerCase() === currentUserName.toLowerCase(),
      ) || null,
    [baseEvals, currentUserId, currentUserName],
  );

  const [ratings, setRatings] = useState<Partial<Record<ScorecardCriterionKey, number | null>>>(() => ({
    ...(existingMine?.ratings || {}),
  }));
  const [remarks, setRemarks] = useState(existingMine?.remarks || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const previewEvals = useMemo<FTOEvaluationEntry[]>(() => {
    const mineEntry: FTOEvaluationEntry = {
      id: currentUserId || existingMine?.id || `eval-${currentUserName}`,
      officer_id: currentUserId,
      officer_name: currentUserName,
      fto_rank: currentFTORank,
      ratings,
      remarks: remarks.trim() || null,
      submitted_at: new Date().toISOString(),
    };
    const others = baseEvals.filter(
      (ev) =>
        !(
          (currentUserId && ev.officer_id === currentUserId) ||
          ev.officer_name.toLowerCase() === currentUserName.toLowerCase()
        ),
    );
    return [...others, mineEntry];
  }, [baseEvals, currentUserId, currentUserName, currentFTORank, existingMine?.id, ratings, remarks]);

  const previewAvg = useMemo(
    () => computeAverageFromEvaluations(previewEvals, interview.application_type),
    [previewEvals, interview.application_type],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isRegisteringFTO(interview, currentUserId, currentUserName)) {
      setError('You registered this candidate — other FTOs add their own scores via Add Score.');
      return;
    }

    const missing = criteria
      .filter((c) => typeof ratings[c.key] !== 'number' || !Number.isFinite(ratings[c.key]))
      .map((c) => `${c.label} (/5)`);
    if (!remarks.trim()) missing.push('Your Remark');

    if (missing.length > 0) {
      setError(`Please complete all required (*) fields: ${missing.join(', ')}.`);
      return;
    }

    const cleanRatings: Partial<Record<ScorecardCriterionKey, number | null>> = {};
    for (const c of criteria) {
      cleanRatings[c.key] = ratings[c.key] ?? null;
    }

    setSaving(true);
    try {
      // Primary path: atomic server-side RPC (row-locked, zero race conditions, works across FTO+)
      const { data: rpcData, error: rpcError } = await supabase.rpc('submit_fto_evaluation', {
        p_interview_id: interview.id,
        p_ratings: cleanRatings,
        p_remarks: remarks.trim(),
      });

      if (!rpcError && rpcData) {
        logAuditAction(
          'FTO_SCORE_SUBMITTED',
          interview.candidate_name,
          `Submitted individual score (${previewAvg.total}/${previewAvg.max} avg)`,
          currentUserName,
        );
        onSubmitted(rpcData as FTOInterviewRecord);
        onClose();
        return;
      }

      // Fallback if submit_fto_evaluation RPC hasn't been installed yet
      if (rpcError && rpcError.code === 'PGRST202') {
        const nextAvg = computeAverageFromEvaluations(previewEvals, interview.application_type);
        const existingSc = interview.scorecard || {};
        const nextScorecard: InterviewScorecard = {
          ...existingSc,
          ...nextAvg.averagedRatings,
          evaluations: previewEvals,
        };
        const coBase = (interview.co_interviewers || interview.interviewer_name || '').trim();
        const nextCo = coBase.toLowerCase().includes(currentUserName.toLowerCase())
          ? coBase
          : coBase
            ? `${coBase}, ${currentUserName}`
            : currentUserName;
        const autoNotes = buildAutoFinalRemark(previewEvals, interview.application_type);

        const { data: updData, error: updError } = await supabase
          .from('fto_interviews')
          .update({
            scorecard: nextScorecard,
            score: nextAvg.percent,
            co_interviewers: nextCo,
            notes: autoNotes || interview.notes,
          })
          .eq('id', interview.id)
          .select()
          .single();

        if (updError) {
          setError(
            `${updError.message} Run supabase/fto_panel_scoring.sql in Supabase SQL Editor for multi-FTO scoring & live realtime updates.`,
          );
          return;
        }
        if (updData) {
          logAuditAction(
            'FTO_SCORE_SUBMITTED',
            interview.candidate_name,
            `Submitted individual score (${nextAvg.total}/${nextAvg.max} avg)`,
            currentUserName,
          );
          onSubmitted(updData as FTOInterviewRecord);
          onClose();
        }
        return;
      }

      setError(rpcError?.message || 'Unable to submit score.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">
            {existingMine ? 'Update My Score' : 'Add My Score'} — {interview.candidate_name}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-400">
            {interview.application_type} · Submitting as <strong className="text-white">{currentUserName}</strong> ({currentFTORank}). The final average score updates automatically for everyone.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-2.5">
            {criteria.map((c) => {
              const value = ratings[c.key];
              return (
                <div
                  key={c.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-white/10 px-3 py-2"
                >
                  <span className="text-xs font-bold text-slate-200">
                    {c.label} : <span className="text-rose-400">*</span>
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[1, 2, 3, 4, 5].map((n) => {
                      const active = value === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRatings((prev) => ({ ...prev, [c.key]: active ? null : n }))}
                          className={`w-8 h-8 rounded-lg text-xs font-extrabold border transition-all ${
                            active
                              ? n >= 4
                                ? 'bg-emerald-600 text-white border-emerald-400'
                                : n === 3
                                  ? 'bg-amber-600 text-white border-amber-400'
                                  : 'bg-rose-600 text-white border-rose-400'
                              : 'bg-slate-950 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {n}
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={0}
                      max={5}
                      step={0.5}
                      value={value === null || value === undefined ? '' : value}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setRatings((prev) => ({ ...prev, [c.key]: null }));
                          return;
                        }
                        const parsed = Number(raw);
                        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 5) {
                          setRatings((prev) => ({ ...prev, [c.key]: parsed }));
                        }
                      }}
                      placeholder="/5"
                      className="w-14 h-8 rounded-lg border border-white/15 bg-slate-950 px-2 text-center text-xs text-white focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Your Individual Remark <span className="text-rose-400">*</span>
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Write your own evaluation & recommendation for this candidate..."
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
            />
          </div>

          {/* Live Preview of New Final Average */}
          <div className="rounded-xl bg-indigo-950/40 border border-indigo-400/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="font-extrabold text-white">
                Updated Final Average: {previewAvg.total}/{previewAvg.max}
                {previewAvg.percent !== null ? ` (${previewAvg.percent}%)` : ''}
              </p>
              <p className="text-[11px] text-slate-300">
                Across {previewAvg.evaluatorCount} {previewAvg.evaluatorCount === 1 ? 'FTO' : 'FTOs'} (auto-updates live)
              </p>
            </div>
            {previewAvg.verdict && (
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${previewAvg.verdict.badgeClass}`}>
                {previewAvg.verdict.label}
              </span>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800 border border-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 border border-indigo-400/40"
            >
              {saving ? 'Submitting...' : existingMine ? 'Update My Score' : 'Submit My Score'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InterviewSheetTab({
  interviews,
  shadowNotes,
  allEmployees,
  rankRecords,
  currentUserId,
  currentUserName,
  currentFTORank,
  canLog,
  canManage,
  dbReady,
  isRealtimeLive,
  onInterviewCreated,
  onInterviewUpdated,
  onInterviewDeleted,
  onShadowNoteCreated,
  onShadowNoteDeleted,
}: InterviewSheetTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'All' | InterviewOutcome>('All');
  const [locationFilter, setLocationFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | ApplicationType>('All');
  const [monthFilter, setMonthFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [repeatOnly, setRepeatOnly] = useState(false);

  const [formState, setFormState] = useState<{ open: boolean; editing: FTOInterviewRecord | null }>({
    open: false,
    editing: null,
  });
  const [historyTarget, setHistoryTarget] = useState<FTOInterviewRecord | null>(null);
  const [scoreTarget, setScoreTarget] = useState<FTOInterviewRecord | null>(null);
  const [copiedAttemptId, setCopiedAttemptId] = useState<string | null>(null);

  const liveHistoryTarget = useMemo(
    () =>
      historyTarget
        ? interviews.find((r) => r.id === historyTarget.id) || historyTarget
        : null,
    [historyTarget, interviews],
  );
  const liveScoreTarget = useMemo(
    () =>
      scoreTarget
        ? interviews.find((r) => r.id === scoreTarget.id) || scoreTarget
        : null,
    [scoreTarget, interviews],
  );

  const hasCurrentUserScored = (row: FTOInterviewRecord) => {
    const evals = row.scorecard?.evaluations;
    if (Array.isArray(evals)) {
      return evals.some(
        (ev) =>
          ((currentUserId && ev.officer_id === currentUserId) ||
            ev.officer_name.toLowerCase() === currentUserName.toLowerCase()) &&
          Object.values(ev.ratings || {}).some((v) => typeof v === 'number'),
      );
    }
    return Boolean(
      currentUserId &&
        row.interviewer_id === currentUserId &&
        row.score !== null &&
        row.score !== undefined,
    );
  };
  const [deleteTarget, setDeleteTarget] = useState<FTOInterviewRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const attemptMap = useMemo(() => computeAttemptMap(interviews), [interviews]);

  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    interviews.forEach((row) => set.add(row.location));
    return Array.from(set).sort();
  }, [interviews]);

  const uniqueMonths = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of interviews) {
      const key = toLocalMonthKey(row.interview_date);
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, count]) => ({ key, label: formatMonthLabel(key), count }));
  }, [interviews]);

  const stats = useMemo(() => {
    const uniqueGroups = new Set<string>();
    const repeatGroups = new Set<string>();
    let passed = 0;
    let decided = 0;
    let pending = 0;

    for (const row of interviews) {
      const meta = attemptMap.get(row.id);
      if (meta) {
        uniqueGroups.add(meta.groupKey);
        if (meta.totalAttempts > 1) repeatGroups.add(meta.groupKey);
      }
      if (row.outcome === 'Passed') {
        passed++;
        decided++;
      } else if (row.outcome === 'Failed' || row.outcome === 'Blacklisted') {
        decided++;
      } else if (row.outcome === 'Pending' || row.outcome === 'Scheduled') {
        pending++;
      }
    }

    return {
      total: interviews.length,
      uniqueCandidates: uniqueGroups.size,
      repeatApplicants: repeatGroups.size,
      passRate: decided > 0 ? Math.round((passed / decided) * 100) : 0,
      pending,
    };
  }, [interviews, attemptMap]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return interviews
      .filter((row) => {
        if (outcomeFilter !== 'All' && row.outcome !== outcomeFilter) return false;
        if (locationFilter !== 'All' && row.location !== locationFilter) return false;
        if (typeFilter !== 'All' && row.application_type !== typeFilter) return false;
        if (monthFilter !== 'All' && toLocalMonthKey(row.interview_date) !== monthFilter) return false;
        if (dateFilter && toLocalDateKey(row.interview_date) !== dateFilter) return false;
        if (repeatOnly && (attemptMap.get(row.id)?.totalAttempts || 1) < 2) return false;
        if (!q) return true;
        return (
          row.candidate_name.toLowerCase().includes(q) ||
          (row.citizen_id || '').toLowerCase().includes(q) ||
          (row.discord_tag || '').toLowerCase().includes(q) ||
          row.location.toLowerCase().includes(q) ||
          row.interviewer_name.toLowerCase().includes(q) ||
          (row.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.interview_date).getTime() - new Date(a.interview_date).getTime());
  }, [interviews, outcomeFilter, locationFilter, typeFilter, monthFilter, dateFilter, repeatOnly, searchQuery, attemptMap]);

  const historyList = useMemo(() => {
    if (!historyTarget) return [];
    const targetGroup = attemptMap.get(historyTarget.id)?.groupKey;
    if (targetGroup) {
      return interviews
        .filter((row) => attemptMap.get(row.id)?.groupKey === targetGroup)
        .sort((a, b) => new Date(a.interview_date).getTime() - new Date(b.interview_date).getTime());
    }
    return getCandidateHistory(historyTarget, interviews);
  }, [historyTarget, interviews, attemptMap]);

  const canEditRow = (row: FTOInterviewRecord) => {
    if (canManage) return true;
    if (!canLog || row.outcome === 'Blacklisted') return false;
    return (
      row.outcome === 'Pending' ||
      row.outcome === 'Scheduled' ||
      Boolean(currentUserId && row.interviewer_id === currentUserId)
    );
  };

  const handleExportCsv = () => {
    const csv = buildInterviewsCsv(filtered, attemptMap);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sasp-fto-interviews-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('fto_interviews').delete().eq('id', deleteTarget.id);
      if (error) {
        setDeleteError(error.message);
        return;
      }
      logAuditAction(
        'FTO_INTERVIEW_DELETED',
        deleteTarget.candidate_name,
        `Deleted interview at ${deleteTarget.location}`,
        currentUserName,
      );
      onInterviewDeleted(deleteTarget.id);
      if (historyTarget?.id === deleteTarget.id) setHistoryTarget(null);
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Applications', value: stats.total, color: 'text-white' },
          { label: 'Unique Candidates', value: stats.uniqueCandidates, color: 'text-cyan-300' },
          { label: 'Repeat Applicants', value: stats.repeatApplicants, color: 'text-amber-300' },
          { label: 'Pass Rate', value: `${stats.passRate}%`, color: 'text-emerald-300' },
          { label: 'Pending / Scheduled', value: stats.pending, color: 'text-sky-300' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{card.label}</p>
            <p className={`text-2xl font-extrabold mt-1 ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search candidate name, Citizen ID, Discord, location, or interviewer..."
              className="w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setRepeatOnly((prev) => !prev)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                repeatOnly
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                  : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800'
              }`}
            >
              Repeat Only
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-200 border border-white/10"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            {isRealtimeLive && (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                title="Live updates enabled — scores sync automatically across all open tabs"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            )}
            {canLog && (
              <button
                type="button"
                disabled={!dbReady}
                onClick={() => setFormState({ open: true, editing: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white border border-indigo-400/40 shadow-lg"
                title={!dbReady ? 'Run supabase/fto_workplace.sql first' : 'Log a new interview'}
              >
                <Plus className="w-4 h-4" />
                Log Interview
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value as 'All' | InterviewOutcome)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          >
            <option value="All">All Outcomes</option>
            {INTERVIEW_OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          >
            <option value="All">All Locations</option>
            {uniqueLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | ApplicationType)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          >
            <option value="All">All Application Types</option>
            {APPLICATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              if (e.target.value !== 'All') setDateFilter('');
            }}
            aria-label="Filter by month"
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          >
            <option value="All">All Months</option>
            {uniqueMonths.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label} ({m.count})
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              if (e.target.value) setMonthFilter('All');
            }}
            aria-label="Filter by exact date"
            title="Filter by exact interview date"
            style={{ colorScheme: 'dark' }}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-400"
          />
        </div>

        {(monthFilter !== 'All' || dateFilter !== '') && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pt-0.5">
            <span>
              Showing <strong className="text-white">{filtered.length}</strong> of {interviews.length} interviews
              {monthFilter !== 'All' ? ` in ${formatMonthLabel(monthFilter)}` : ''}
              {dateFilter ? ` on ${dateFilter}` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setMonthFilter('All');
                setDateFilter('');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-white/10 text-[11px] font-semibold"
            >
              <X className="w-3 h-3" />
              Clear Date Filter
            </button>
          </div>
        )}
      </div>

      {/* Sheet Table */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-500 mx-auto" />
            <p className="text-lg font-semibold text-white">No interview entries yet</p>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {dbReady
                ? 'Log interviews here to track every candidate attempt — how many times they applied, when, where, and what happened.'
                : 'Once supabase/fto_workplace.sql is run in Supabase Dashboard, FTOs can log and track candidate interviews here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900/90 border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-bold">Candidate</th>
                  <th className="px-4 py-3 font-bold">Attempt</th>
                  <th className="px-4 py-3 font-bold">When</th>
                  <th className="px-4 py-3 font-bold">Where</th>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 font-bold">Interviewer</th>
                  <th className="px-4 py-3 font-bold">Outcome</th>
                  <th className="px-4 py-3 font-bold">Score</th>
                  <th className="px-4 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((row) => {
                  const meta = attemptMap.get(row.id) || { attemptNumber: 1, totalAttempts: 1, groupKey: '' };
                  const isRepeat = meta.totalAttempts > 1;
                  return (
                    <tr key={row.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(row)}
                          className="text-left group"
                        >
                          <p className="font-bold text-white group-hover:text-indigo-300 transition-colors">
                            {row.candidate_name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {[row.citizen_id, row.discord_tag].filter(Boolean).join(' · ') || 'No ID logged'}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                            isRepeat
                              ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                              : 'bg-slate-800 text-slate-300 border-white/10'
                          }`}
                        >
                          #{meta.attemptNumber} of {meta.totalAttempts}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          {new Date(row.interview_date).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-200">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-indigo-400" />
                          {row.location}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-300">
                        {row.application_type}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-200">
                        <p className="font-medium">{row.interviewer_name}</p>
                        {row.interviewer_fto_rank && (
                          <p className="text-[10px] text-slate-400">{row.interviewer_fto_rank}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${INTERVIEW_OUTCOME_STYLES[row.outcome]}`}
                        >
                          {row.outcome}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-bold text-slate-200">
                        {(() => {
                          const sc = computeScorecardSummary(row.scorecard, row.application_type);
                          if (sc.ratedCount > 0) {
                            return (
                              <span>
                                {sc.total}/{sc.max}{' '}
                                <span className="text-[10px] text-slate-400">({sc.percent}%)</span>
                              </span>
                            );
                          }
                          return row.score !== null && row.score !== undefined ? `${row.score}/100` : '—';
                        })()}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {canLog &&
                            dbReady &&
                            (row.outcome !== 'Blacklisted' || canManage) &&
                            !isRegisteringFTO(row, currentUserId, currentUserName) && (
                              <button
                                type="button"
                                onClick={() => setScoreTarget(row)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/45 text-indigo-200 border border-indigo-400/35 text-[11px] font-bold whitespace-nowrap"
                                title="Add or update your own individual FTO score & remark"
                              >
                                <UserPlus className="w-3 h-3" />
                                {hasCurrentUserScored(row) ? 'My Score' : 'Add Score'}
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => setHistoryTarget(row)}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
                            title="View Full Application History & Shadow Notes"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          {canEditRow(row) && (
                            <button
                              type="button"
                              onClick={() => setFormState({ open: true, editing: row })}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
                              title="Edit Interview"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(row);
                              }}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-600/80 text-slate-300 hover:text-white border border-white/10"
                              title="Delete Interview"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Log / Edit Interview Dialog */}
      {formState.open && (
        <InterviewFormDialog
          key={formState.editing ? `edit-${formState.editing.id}` : 'create-interview'}
          editing={formState.editing}
          allInterviews={interviews}
          allEmployees={allEmployees}
          rankRecords={rankRecords}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentFTORank={currentFTORank}
          canManage={canManage}
          onClose={() => setFormState({ open: false, editing: null })}
          onSaved={(saved, mode) => {
            if (mode === 'edit') {
              onInterviewUpdated(saved);
              if (historyTarget?.id === saved.id) setHistoryTarget(saved);
            } else {
              onInterviewCreated(saved);
            }
          }}
        />
      )}

      {/* Quick Add / Update My Score Dialog */}
      {liveScoreTarget && (
        <AddMyScoreDialog
          key={`score-${liveScoreTarget.id}-${currentUserId || currentUserName}`}
          interview={liveScoreTarget}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentFTORank={currentFTORank}
          onClose={() => setScoreTarget(null)}
          onSubmitted={(updated) => {
            onInterviewUpdated(updated);
            if (historyTarget?.id === updated.id) setHistoryTarget(updated);
          }}
        />
      )}

      {/* Candidate History Timeline Dialog */}
      <Dialog open={!!liveHistoryTarget} onOpenChange={(next) => !next && setHistoryTarget(null)}>
        <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-2xl max-h-[88vh] overflow-y-auto shadow-2xl">
          {liveHistoryTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold text-white flex items-center gap-2.5 flex-wrap">
                  <span>{liveHistoryTarget.candidate_name}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${
                      historyList.length > 1
                        ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                        : 'bg-slate-800 text-slate-300 border-white/10'
                    }`}
                  >
                    Applied {historyList.length} {historyList.length === 1 ? 'time' : 'times'}
                  </span>
                </DialogTitle>
                <DialogDescription className="text-slate-400 text-xs">
                  {[
                    liveHistoryTarget.citizen_id && `Citizen ID: ${liveHistoryTarget.citizen_id}`,
                    liveHistoryTarget.discord_tag && `Discord: ${liveHistoryTarget.discord_tag}`,
                    liveHistoryTarget.phone_number && `Phone: ${liveHistoryTarget.phone_number}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'No additional identifiers recorded.'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 mt-2">
                {historyList.map((attempt, idx) => {
                  const sc = attempt.scorecard || {};
                  const isCadet = attempt.application_type === 'Cadet Interview';
                  const criteria = getCriteriaForType(attempt.application_type);
                  const scSummary = computeScorecardSummary(sc, attempt.application_type);
                  const cvUrl = sanitizeHttpUrl(sc.cv);
                  const povUrl = sanitizeHttpUrl(sc.pov);
                  return (
                    <div
                      key={attempt.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        attempt.id === liveHistoryTarget.id
                          ? 'bg-indigo-950/30 border-indigo-400/40'
                          : 'bg-slate-900/70 border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-white">Attempt #{idx + 1}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-200">
                            {attempt.application_type}
                          </span>
                          <span className="text-xs text-slate-300">
                            {new Date(attempt.interview_date).toLocaleString()}
                          </span>
                          <span className="text-xs text-indigo-300 font-semibold">@ {attempt.location}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {scSummary.ratedCount > 0 ? (
                            <span className="text-xs font-bold text-cyan-200">
                              {scSummary.total}/{scSummary.max} ({scSummary.percent}%)
                            </span>
                          ) : (
                            attempt.score !== null &&
                            attempt.score !== undefined && (
                              <span className="text-xs font-bold text-slate-200">{attempt.score}/100</span>
                            )
                          )}
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-bold ${INTERVIEW_OUTCOME_STYLES[attempt.outcome]}`}
                          >
                            {attempt.outcome}
                          </span>
                          {canLog && dbReady && (attempt.outcome !== 'Blacklisted' || canManage) && (
                            isRegisteringFTO(attempt, currentUserId, currentUserName) ? (
                              <span
                                className="inline-flex items-center px-2 py-0.5 rounded border border-white/10 bg-slate-800/80 text-[10px] font-semibold text-slate-400"
                                title="You registered this candidate — only other FTOs can use Add Score"
                              >
                                Registered by you
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setScoreTarget(attempt)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-indigo-400/40 bg-indigo-500/20 hover:bg-indigo-500/35 text-[11px] font-bold text-indigo-200"
                              >
                                <UserPlus className="w-3 h-3" />
                                {hasCurrentUserScored(attempt) ? 'Update My Score' : 'Add My Score'}
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const formatted = formatScorecardText({
                                applicationType: attempt.application_type,
                                name: attempt.candidate_name,
                                phone: attempt.phone_number || '',
                                cid: attempt.citizen_id || '',
                                discord: attempt.discord_tag || '',
                                cv: sc.cv || '',
                                scorecard: sc,
                                officerPresent: attempt.co_interviewers || attempt.interviewer_name,
                                reviewAllOver: attempt.notes || '',
                                pov: sc.pov || '',
                                timestamp: sc.timestamp || '',
                              });
                              try {
                                await navigator.clipboard.writeText(formatted);
                                setCopiedAttemptId(attempt.id);
                                window.setTimeout(() => {
                                  setCopiedAttemptId((prev) => (prev === attempt.id ? null : prev));
                                }, 1800);
                              } catch {
                                // Ignore clipboard errors
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-cyan-500/30 bg-cyan-500/15 hover:bg-cyan-500/25 text-[11px] font-semibold text-cyan-200"
                          >
                            {copiedAttemptId === attempt.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-300" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy Card
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Candidate Snapshot */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-300">
                        {!isCadet && (
                          <div>
                            <span className="text-slate-500">Ph No:</span> {attempt.phone_number || '—'}
                          </div>
                        )}
                        <div>
                          <span className="text-slate-500">CID:</span> {attempt.citizen_id || '—'}
                        </div>
                        <div>
                          <span className="text-slate-500">Discord:</span> {attempt.discord_tag || '—'}
                        </div>
                        {!isCadet && (
                          <div className="col-span-2 sm:col-span-3">
                            <span className="text-slate-500">CV:</span>{' '}
                            {cvUrl ? (
                              <a
                                href={cvUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                              >
                                {cvUrl}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span>{sc.cv || '—'}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Out of 5 Breakdown (Averaged) */}
                      {scSummary.ratedCount > 0 && (
                        <div className="space-y-2">
                          {(() => {
                            const v = getVerdictFromPercent(scSummary.percent);
                            return v ? (
                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span className={`px-2 py-0.5 rounded-full border font-bold ${v.badgeClass}`}>
                                  Final Verdict: {v.label} ({scSummary.percent}%)
                                </span>
                                {Array.isArray(sc.evaluations) && sc.evaluations.length > 1 && (
                                  <span className="text-slate-400">
                                    Averaged from {sc.evaluations.length} FTOs
                                  </span>
                                )}
                              </div>
                            ) : null;
                          })()}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {criteria.map((c) => {
                              const v = sc[c.key];
                              return (
                                <div
                                  key={c.key}
                                  className="rounded-lg bg-slate-950/90 border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="text-slate-400 truncate">{c.label}</span>
                                  <span
                                    className={`font-extrabold shrink-0 ${
                                      typeof v === 'number'
                                        ? v >= 4
                                          ? 'text-emerald-300'
                                          : v >= 3
                                            ? 'text-amber-300'
                                            : 'text-rose-300'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {typeof v === 'number' ? `${v}/5` : '—'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Individual FTO Evaluations */}
                      {Array.isArray(sc.evaluations) && sc.evaluations.length > 1 && (
                        <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3 space-y-2">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">
                            Individual FTO Evaluations ({sc.evaluations.length})
                          </p>
                          <div className="space-y-1.5">
                            {sc.evaluations.map((ev) => {
                              const evSum = computeScorecardSummary(
                                ev.ratings as InterviewScorecard,
                                attempt.application_type,
                              );
                              return (
                                <div
                                  key={ev.id}
                                  className="rounded-lg bg-slate-900/90 border border-white/5 px-3 py-2 text-xs space-y-1"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-bold text-white">
                                      {ev.officer_name}
                                      {ev.fto_rank ? (
                                        <span className="text-[10px] text-slate-400 font-normal">
                                          {' '}
                                          ({ev.fto_rank})
                                        </span>
                                      ) : null}
                                    </span>
                                    <span className="font-extrabold text-cyan-200">
                                      {evSum.ratedCount > 0
                                        ? `${evSum.total}/${evSum.max} (${evSum.percent}%)`
                                        : 'Unscored'}
                                    </span>
                                  </div>
                                  {ev.remarks && (
                                    <p className="text-[11px] text-slate-300 leading-relaxed">
                                      {ev.remarks}
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="text-xs text-slate-300 space-y-1">
                        <p>
                          <strong className="text-slate-400">
                            {isCadet ? 'FTO Involved:' : 'Officer Present:'}
                          </strong>{' '}
                          {attempt.co_interviewers || attempt.interviewer_name}
                          {attempt.interviewer_fto_rank ? ` (${attempt.interviewer_fto_rank})` : ''}
                        </p>
                        {attempt.notes && (
                          <p className="leading-relaxed whitespace-pre-wrap">
                            <strong className="text-slate-400">
                              {isCadet ? 'Remarks:' : 'Review All Over:'}
                            </strong>{' '}
                            {attempt.notes}
                          </p>
                        )}
                        {(sc.pov || sc.timestamp) && (
                          <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px]">
                            <div>
                              <strong className="text-slate-400">POV:</strong>{' '}
                              {povUrl ? (
                                <a
                                  href={povUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                                >
                                  Open POV
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span>{sc.pov || '—'}</span>
                              )}
                            </div>
                            <div>
                              <strong className="text-slate-400">
                                {isCadet ? 'Time Stamp:' : 'Timestamp:'}
                              </strong>{' '}
                              {sc.timestamp || '—'}
                            </div>
                          </div>
                        )}
                        {attempt.reapply_eligible_date && (
                          <p className="text-amber-300">
                            Re-apply eligible: <strong>{attempt.reapply_eligible_date}</strong>
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <ShadowNotesPanel
                targetType="interview"
                targetId={liveHistoryTarget.id}
                targetLabel={liveHistoryTarget.candidate_name}
                notes={shadowNotes}
                currentUserId={currentUserId}
                currentUserName={currentUserName}
                currentFTORank={currentFTORank}
                canPost={canLog}
                canManageAll={canManage}
                dbReady={dbReady}
                onNoteCreated={onShadowNoteCreated}
                onNoteDeleted={onShadowNoteDeleted}
              />

              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setHistoryTarget(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-white/10"
                >
                  Close
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(next) => !next && setDeleteTarget(null)}>
        <DialogContent className="bg-slate-950/95 border border-rose-500/30 text-slate-100 max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white">Delete Interview Record</DialogTitle>
            <DialogDescription className="text-slate-400">
              Remove the interview for <strong className="text-white">{deleteTarget?.candidate_name}</strong> at{' '}
              {deleteTarget?.location}? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
              {deleteError}
            </div>
          )}
          <DialogFooter className="gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleDelete}
              className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
