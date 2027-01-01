import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Edit2,
  Plus,
  Search,
  Square,
  Star,
  Trash2,
  UserPlus,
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
  ALL_CHECKLIST_ITEM_IDS,
  INTERVIEW_LOCATIONS,
  TRAINEE_STATUS_STYLES,
  TRAINING_PHASES,
} from '../data/ftoContent';
import {
  JOIN_TYPES,
  TRAINEE_STATUSES,
  type FTOGuideRecord,
  type FTOShadowNoteRecord,
  type FTOTraineeRecord,
  type RosterEmployeeRow,
  type TraineeJoinType,
  type TraineeStatus,
  type TrainingSessionEntry,
} from '../types';
import { ShadowNotesPanel } from './ShadowNotesPanel';

interface TrainingHubTabProps {
  trainees: FTOTraineeRecord[];
  customGuides: FTOGuideRecord[];
  shadowNotes: FTOShadowNoteRecord[];
  allEmployees: RosterEmployeeRow[];
  currentUserId: string | null;
  currentUserName: string;
  currentFTORank: FTORank;
  canLog: boolean;
  canEditGuides: boolean;
  canEnroll: boolean;
  canManage: boolean;
  dbReady: boolean;
  onTraineeCreated: (row: FTOTraineeRecord) => void;
  onTraineeUpdated: (row: FTOTraineeRecord) => void;
  onTraineeDeleted: (id: string) => void;
  onGuideCreated: (row: FTOGuideRecord) => void;
  onGuideDeleted: (id: string) => void;
  onShadowNoteCreated: (note: FTOShadowNoteRecord) => void;
  onShadowNoteDeleted: (id: string) => void;
}

const SESSION_RESULTS: TrainingSessionEntry['result'][] = [
  'Needs More Work',
  'Satisfactory',
  'Ready for Next Phase',
  'Final Eval Pass',
  'Final Eval Fail',
];

function calcProgress(trainee: FTOTraineeRecord): { done: number; total: number; pct: number } {
  const total = ALL_CHECKLIST_ITEM_IDS.length;
  const done = ALL_CHECKLIST_ITEM_IDS.filter((id) => trainee.checklist_progress?.[id]?.checked).length;
  return { done, total, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
}

interface AddTraineeDialogProps {
  allEmployees: RosterEmployeeRow[];
  currentUserId: string | null;
  currentUserName: string;
  onClose: () => void;
  onCreated: (row: FTOTraineeRecord) => void;
}

function AddTraineeDialog({
  allEmployees,
  currentUserId,
  currentUserName,
  onClose,
  onCreated,
}: AddTraineeDialogProps) {
  const [traineeName, setTraineeName] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [citizenId, setCitizenId] = useState('');
  const [discordTag, setDiscordTag] = useState('');
  const [joinType, setJoinType] = useState<TraineeJoinType>('New Cadet');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cadetMatches = useMemo(() => {
    return allEmployees
      .filter((e) => {
        const r = (e.rank || '').toLowerCase();
        const role = (e.role || '').toLowerCase();
        return r.includes('cadet') || role.includes('student') || e.name.toLowerCase().includes(traineeName.trim().toLowerCase());
      })
      .slice(0, 40);
  }, [allEmployees, traineeName]);

  const handlePickRosterEmployee = (empId: string) => {
    setSelectedEmpId(empId);
    const emp = allEmployees.find((e) => e.id === empId);
    if (!emp) return;
    setTraineeName(emp.name);
    setBadgeNumber(emp.badge_number || '');
    setCitizenId(emp.citizen_id || '');
    setDiscordTag(emp.discord_tag || '');
    if ((emp.rank || '').toLowerCase().includes('solo')) {
      setJoinType('Solo Cadet');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!traineeName.trim()) {
      setError('Trainee name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { data, error: insErr } = await supabase
        .from('fto_trainees')
        .insert([
          {
            trainee_name: traineeName.trim(),
            employee_id: selectedEmpId || null,
            badge_number: badgeNumber.trim() || null,
            citizen_id: citizenId.trim() || null,
            discord_tag: discordTag.trim() || null,
            join_type: joinType,
            assigned_fto_id: currentUserId,
            assigned_fto_name: currentUserName,
            current_phase: 0,
            status: 'In Training',
            checklist_progress: {},
            sessions: [],
            notes: notes.trim() || null,
            created_by_id: currentUserId,
            created_by_name: currentUserName,
          },
        ])
        .select()
        .single();
      if (insErr) {
        setError(insErr.message);
        return;
      }
      if (data) {
        logAuditAction('FTO_TRAINEE_CREATED', traineeName.trim(), `Started ${joinType} training log`, currentUserName);
        onCreated(data as FTOTraineeRecord);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-lg shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">Enroll New Joiner in Training</DialogTitle>
          <DialogDescription className="text-slate-400">
            Track phase checklists, session evaluations, and what to ask next for this trainee.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Auto-fill from Roster (optional)
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => handlePickRosterEmployee(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="">Select cadet / officer from roster...</option>
              {cadetMatches.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} {e.badge_number ? `(${e.badge_number})` : ''} — {e.rank || e.role}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Trainee Name *
              </label>
              <input
                required
                type="text"
                value={traineeName}
                onChange={(e) => setTraineeName(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Badge #</label>
              <input
                type="text"
                value={badgeNumber}
                onChange={(e) => setBadgeNumber(e.target.value)}
                placeholder="e.g. C-901"
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Join Type</label>
              <select
                value={joinType}
                onChange={(e) => setJoinType(e.target.value as TraineeJoinType)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {JOIN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Citizen ID</label>
              <input
                type="text"
                value={citizenId}
                onChange={(e) => setCitizenId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Initial Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Interview takeaways, areas to focus on first..."
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>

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
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Adding...' : 'Start Tracking'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface AddTipDialogProps {
  defaultPhase: string;
  currentUserName: string;
  onClose: () => void;
  onCreated: (row: FTOGuideRecord) => void;
}

function AddTrainingTipDialog({ defaultPhase, currentUserName, onClose, onCreated }: AddTipDialogProps) {
  const [phaseCode, setPhaseCode] = useState(defaultPhase);
  const [title, setTitle] = useState('');
  const [guidance, setGuidance] = useState('');
  const [redFlags, setRedFlags] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !guidance.trim()) {
      setError('Title and step-by-step instructions are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { data, error: insErr } = await supabase
        .from('fto_guides')
        .insert([
          {
            kind: 'training_tip',
            category: phaseCode,
            title: title.trim(),
            guidance: guidance.trim(),
            red_flags: redFlags.trim() || null,
            min_rank: 'FTT',
            created_by_name: currentUserName,
          },
        ])
        .select()
        .single();
      if (insErr) {
        setError(insErr.message);
        return;
      }
      if (data) {
        logAuditAction('FTO_TRAINING_TIP_CREATED', phaseCode, `Added training tip: ${title.trim()}`, currentUserName);
        onCreated(data as FTOGuideRecord);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-lg shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">Add Custom Training Tip / Prompt</DialogTitle>
          <DialogDescription className="text-slate-400">
            Helps new FTOs know exactly how to train officers during this phase.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          {error && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Phase</label>
            <select
              value={phaseCode}
              onChange={(e) => setPhaseCode(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              {TRAINING_PHASES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code}: {p.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Title / Prompt *</label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. How to drill spike strips safely"
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">How to Train *</label>
            <textarea
              required
              rows={3}
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Common Mistake</label>
            <input
              type="text"
              value={redFlags}
              onChange={(e) => setRedFlags(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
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
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Tip'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TrainingHubTab({
  trainees,
  customGuides,
  shadowNotes,
  allEmployees,
  currentUserId,
  currentUserName,
  currentFTORank,
  canLog,
  canEditGuides,
  canEnroll,
  canManage,
  dbReady,
  onTraineeCreated,
  onTraineeUpdated,
  onTraineeDeleted,
  onGuideCreated,
  onGuideDeleted,
  onShadowNoteCreated,
  onShadowNoteDeleted,
}: TrainingHubTabProps) {
  const [subView, setSubView] = useState<'guide' | 'trainees'>('guide');
  const [activePhase, setActivePhase] = useState<number>(0);
  const [addTipOpen, setAddTipOpen] = useState(false);
  const phaseStripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (subView !== 'guide') return;
    const el = phaseStripRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      const multiplier = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
      el.scrollLeft += e.deltaY * multiplier;
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [subView]);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TraineeStatus>('All');
  const [addTraineeOpen, setAddTraineeOpen] = useState(false);
  const [selectedTrainee, setSelectedTrainee] = useState<FTOTraineeRecord | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [savingDetail, setSavingDetail] = useState(false);

  // Session form inside trainee detail modal
  const [sessionLocation, setSessionLocation] = useState<string>(INTERVIEW_LOCATIONS[0]);
  const [sessionQuestions, setSessionQuestions] = useState('');
  const [sessionFeedback, setSessionFeedback] = useState('');
  const [sessionRating, setSessionRating] = useState(4);
  const [sessionResult, setSessionResult] = useState<TrainingSessionEntry['result']>('Satisfactory');

  const phaseMeta = TRAINING_PHASES[activePhase] || TRAINING_PHASES[0];

  const customTipsForPhase = useMemo(
    () => customGuides.filter((g) => g.kind === 'training_tip' && g.category === phaseMeta.code && g.is_active),
    [customGuides, phaseMeta.code],
  );

  const filteredTrainees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trainees
      .filter((t) => {
        if (statusFilter !== 'All' && t.status !== statusFilter) return false;
        if (!q) return true;
        return (
          t.trainee_name.toLowerCase().includes(q) ||
          (t.badge_number || '').toLowerCase().includes(q) ||
          (t.assigned_fto_name || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }, [trainees, statusFilter, searchQuery]);

  const canEditTrainee = (t: FTOTraineeRecord) => {
    if (canManage) return true;
    return canLog && t.status !== 'Cleared for Solo' && t.status !== 'Failed';
  };

  const allowedStatusesFor = (t: FTOTraineeRecord): readonly TraineeStatus[] => {
    if (canManage) return TRAINEE_STATUSES;
    if (t.status === 'Cleared for Solo' || t.status === 'Failed') return [t.status];
    return TRAINEE_STATUSES.filter((s) => s !== 'Cleared for Solo' && s !== 'Failed');
  };

  const updateTrainee = async (
    trainee: FTOTraineeRecord,
    patch: Partial<FTOTraineeRecord>,
    auditMsg: string,
  ) => {
    setDetailError(null);
    setSavingDetail(true);
    try {
      const { data, error } = await supabase
        .from('fto_trainees')
        .update(patch)
        .eq('id', trainee.id)
        .select()
        .single();
      if (error) {
        setDetailError(error.message);
        return;
      }
      if (data) {
        const updated = data as FTOTraineeRecord;
        logAuditAction('FTO_TRAINEE_UPDATED', updated.trainee_name, auditMsg, currentUserName);
        onTraineeUpdated(updated);
        setSelectedTrainee(updated);
      }
    } finally {
      setSavingDetail(false);
    }
  };

  const handleToggleChecklist = async (trainee: FTOTraineeRecord, itemId: string) => {
    if (!canEditTrainee(trainee)) return;
    const current = trainee.checklist_progress || {};
    const nextChecked = !current[itemId]?.checked;
    const nextProgress = {
      ...current,
      [itemId]: {
        checked: nextChecked,
        by: currentUserName,
        at: new Date().toISOString(),
      },
    };
    await updateTrainee(
      trainee,
      { checklist_progress: nextProgress },
      `${nextChecked ? 'Checked' : 'Unchecked'} training item ${itemId}`,
    );
  };

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrainee || !canEditTrainee(selectedTrainee)) return;
    if (!sessionFeedback.trim()) {
      setDetailError('Please enter feedback notes for this training session.');
      return;
    }
    const entry: TrainingSessionEntry = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
      location: sessionLocation,
      phase: selectedTrainee.current_phase,
      trainer_name: currentUserName,
      trainer_rank: currentFTORank,
      questions_asked: sessionQuestions.trim(),
      feedback: sessionFeedback.trim(),
      rating: sessionRating,
      result: sessionResult,
    };
    const nextPhase =
      sessionResult === 'Ready for Next Phase' && selectedTrainee.current_phase < 6
        ? selectedTrainee.current_phase + 1
        : selectedTrainee.current_phase;

    await updateTrainee(
      selectedTrainee,
      {
        sessions: [entry, ...(selectedTrainee.sessions || [])],
        current_phase: nextPhase,
      },
      `Logged Phase ${entry.phase} training session (${sessionResult})`,
    );
    setSessionQuestions('');
    setSessionFeedback('');
    setSessionRating(4);
    setSessionResult('Satisfactory');
  };

  const handleDeleteTrainee = async (trainee: FTOTraineeRecord) => {
    if (!canManage) return;
    setDetailError(null);
    const { error } = await supabase.from('fto_trainees').delete().eq('id', trainee.id);
    if (error) {
      setDetailError(error.message);
      return;
    }
    logAuditAction('FTO_TRAINEE_DELETED', trainee.trainee_name, 'Deleted trainee record', currentUserName);
    onTraineeDeleted(trainee.id);
    setSelectedTrainee(null);
  };

  const handleDeleteTip = async (tip: FTOGuideRecord) => {
    const { error } = await supabase.from('fto_guides').delete().eq('id', tip.id);
    if (!error) {
      onGuideDeleted(tip.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-view Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-lg">
          <button
            type="button"
            onClick={() => setSubView('guide')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              subView === 'guide' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            How to Train Guide
          </button>
          <button
            type="button"
            onClick={() => setSubView('trainees')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
              subView === 'trainees' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Trainee Progress ({trainees.length})
          </button>
        </div>

        {subView === 'guide' && canEditGuides && (
          <button
            type="button"
            disabled={!dbReady}
            onClick={() => setAddTipOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white border border-indigo-400/40"
          >
            <Plus className="w-4 h-4" />
            Add Training Tip
          </button>
        )}

        {subView === 'trainees' && canEnroll && (
          <button
            type="button"
            disabled={!dbReady}
            onClick={() => setAddTraineeOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white border border-indigo-400/40"
          >
            <UserPlus className="w-4 h-4" />
            Enroll New Joiner
          </button>
        )}
      </div>

      {/* HOW TO TRAIN GUIDE */}
      {subView === 'guide' && (
        <div className="space-y-5">
          {/* Phase Selector */}
          <div
            ref={phaseStripRef}
            className="flex overflow-x-auto gap-2 pb-2 scrollbar-thin"
          >
            {TRAINING_PHASES.map((p) => {
              const active = p.phase === activePhase;
              return (
                <button
                  key={p.phase}
                  type="button"
                  onClick={() => setActivePhase(p.phase)}
                  className={`px-4 py-2.5 rounded-xl text-left border transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-400/60 shadow-lg'
                      : 'bg-slate-950/90 text-slate-300 border-white/10 hover:bg-slate-900'
                  }`}
                >
                  <p className="text-[10px] font-extrabold uppercase tracking-wider opacity-80">{p.code}</p>
                  <p className="text-xs font-bold mt-0.5">{p.title}</p>
                </button>
              );
            })}
          </div>

          {/* Active Phase Detail */}
          <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-6 shadow-xl space-y-6">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-bold uppercase tracking-wider">
                  {phaseMeta.code} · {phaseMeta.duration}
                </span>
                <h2 className="text-2xl font-extrabold text-white">{phaseMeta.title}</h2>
                <p className="text-sm text-slate-300 max-w-3xl">{phaseMeta.objective}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Step-by-Step How to Train */}
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Step-by-Step: How to Train Them
                </h3>
                <ol className="space-y-2.5">
                  {phaseMeta.howToTrain.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Exact Questions to Ask */}
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Exact Questions to Ask (With Answers)
                </h3>
                <div className="space-y-3">
                  {phaseMeta.questionsToAsk.map((q, i) => (
                    <div key={i} className="rounded-lg bg-slate-950/90 border border-white/10 p-3 space-y-1.5">
                      <p className="text-sm font-semibold text-white">&ldquo;{q.ask}&rdquo;</p>
                      <p className="text-xs text-emerald-300/90 leading-relaxed">
                        <strong>Expected:</strong> {q.expected}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Common Mistakes to Watch For
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {phaseMeta.mistakesToWatch.map((m) => (
                    <li key={m}>• {m}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Pass Criteria for {phaseMeta.code}
                </h4>
                <p className="text-xs text-slate-200 leading-relaxed">{phaseMeta.passCriteria}</p>
              </div>
            </div>

            {/* Custom Training Tips */}
            {customTipsForPhase.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-violet-300">
                  Custom FTD Tips for {phaseMeta.code}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {customTipsForPhase.map((tip) => (
                    <div key={tip.id} className="rounded-xl bg-violet-950/30 border border-violet-500/30 p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-white">{tip.title}</h4>
                        {canEditGuides && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTip(tip)}
                            className="p-1 rounded text-slate-400 hover:text-rose-300"
                            title="Delete tip"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">{tip.guidance}</p>
                      {tip.red_flags && (
                        <p className="text-xs text-rose-300">
                          <strong>Watch for:</strong> {tip.red_flags}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRAINEE PROGRESS TRACKER */}
      {subView === 'trainees' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search trainee name, badge, or assigned FTO..."
                className="w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | TraineeStatus)}
              className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200"
            >
              <option value="All">All Statuses</option>
              {TRAINEE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {filteredTrainees.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-14 text-center space-y-2 shadow-xl">
              <ClipboardCheck className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-lg font-semibold text-white">No trainees tracked yet</p>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                {dbReady
                  ? 'Enroll new joiners here to track Phase 0–6 checklists, session logs, ratings, and Solo Clearance approvals.'
                  : 'Run supabase/fto_workplace.sql in Supabase Dashboard to enable trainee tracking.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredTrainees.map((t) => {
                const progress = calcProgress(t);
                const phaseInfo = TRAINING_PHASES[t.current_phase] || TRAINING_PHASES[0];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setDetailError(null);
                      setSelectedTrainee(t);
                    }}
                    className="text-left rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 hover:border-indigo-400/40 p-5 shadow-xl space-y-3 transition-all hover:-translate-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-white">{t.trainee_name}</h3>
                        <p className="text-[11px] text-slate-400">
                          {[t.badge_number, t.join_type].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${TRAINEE_STATUS_STYLES[t.status]}`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-indigo-300 font-semibold">
                          {phaseInfo.code}: {phaseInfo.title}
                        </span>
                        <span className="text-slate-300 font-bold">{progress.pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all"
                          style={{ width: `${progress.pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {progress.done}/{progress.total} checklist items · {(t.sessions || []).length} sessions logged
                      </p>
                    </div>

                    <p className="text-[11px] text-slate-400 border-t border-white/10 pt-2">
                      Lead FTO: <span className="text-slate-200">{t.assigned_fto_name || 'Unassigned'}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Trainee Detail Dialog */}
      <Dialog open={!!selectedTrainee} onOpenChange={(next) => !next && setSelectedTrainee(null)}>
        <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
          {selectedTrainee && (() => {
            const editable = canEditTrainee(selectedTrainee);
            const curPhase = TRAINING_PHASES[selectedTrainee.current_phase] || TRAINING_PHASES[0];
            const progress = calcProgress(selectedTrainee);
            return (
              <>
                <DialogHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                    <div>
                      <DialogTitle className="text-xl font-bold text-white">
                        {selectedTrainee.trainee_name}
                        {selectedTrainee.badge_number ? ` (${selectedTrainee.badge_number})` : ''}
                      </DialogTitle>
                      <DialogDescription className="text-xs text-slate-400 mt-1">
                        {selectedTrainee.join_type} · Progress {progress.done}/{progress.total} ({progress.pct}%) ·
                        Assigned FTO: {selectedTrainee.assigned_fto_name || 'Unassigned'}
                      </DialogDescription>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded border text-xs font-bold ${TRAINEE_STATUS_STYLES[selectedTrainee.status]}`}
                    >
                      {selectedTrainee.status}
                    </span>
                  </div>
                </DialogHeader>

                {detailError && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
                    {detailError}
                  </div>
                )}

                {/* Phase & Status Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-slate-900/80 border border-white/10 p-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Current Phase
                    </label>
                    <select
                      disabled={!editable || savingDetail}
                      value={selectedTrainee.current_phase}
                      onChange={(e) =>
                        updateTrainee(
                          selectedTrainee,
                          { current_phase: Number(e.target.value) },
                          `Moved trainee to Phase ${e.target.value}`,
                        )
                      }
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white disabled:opacity-60"
                    >
                      {TRAINING_PHASES.map((p) => (
                        <option key={p.phase} value={p.phase}>
                          {p.code}: {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Status {!canManage && '(FTS+ sets Solo / Failed)'}
                    </label>
                    <select
                      disabled={!editable || savingDetail}
                      value={selectedTrainee.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as TraineeStatus;
                        if ((nextStatus === 'Cleared for Solo' || nextStatus === 'Failed') && !canManage) {
                          return;
                        }
                        const patch: Partial<FTOTraineeRecord> = { status: nextStatus };
                        if (nextStatus === 'Cleared for Solo') {
                          patch.cleared_by_name = currentUserName;
                          patch.cleared_at = new Date().toISOString();
                        }
                        updateTrainee(selectedTrainee, patch, `Updated trainee status to ${nextStatus}`);
                      }}
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white disabled:opacity-60"
                    >
                      {allowedStatusesFor(selectedTrainee).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end justify-end gap-2">
                    {canManage && selectedTrainee.status !== 'Cleared for Solo' && (
                      <button
                        type="button"
                        disabled={savingDetail}
                        onClick={() =>
                          updateTrainee(
                            selectedTrainee,
                            {
                              status: 'Cleared for Solo',
                              cleared_by_name: currentUserName,
                              cleared_at: new Date().toISOString(),
                            },
                            'Approved Solo Clearance',
                          )
                        }
                        className="px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
                      >
                        Approve Solo
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTrainee(selectedTrainee)}
                        className="p-2 rounded-lg bg-rose-600/20 hover:bg-rose-600/50 text-rose-200 border border-rose-500/30"
                        title="Delete trainee record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Current Phase Cheat Sheet + Checklist */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                      {curPhase.code} Checklist
                    </h4>
                    <div className="space-y-2">
                      {curPhase.checklist.map((item) => {
                        const checked = !!selectedTrainee.checklist_progress?.[item.id]?.checked;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!editable || savingDetail}
                            onClick={() => handleToggleChecklist(selectedTrainee, item.id)}
                            className={`w-full flex items-center gap-2.5 text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                              checked
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-100'
                                : 'bg-slate-950 border-white/10 text-slate-200 hover:bg-slate-800'
                            } disabled:opacity-70`}
                          >
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      What to Ask During {curPhase.code}
                    </h4>
                    {curPhase.questionsToAsk.map((q, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-950 border border-white/10 p-2.5 text-xs space-y-1">
                        <p className="font-semibold text-white">&ldquo;{q.ask}&rdquo;</p>
                        <p className="text-emerald-300/90">{q.expected}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Log Training Session */}
                {editable && (
                  <form
                    onSubmit={handleAddSession}
                    className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-3"
                  >
                    <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                      <Edit2 className="w-3.5 h-3.5" />
                      Log {curPhase.code} Training Session
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select
                        value={sessionLocation}
                        onChange={(e) => setSessionLocation(e.target.value)}
                        className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        {INTERVIEW_LOCATIONS.map((loc) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ))}
                      </select>
                      <select
                        value={sessionResult}
                        onChange={(e) => setSessionResult(e.target.value as TrainingSessionEntry['result'])}
                        className="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                      >
                        {SESSION_RESULTS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1 px-2 rounded-lg border border-white/15 bg-slate-950">
                        <span className="text-[11px] text-slate-400 mr-1">Rating:</span>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setSessionRating(n)}
                            className="p-0.5"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                n <= sessionRating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={sessionQuestions}
                      onChange={(e) => setSessionQuestions(e.target.value)}
                      placeholder="Questions asked / drills covered..."
                      className="w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={sessionFeedback}
                        onChange={(e) => setSessionFeedback(e.target.value)}
                        placeholder="Feedback on performance & next focus..."
                        className="flex-1 rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="submit"
                        disabled={savingDetail}
                        className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shrink-0"
                      >
                        Save Session
                      </button>
                    </div>
                  </form>
                )}

                {/* Past Sessions */}
                {(selectedTrainee.sessions || []).length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Training History ({selectedTrainee.sessions.length})
                    </h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {selectedTrainee.sessions.map((s) => (
                        <div key={s.id} className="rounded-lg bg-slate-900/70 border border-white/10 p-3 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-white">
                              Phase {s.phase} · {s.result} · {s.rating}/5★
                            </span>
                            <span className="text-slate-400">
                              {new Date(s.date).toLocaleDateString()} · {s.location} · {s.trainer_name} ({s.trainer_rank})
                            </span>
                          </div>
                          {s.questions_asked && (
                            <p className="text-slate-400">
                              <strong>Asked:</strong> {s.questions_asked}
                            </p>
                          )}
                          <p className="text-slate-200">{s.feedback}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <ShadowNotesPanel
                  targetType="trainee"
                  targetId={selectedTrainee.id}
                  targetLabel={selectedTrainee.trainee_name}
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
                    onClick={() => setSelectedTrainee(null)}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-white/10"
                  >
                    Close
                  </button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {addTraineeOpen && canEnroll && (
        <AddTraineeDialog
          allEmployees={allEmployees}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          onClose={() => setAddTraineeOpen(false)}
          onCreated={onTraineeCreated}
        />
      )}

      {addTipOpen && canEditGuides && (
        <AddTrainingTipDialog
          defaultPhase={phaseMeta.code}
          currentUserName={currentUserName}
          onClose={() => setAddTipOpen(false)}
          onCreated={onGuideCreated}
        />
      )}
    </div>
  );
}
