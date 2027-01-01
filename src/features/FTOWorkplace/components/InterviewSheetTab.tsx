import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Edit2,
  History,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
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
  type FTOInterviewRecord,
  type FTOShadowNoteRecord,
  type InterviewOutcome,
} from '../types';
import {
  buildInterviewsCsv,
  computeAttemptMap,
  getCandidateHistory,
} from '../utils/candidates';
import { ShadowNotesPanel } from './ShadowNotesPanel';

interface InterviewSheetTabProps {
  interviews: FTOInterviewRecord[];
  shadowNotes: FTOShadowNoteRecord[];
  currentUserId: string | null;
  currentUserName: string;
  currentFTORank: FTORank;
  canLog: boolean;
  canManage: boolean;
  dbReady: boolean;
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

interface InterviewFormDialogProps {
  editing: FTOInterviewRecord | null;
  allInterviews: FTOInterviewRecord[];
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
  currentUserId,
  currentUserName,
  currentFTORank,
  canManage,
  onClose,
  onSaved,
}: InterviewFormDialogProps) {
  const existingLoc = editing?.location || INTERVIEW_LOCATIONS[0];
  const isPresetLoc = (INTERVIEW_LOCATIONS as readonly string[]).includes(existingLoc);

  const [candidateName, setCandidateName] = useState(editing?.candidate_name || '');
  const [citizenId, setCitizenId] = useState(editing?.citizen_id || '');
  const [discordTag, setDiscordTag] = useState(editing?.discord_tag || '');
  const [phoneNumber, setPhoneNumber] = useState(editing?.phone_number || '');
  const [applicationType, setApplicationType] = useState<ApplicationType>(
    editing?.application_type || 'Cadet Intake',
  );
  const [interviewDate, setInterviewDate] = useState(toLocalDateTimeInput(editing?.interview_date));
  const [locationChoice, setLocationChoice] = useState(isPresetLoc ? existingLoc : 'Other');
  const [customLocation, setCustomLocation] = useState(isPresetLoc ? '' : existingLoc);
  const [coInterviewers, setCoInterviewers] = useState(editing?.co_interviewers || '');
  const [outcome, setOutcome] = useState<InterviewOutcome>(editing?.outcome || 'Pending');
  const [score, setScore] = useState(editing?.score !== null && editing?.score !== undefined ? String(editing.score) : '');
  const [reapplyDate, setReapplyDate] = useState(editing?.reapply_eligible_date || '');
  const [strengths, setStrengths] = useState(editing?.strengths || '');
  const [weaknesses, setWeaknesses] = useState(editing?.weaknesses || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = candidateName.trim();
    const resolvedLocation =
      locationChoice === 'Other' ? customLocation.trim() : locationChoice;

    if (!cleanName) {
      setError('Candidate name is required.');
      return;
    }
    if (!resolvedLocation) {
      setError('Interview location is required.');
      return;
    }
    const parsedDate = interviewDate ? new Date(interviewDate) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date and time.');
      return;
    }
    let parsedScore: number | null = null;
    if (score.trim() !== '') {
      const n = Number(score);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        setError('Score must be between 0 and 100.');
        return;
      }
      parsedScore = Math.round(n);
    }

    const payload = {
      candidate_name: cleanName,
      citizen_id: citizenId.trim() || null,
      discord_tag: discordTag.trim() || null,
      phone_number: phoneNumber.trim() || null,
      application_type: applicationType,
      interview_date: parsedDate.toISOString(),
      location: resolvedLocation,
      co_interviewers: coInterviewers.trim() || null,
      outcome,
      score: parsedScore,
      reapply_eligible_date: reapplyDate || null,
      strengths: strengths.trim() || null,
      weaknesses: weaknesses.trim() || null,
      notes: notes.trim() || null,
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
          setError(updError.message);
          return;
        }
        if (data) {
          logAuditAction(
            'FTO_INTERVIEW_UPDATED',
            cleanName,
            `Updated interview (${outcome}) at ${resolvedLocation}`,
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
          setError(insError.message);
          return;
        }
        if (data) {
          logAuditAction(
            'FTO_INTERVIEW_CREATED',
            cleanName,
            `Logged interview #${priorAttempts.length + 1} (${outcome}) at ${resolvedLocation}`,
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

        <form onSubmit={handleSubmit} className="space-y-4 mt-1">
          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Candidate Name *
              </label>
              <input
                required
                type="text"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="Full IC name"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Citizen ID
              </label>
              <input
                type="text"
                value={citizenId}
                onChange={(e) => setCitizenId(e.target.value)}
                placeholder="e.g. ABC12345"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Discord Tag
              </label>
              <input
                type="text"
                value={discordTag}
                onChange={(e) => setDiscordTag(e.target.value)}
                placeholder="username"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Phone Number
              </label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                When (Date & Time) *
              </label>
              <input
                required
                type="datetime-local"
                value={interviewDate}
                onChange={(e) => setInterviewDate(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Where (Location) *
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
                  Custom Location *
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
                Application Type
              </label>
              <select
                value={applicationType}
                onChange={(e) => setApplicationType(e.target.value as ApplicationType)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              >
                {APPLICATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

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
                Score (0–100)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder="85+ Strong Pass, 70+ Pass"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Re-apply Eligible Date
              </label>
              <input
                type="date"
                value={reapplyDate}
                onChange={(e) => setReapplyDate(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Co-Interviewers / FTT Shadows
              </label>
              <input
                type="text"
                value={coInterviewers}
                onChange={(e) => setCoInterviewers(e.target.value)}
                placeholder="e.g. John Doe (FTS), Jane Smith (FTT shadow)"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Strengths
              </label>
              <textarea
                rows={2}
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="Calm comms, honest, strong RP..."
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Weaknesses / Red Flags
              </label>
              <textarea
                rows={2}
                value={weaknesses}
                onChange={(e) => setWeaknesses(e.target.value)}
                placeholder="Weak on Miranda, rushed force..."
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Detailed Notes / Questions Summary
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key answers given, inconsistencies with prior attempts, feedback shared..."
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Log Interview'}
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
  currentUserId,
  currentUserName,
  currentFTORank,
  canLog,
  canManage,
  dbReady,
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
  const [repeatOnly, setRepeatOnly] = useState(false);

  const [formState, setFormState] = useState<{ open: boolean; editing: FTOInterviewRecord | null }>({
    open: false,
    editing: null,
  });
  const [historyTarget, setHistoryTarget] = useState<FTOInterviewRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FTOInterviewRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const attemptMap = useMemo(() => computeAttemptMap(interviews), [interviews]);

  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    interviews.forEach((row) => set.add(row.location));
    return Array.from(set).sort();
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
  }, [interviews, outcomeFilter, locationFilter, typeFilter, repeatOnly, searchQuery, attemptMap]);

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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
        </div>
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
                        {row.score !== null && row.score !== undefined ? `${row.score}/100` : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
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

      {/* Candidate History Timeline Dialog */}
      <Dialog open={!!historyTarget} onOpenChange={(next) => !next && setHistoryTarget(null)}>
        <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-2xl max-h-[88vh] overflow-y-auto shadow-2xl">
          {historyTarget && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl font-bold text-white flex items-center gap-2.5 flex-wrap">
                  <span>{historyTarget.candidate_name}</span>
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
                    historyTarget.citizen_id && `Citizen ID: ${historyTarget.citizen_id}`,
                    historyTarget.discord_tag && `Discord: ${historyTarget.discord_tag}`,
                    historyTarget.phone_number && `Phone: ${historyTarget.phone_number}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'No additional identifiers recorded.'}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 mt-2">
                {historyList.map((attempt, idx) => (
                  <div
                    key={attempt.id}
                    className={`rounded-xl border p-4 space-y-2 ${
                      attempt.id === historyTarget.id
                        ? 'bg-indigo-950/30 border-indigo-400/40'
                        : 'bg-slate-900/70 border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-white">Attempt #{idx + 1}</span>
                        <span className="text-xs text-slate-300">
                          {new Date(attempt.interview_date).toLocaleString()}
                        </span>
                        <span className="text-xs text-indigo-300 font-semibold">@ {attempt.location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {attempt.score !== null && attempt.score !== undefined && (
                          <span className="text-xs font-bold text-slate-200">{attempt.score}/100</span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-bold ${INTERVIEW_OUTCOME_STYLES[attempt.outcome]}`}
                        >
                          {attempt.outcome}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400">
                      Type: <span className="text-slate-200">{attempt.application_type}</span> · Interviewer:{' '}
                      <span className="text-slate-200">{attempt.interviewer_name}</span>
                      {attempt.interviewer_fto_rank ? ` (${attempt.interviewer_fto_rank})` : ''}
                      {attempt.co_interviewers ? ` · Co/Shadow: ${attempt.co_interviewers}` : ''}
                    </p>

                    {attempt.reapply_eligible_date && (
                      <p className="text-xs text-amber-300">
                        Re-apply eligible: <strong>{attempt.reapply_eligible_date}</strong>
                      </p>
                    )}

                    {(attempt.strengths || attempt.weaknesses) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {attempt.strengths && (
                          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2">
                            <span className="font-bold text-emerald-300">Strengths:</span>{' '}
                            <span className="text-slate-200">{attempt.strengths}</span>
                          </div>
                        )}
                        {attempt.weaknesses && (
                          <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 p-2">
                            <span className="font-bold text-rose-300">Weaknesses:</span>{' '}
                            <span className="text-slate-200">{attempt.weaknesses}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {attempt.notes && (
                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {attempt.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <ShadowNotesPanel
                targetType="interview"
                targetId={historyTarget.id}
                targetLabel={historyTarget.candidate_name}
                notes={shadowNotes}
                currentUserId={currentUserId}
                currentUserName={currentUserName}
                currentFTORank={currentFTORank}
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
