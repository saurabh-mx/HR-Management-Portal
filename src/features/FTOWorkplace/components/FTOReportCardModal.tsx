import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ClipboardList,
  Copy,
  GraduationCap,
  MessageSquare,
  Star,
  TrendingUp,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { FTORank } from '@/auth/roles/roleMatrix';
import {
  FTO_RANK_META,
  INTERVIEW_OUTCOME_STYLES,
  TRAINEE_STATUS_STYLES,
  TRAINING_PHASES,
} from '../data/ftoContent';
import type {
  FTODepartment,
  FTOInterviewRecord,
  FTOShadowNoteRecord,
  FTOStatus,
  FTOTraineeRecord,
  RosterEmployeeRow,
} from '../types';
import { buildOfficerReport } from '../utils/officerReport';

const FTO_STATUS_BADGE: Record<FTOStatus, string> = {
  Active: 'bg-blue-500/20 text-blue-200 border-blue-400/40',
  Inactive: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  LOA: 'bg-slate-600/35 text-slate-200 border-slate-400/40',
  Removed: 'bg-rose-600/25 text-rose-200 border-rose-500/40',
};

interface FTOReportCardModalProps {
  employee: RosterEmployeeRow;
  ftoRank: FTORank;
  ftoStatus: FTOStatus;
  ftoDepartment: FTODepartment;
  specialty: string | null;
  notes: string | null;
  allInterviews: FTOInterviewRecord[];
  allTrainees: FTOTraineeRecord[];
  allShadowNotes: FTOShadowNoteRecord[];
  onClose: () => void;
}

export function FTOReportCardModal({
  employee,
  ftoRank,
  ftoStatus,
  ftoDepartment,
  specialty,
  notes,
  allInterviews,
  allTrainees,
  allShadowNotes,
  onClose,
}: FTOReportCardModalProps) {
  const [tab, setTab] = useState<'overview' | 'interviews' | 'trainings' | 'shadow'>('overview');
  const [copied, setCopied] = useState(false);

  const report = useMemo(
    () => buildOfficerReport(employee, allInterviews, allTrainees, allShadowNotes),
    [employee, allInterviews, allTrainees, allShadowNotes],
  );

  const rankMeta = FTO_RANK_META[ftoRank];
  const initials = employee.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleCopyReport = async () => {
    const text = [
      `FTO REPORT CARD — ${employee.name}${employee.badge_number ? ` (${employee.badge_number})` : ''}`,
      `Rank: ${ftoRank} (${rankMeta.fullName}) | Dept: ${ftoDepartment === 'ALL' ? 'Shared' : ftoDepartment} | FTO Status: ${ftoStatus}`,
      `Total Interviews: ${report.interviews.length} (Cadet: ${report.cadetInterviews}, Experienced: ${report.experiencedInterviews})`,
      `Outcomes: Passed ${report.passedCount} | Failed ${report.failedCount} | Pending ${report.pendingCount} | Pass Rate: ${report.passRate}%`,
      `Avg Score Given: ${report.avgScoreGiven !== null ? `${report.avgScoreGiven}%` : '—'}`,
      `Training Sessions: ${report.sessions.length} | Avg Rating: ${report.avgTrainingRating !== null ? `${report.avgTrainingRating}/5` : '—'}`,
      `Assigned Trainees: ${report.assignedTrainees.length} (Cleared for Solo: ${report.clearedTrainees})`,
      `Shadow Notes Logged: ${report.shadowNotes.length}`,
      `Last Active: ${report.lastActiveIso ? new Date(report.lastActiveIso).toLocaleDateString() : 'No activity yet'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <DialogHeader className="space-y-3 pr-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600/40 to-cyan-500/30 border border-white/15 flex items-center justify-center text-lg font-black text-white shrink-0 shadow-lg">
              {initials || 'FT'}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-xl font-extrabold text-white">
                  {employee.name}
                </DialogTitle>
                {employee.badge_number && (
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-xs font-bold text-slate-200">
                    {employee.badge_number}
                  </span>
                )}
                <span className={`px-2 py-0.5 rounded border text-xs font-extrabold ${rankMeta.badgeClass}`}>
                  {ftoRank}
                </span>
                <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${FTO_STATUS_BADGE[ftoStatus]}`}>
                  {ftoStatus}
                </span>
              </div>
              <DialogDescription className="text-xs text-slate-400">
                {employee.rank || employee.role} ·{' '}
                {ftoDepartment === 'ALL' ? 'Shared (LSPD / BCSO / SAPR)' : ftoDepartment} FTO Roster
                {employee.discord_tag ? ` · Discord: ${employee.discord_tag}` : ''}
                {specialty ? ` · ${specialty}` : ''}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Flashcard KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-slate-900/90 border border-cyan-500/25 p-3.5 text-center space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Interviews</p>
            <p className="text-2xl font-black text-white">{report.interviews.length}</p>
            <p className="text-[10px] text-slate-400">
              {report.cadetInterviews} Cadet · {report.experiencedInterviews} Exp
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-emerald-500/25 p-3.5 text-center space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Trainings</p>
            <p className="text-2xl font-black text-white">{report.sessions.length}</p>
            <p className="text-[10px] text-slate-400">
              {report.avgTrainingRating !== null ? `Avg ${report.avgTrainingRating}/5★` : 'No ratings'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-indigo-500/25 p-3.5 text-center space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">Pass Rate</p>
            <p className="text-2xl font-black text-white">{report.passRate}%</p>
            <p className="text-[10px] text-slate-400">
              {report.passedCount}P / {report.failedCount}F / {report.pendingCount} Pend
            </p>
          </div>
          <div className="rounded-xl bg-slate-900/90 border border-amber-500/25 p-3.5 text-center space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Avg Score Given</p>
            <p className="text-2xl font-black text-white">
              {report.avgScoreGiven !== null ? `${report.avgScoreGiven}%` : '—'}
            </p>
            <p className="text-[10px] text-slate-400">
              {report.clearedTrainees} Solo Cleared
            </p>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2">
          {[
            { id: 'overview' as const, label: 'Report Card', icon: TrendingUp },
            { id: 'interviews' as const, label: `Interviews (${report.interviews.length})`, icon: ClipboardList },
            { id: 'trainings' as const, label: `Trainings (${report.sessions.length})`, icon: GraduationCap },
            { id: 'shadow' as const, label: `Shadow Notes (${report.shadowNotes.length})`, icon: MessageSquare },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-400/60'
                    : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW FLASHCARD */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4" />
                  Interview Summary
                </h4>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cadet Interviews</span>
                    <span className="font-bold text-white">{report.cadetInterviews}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Experienced Officer Tests</span>
                    <span className="font-bold text-white">{report.experiencedInterviews}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Passed / Failed / Pending</span>
                    <span className="font-bold text-slate-200">
                      <span className="text-emerald-300">{report.passedCount}</span> /{' '}
                      <span className="text-rose-300">{report.failedCount}</span> /{' '}
                      <span className="text-sky-300">{report.pendingCount}</span>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Last Activity</span>
                    <span className="font-bold text-slate-200">
                      {report.lastActiveIso
                        ? new Date(report.lastActiveIso).toLocaleDateString()
                        : 'No activity yet'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  Training &amp; Mentoring
                </h4>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Sessions Conducted</span>
                    <span className="font-bold text-white">{report.sessions.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Assigned Trainees</span>
                    <span className="font-bold text-white">{report.assignedTrainees.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cleared for Solo</span>
                    <span className="font-bold text-emerald-300">{report.clearedTrainees}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Shadow Notes Posted</span>
                    <span className="font-bold text-indigo-300">{report.shadowNotes.length}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Phase Coverage Mini-Flashcards */}
            <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Training Sessions by Phase (Phase 0–6)
              </h4>
              <div className="grid grid-cols-7 gap-2">
                {TRAINING_PHASES.map((p) => {
                  const cnt = report.phaseCounts[p.phase] || 0;
                  return (
                    <div
                      key={p.phase}
                      title={p.title}
                      className={`rounded-lg border p-2 text-center ${
                        cnt > 0
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : 'bg-slate-950 border-white/10 text-slate-500'
                      }`}
                    >
                      <p className="text-[10px] font-bold">P{p.phase}</p>
                      <p className="text-sm font-black">{cnt}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Assigned Trainees Quick List */}
            {report.assignedTrainees.length > 0 && (
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-4 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Assigned Trainees
                </h4>
                <div className="flex flex-wrap gap-2">
                  {report.assignedTrainees.map((t) => (
                    <span
                      key={t.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold ${TRAINEE_STATUS_STYLES[t.status]}`}
                    >
                      {t.trainee_name}
                      <span className="text-[10px] opacity-80">· P{t.current_phase}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {notes && (
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-3.5 text-xs text-slate-300">
                <strong className="text-slate-200">Roster Notes:</strong> {notes}
              </div>
            )}
          </div>
        )}

        {/* INTERVIEWS LIST */}
        {tab === 'interviews' && (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {report.interviews.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">
                No interviews recorded by this officer yet.
              </p>
            ) : (
              report.interviews.map((item) => (
                <div
                  key={item.interview.id}
                  className="rounded-xl bg-slate-900/85 border border-white/10 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white">{item.interview.candidate_name}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-200">
                        {item.interview.application_type}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-[10px] font-bold text-indigo-200">
                        {item.role}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold ${INTERVIEW_OUTCOME_STYLES[item.interview.outcome]}`}
                    >
                      {item.interview.outcome}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      {new Date(item.interview.interview_date).toLocaleDateString()} ·{' '}
                      {item.interview.location}
                    </span>
                    <span className="text-cyan-200 font-bold">
                      {item.individualScoreText
                        ? `Gave: ${item.individualScoreText} · Final: ${item.finalScoreText}`
                        : `Final: ${item.finalScoreText}`}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TRAININGS LIST */}
        {tab === 'trainings' && (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {report.sessions.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">
                No training sessions logged by this officer yet.
              </p>
            ) : (
              report.sessions.map((item) => (
                <div
                  key={`${item.traineeId}-${item.session.id}`}
                  className="rounded-xl bg-slate-900/85 border border-white/10 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white">
                        {item.traineeName}
                        {item.traineeBadge ? ` (${item.traineeBadge})` : ''}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                        Phase {item.session.phase}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-[10px] font-semibold text-slate-200">
                        {item.session.result}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {item.session.rating}/5
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {new Date(item.session.date).toLocaleDateString()} · {item.session.location}
                  </p>
                  {item.session.questions_asked && (
                    <p className="text-[11px] text-slate-400">
                      <strong>Asked:</strong> {item.session.questions_asked}
                    </p>
                  )}
                  <p className="text-slate-200 leading-relaxed">{item.session.feedback}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* SHADOW NOTES */}
        {tab === 'shadow' && (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {report.shadowNotes.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">
                No shadow notes submitted by this officer yet.
              </p>
            ) : (
              report.shadowNotes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl bg-slate-900/85 border border-white/10 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="uppercase font-bold text-indigo-300">{n.target_type}</span>
                    <span>{new Date(n.created_at).toLocaleString()}</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{n.note}</p>
                </div>
              ))
            )}
          </div>
        )}

        <DialogFooter className="gap-2 pt-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopyReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/30 mr-auto"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Report Card' : 'Copy Report Card'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-white/10"
          >
            Close
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
