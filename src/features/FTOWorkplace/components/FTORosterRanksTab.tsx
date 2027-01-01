import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Edit2, Plus, Search, Shield, ShieldCheck } from 'lucide-react';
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
import {
  FTO_RANK_ORDER,
  parseFTORankFromTitles,
  type FTORank,
} from '@/auth/roles/roleMatrix';
import { FTO_RANK_LIST, FTO_RANK_META } from '../data/ftoContent';
import {
  FTO_DEPARTMENTS,
  FTO_STATUSES,
  type FTODepartment,
  type FTOInterviewRecord,
  type FTORankRecord,
  type FTOShadowNoteRecord,
  type FTOStatus,
  type FTOTraineeRecord,
  type RosterEmployeeRow,
} from '../types';
import { FTOReportCardModal } from './FTOReportCardModal';
import { buildOfficerReport } from '../utils/officerReport';

interface FTORosterRanksTabProps {
  allEmployees: RosterEmployeeRow[];
  rankRecords: FTORankRecord[];
  interviews: FTOInterviewRecord[];
  trainees: FTOTraineeRecord[];
  shadowNotes: FTOShadowNoteRecord[];
  currentUserId: string | null;
  currentUserName: string;
  canEditRoster: boolean;
  dbReady: boolean;
  onRankSaved: (row: FTORankRecord) => void;
}

type RosterSectionKey = 'OVERWATCHER' | Exclude<FTORank, 'OVERWATCH'>;

interface RosterEntry {
  employee: RosterEmployeeRow;
  rank: FTORank;
  section: RosterSectionKey;
  ftoDepartment: FTODepartment;
  isOverwatcher: boolean;
  rankSource: 'assigned' | 'title' | 'role';
  status: FTOStatus;
  specialty: string | null;
  notes: string | null;
  interviewsCount: number;
  sessionsCount: number;
}

const SECTION_ORDER: RosterSectionKey[] = ['OVERWATCHER', 'FTH', 'FTS', 'FTI', 'FTO', 'FTT'];

const SECTION_META: Record<RosterSectionKey, { title: string; badgeClass: string }> = {
  OVERWATCHER: {
    title: 'OVERWATCHER',
    badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  },
  FTH: { title: 'Field Training Head (FTH)', badgeClass: FTO_RANK_META.FTH.badgeClass },
  FTS: { title: 'Field Training Supervisors (FTS)', badgeClass: FTO_RANK_META.FTS.badgeClass },
  FTI: { title: 'Field Training Instructor (FTI)', badgeClass: FTO_RANK_META.FTI.badgeClass },
  FTO: { title: 'Field Training Officer (FTO)', badgeClass: FTO_RANK_META.FTO.badgeClass },
  FTT: { title: 'Field Training Trainee (FTT)', badgeClass: FTO_RANK_META.FTT.badgeClass },
};

const FTO_STATUS_STYLES: Record<FTOStatus, string> = {
  Active: 'bg-blue-500/20 text-blue-200 border-blue-400/40',
  Inactive: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
  LOA: 'bg-slate-600/35 text-slate-200 border-slate-400/40',
  Removed: 'bg-rose-600/25 text-rose-200 border-rose-500/40',
};

const DEPT_TAB_STYLES: Record<FTODepartment, { label: string; active: string }> = {
  ALL: {
    label: 'All Departments',
    active: 'bg-indigo-600 text-white border-indigo-400/60 shadow-lg',
  },
  LSPD: {
    label: 'LSPD',
    active: 'bg-blue-600 text-white border-blue-400/60 shadow-lg',
  },
  BCSO: {
    label: 'BCSO',
    active: 'bg-amber-600 text-white border-amber-400/60 shadow-lg',
  },
  SAPR: {
    label: 'SAPR',
    active: 'bg-emerald-600 text-white border-emerald-400/60 shadow-lg',
  },
};

function normalizeDept(raw?: string | null): FTODepartment {
  const up = (raw || '').trim().toUpperCase();
  if (up === 'LSPD' || up === 'BCSO' || up === 'SAPR') return up;
  return 'ALL';
}

function normalizeStatus(raw?: string | null): FTOStatus {
  if (raw === 'Inactive') return 'Inactive';
  if (raw === 'LOA' || raw === 'On Leave') return 'LOA';
  if (raw === 'Removed') return 'Removed';
  return 'Active';
}

interface AssignRankDialogProps {
  employee: RosterEmployeeRow | null;
  allEmployees: RosterEmployeeRow[];
  existing: FTORankRecord | null;
  currentUserId: string | null;
  currentUserName: string;
  onClose: () => void;
  onSaved: (row: FTORankRecord) => void;
}

function AssignRankDialog({
  employee,
  allEmployees,
  existing,
  currentUserId,
  currentUserName,
  onClose,
  onSaved,
}: AssignRankDialogProps) {
  const [empId, setEmpId] = useState(employee?.id || '');
  const [ftoRank, setFtoRank] = useState<FTORank>(
    existing?.fto_rank || parseFTORankFromTitles(employee?.titles) || 'FTO',
  );
  const [status, setStatus] = useState<FTOStatus>(normalizeStatus(existing?.status));
  const [ftoDepartment, setFtoDepartment] = useState<FTODepartment>(
    existing?.fto_department || normalizeDept(employee?.department),
  );
  const [isOverwatcher, setIsOverwatcher] = useState<boolean>(
    Boolean(existing?.is_overwatcher || existing?.fto_rank === 'OVERWATCH'),
  );
  const [specialty, setSpecialty] = useState(existing?.specialty || '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedEmp = employee || allEmployees.find((e) => e.id === empId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empId) {
      setError('Select an officer first.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const effectiveRank: FTORank = isOverwatcher ? 'OVERWATCH' : ftoRank;
      const effectiveOverwatcher = effectiveRank === 'OVERWATCH';
      const effectiveDept: FTODepartment = ftoDepartment;
      const cleanedSpecialty = specialty.trim();
      const effectiveSpecialty = effectiveOverwatcher
        ? cleanedSpecialty || 'Overwatcher'
        : cleanedSpecialty.toLowerCase() === 'overwatcher'
          ? null
          : cleanedSpecialty || null;

      const { data, error: upsErr } = await supabase
        .from('fto_ranks')
        .upsert(
          {
            employee_id: empId,
            fto_rank: effectiveRank,
            status,
            fto_department: effectiveDept,
            is_overwatcher: effectiveOverwatcher,
            specialty: effectiveSpecialty,
            notes: notes.trim() || null,
            updated_by_id: currentUserId,
            updated_by_name: currentUserName,
          },
          { onConflict: 'employee_id' },
        )
        .select()
        .single();

      if (upsErr) {
        const hint =
          upsErr.code === 'PGRST204' || upsErr.message.includes('fto_ranks_status_check') || upsErr.message.includes('fto_ranks_fto_rank_check')
            ? ' Run supabase/fto_roster_sync.sql and supabase/fto_overwatch_logs.sql in Supabase SQL Editor first.'
            : '';
        setError(`${upsErr.message}${hint}`);
        return;
      }
      if (data) {
        logAuditAction(
          'FTO_RANK_UPDATED',
          selectedEmp?.name || empId,
          `FTO-only update: ${effectiveOverwatcher ? 'OVERWATCH' : effectiveRank} · ${effectiveDept} · ${status}`,
          currentUserName,
        );
        onSaved(data as FTORankRecord);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-md shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">
            {employee ? `Update FTO Entry — ${employee.name}` : 'Assign Officer to FTO Roster'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Updates <strong className="text-indigo-300">FTO Roster only</strong> — does not change the main Personnel Directory.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {!employee && (
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Officer *</label>
              <select
                required
                value={empId}
                onChange={(e) => {
                  const id = e.target.value;
                  setEmpId(id);
                  const found = allEmployees.find((x) => x.id === id);
                  if (found) setFtoDepartment(normalizeDept(found.department));
                }}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="">Select officer...</option>
                {allEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} {e.badge_number ? `(${e.badge_number})` : ''} — {e.department || e.role}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isOverwatcher}
              onChange={(e) => {
                const checked = e.target.checked;
                setIsOverwatcher(checked);
                if (checked) {
                  setFtoRank('OVERWATCH');
                  setFtoDepartment('ALL');
                } else {
                  setFtoRank((prev) => (prev === 'OVERWATCH' ? 'FTH' : prev));
                  setSpecialty((prev) => (prev.trim().toLowerCase() === 'overwatcher' ? '' : prev));
                  if (ftoDepartment === 'ALL' && selectedEmp) {
                    setFtoDepartment(normalizeDept(selectedEmp.department));
                  }
                }
              }}
              className="rounded border-sky-400/50"
            />
            <span>Mark as <strong>OVERWATCH</strong> (equal to FTH + FTO Logs access)</span>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">FTO Rank</label>
              <select
                value={ftoRank}
                onChange={(e) => {
                  const next = e.target.value as FTORank;
                  setFtoRank(next);
                  if (next === 'OVERWATCH') {
                    setIsOverwatcher(true);
                    setFtoDepartment('ALL');
                  } else {
                    setIsOverwatcher(false);
                    setSpecialty((prev) => (prev.trim().toLowerCase() === 'overwatcher' ? '' : prev));
                    if (ftoDepartment === 'ALL' && selectedEmp) {
                      setFtoDepartment(normalizeDept(selectedEmp.department));
                    }
                  }
                }}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {FTO_RANK_LIST.map((r) => (
                  <option key={r} value={r}>
                    {r} — {FTO_RANK_META[r].fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                FTO Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as FTOStatus)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {FTO_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              FTO Roster Department
            </label>
            <select
              value={ftoDepartment}
              onChange={(e) => setFtoDepartment(e.target.value as FTODepartment)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            >
              <option value="ALL">Shared (LSPD, BCSO & SAPR)</option>
              <option value="LSPD">LSPD</option>
              <option value="BCSO">BCSO</option>
              <option value="SAPR">SAPR</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Specialty / Focus
            </label>
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g. Interviews, Legal/Case Law, Pursuits"
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional promotion or mentoring notes..."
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
              {saving ? 'Saving...' : 'Save FTO Entry'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FTORosterRanksTab({
  allEmployees,
  rankRecords,
  interviews,
  trainees,
  shadowNotes,
  currentUserId,
  currentUserName,
  canEditRoster,
  dbReady,
  onRankSaved,
}: FTORosterRanksTabProps) {
  const [deptFilter, setDeptFilter] = useState<FTODepartment>('ALL');
  const [rankFilter, setRankFilter] = useState<'All' | FTORank>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | FTOStatus>('All');
  const [showUnassigned, setShowUnassigned] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<RosterEntry | null>(null);
  const [editingTarget, setEditingTarget] = useState<{
    open: boolean;
    employee: RosterEmployeeRow | null;
    existing: FTORankRecord | null;
  }>({ open: false, employee: null, existing: null });

  const hasExplicitRoster = rankRecords.length > 0;

  const roster = useMemo<RosterEntry[]>(() => {
    const rankMap = new Map(rankRecords.map((r) => [r.employee_id, r]));

    const entries: RosterEntry[] = [];
    for (const emp of allEmployees) {
      const explicit = rankMap.get(emp.id);
      const fromTitle = parseFTORankFromTitles(emp.titles);
      const leadsFtd =
        Array.isArray(emp.led_sub_departments) &&
        emp.led_sub_departments.some((d) => d.toLowerCase() === 'ftd');
      const isImplicitFtd =
        Boolean(fromTitle) ||
        leadsFtd ||
        Boolean(emp.cert_fto) ||
        (emp.sub_department || '').toLowerCase().includes('ftd');

      if (hasExplicitRoster && !showUnassigned) {
        if (!explicit) continue;
      } else {
        if (!explicit && !isImplicitFtd) continue;
      }

      let resolvedRank: FTORank = 'FTO';
      let rankSource: 'assigned' | 'title' | 'role' = 'role';
      if (explicit) {
        resolvedRank = explicit.fto_rank;
        rankSource = 'assigned';
      } else if (fromTitle) {
        resolvedRank = fromTitle;
        rankSource = 'title';
      } else if (leadsFtd) {
        resolvedRank = 'FTH';
        rankSource = 'role';
      }

      const isOverwatcher = Boolean(explicit?.is_overwatcher || resolvedRank === 'OVERWATCH');
      if (isOverwatcher) resolvedRank = 'OVERWATCH';
      const section: RosterSectionKey =
        isOverwatcher || resolvedRank === 'OVERWATCH' ? 'OVERWATCHER' : resolvedRank;
      const ftoDepartment: FTODepartment = explicit?.fto_department
        ? normalizeDept(explicit.fto_department)
        : normalizeDept(emp.department);

      const report = buildOfficerReport(emp, interviews, trainees, shadowNotes);

      entries.push({
        employee: emp,
        rank: resolvedRank,
        section,
        ftoDepartment,
        isOverwatcher,
        rankSource,
        status: explicit ? normalizeStatus(explicit.status) : 'Active',
        specialty: explicit?.specialty || null,
        notes: explicit?.notes || null,
        interviewsCount: report.interviews.length,
        sessionsCount: report.sessions.length,
      });
    }

    return entries.sort((a, b) => {
      if (a.isOverwatcher !== b.isOverwatcher) return a.isOverwatcher ? -1 : 1;
      const diff = FTO_RANK_ORDER[b.rank] - FTO_RANK_ORDER[a.rank];
      if (diff !== 0) return diff;
      return a.employee.name.localeCompare(b.employee.name);
    });
  }, [allEmployees, rankRecords, interviews, trainees, shadowNotes, hasExplicitRoster, showUnassigned]);

  const deptScopedRoster = useMemo(() => {
    if (deptFilter === 'ALL') return roster;
    return roster.filter(
      (r) => r.ftoDepartment === deptFilter || r.ftoDepartment === 'ALL' || r.isOverwatcher,
    );
  }, [roster, deptFilter]);

  const countsByRank = useMemo(() => {
    const map: Record<FTORank, number> = { OVERWATCH: 0, FTH: 0, FTS: 0, FTI: 0, FTO: 0, FTT: 0 };
    deptScopedRoster.forEach((r) => {
      map[r.rank]++;
    });
    return map;
  }, [deptScopedRoster]);

  const countsByStatus = useMemo(() => {
    const map: Record<FTOStatus, number> = { Active: 0, Inactive: 0, LOA: 0, Removed: 0 };
    deptScopedRoster.forEach((r) => {
      map[r.status]++;
    });
    return map;
  }, [deptScopedRoster]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deptScopedRoster.filter((r) => {
      if (rankFilter !== 'All' && r.rank !== rankFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.employee.name.toLowerCase().includes(q) ||
        (r.employee.badge_number || '').toLowerCase().includes(q) ||
        (r.employee.discord_tag || '').toLowerCase().includes(q) ||
        (r.employee.titles || '').toLowerCase().includes(q) ||
        (r.specialty || '').toLowerCase().includes(q) ||
        r.section.toLowerCase().includes(q)
      );
    });
  }, [deptScopedRoster, rankFilter, statusFilter, searchQuery]);

  const groupedSections = useMemo(() => {
    return SECTION_ORDER.map((section) => ({
      section,
      items: filtered.filter((r) => r.section === section),
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  const rankMap = useMemo(() => new Map(rankRecords.map((r) => [r.employee_id, r])), [rankRecords]);

  const handleQuickStatusChange = async (entry: RosterEntry, nextStatus: FTOStatus) => {
    if (!canEditRoster || !dbReady) return;
    setStatusError(null);
    setUpdatingId(entry.employee.id);
    try {
      const existing = rankMap.get(entry.employee.id);
      const { data, error } = await supabase
        .from('fto_ranks')
        .upsert(
          {
            employee_id: entry.employee.id,
            fto_rank: existing?.fto_rank || entry.rank,
            status: nextStatus,
            fto_department: existing?.fto_department || entry.ftoDepartment,
            is_overwatcher: existing?.is_overwatcher ?? entry.isOverwatcher,
            specialty: existing?.specialty ?? entry.specialty,
            notes: existing?.notes ?? entry.notes,
            updated_by_id: currentUserId,
            updated_by_name: currentUserName,
          },
          { onConflict: 'employee_id' },
        )
        .select()
        .single();

      if (error) {
        const hint =
          error.code === 'PGRST204' || error.message.includes('fto_ranks_status_check')
            ? ' Run supabase/fto_roster_sync.sql in Supabase SQL Editor first.'
            : '';
        setStatusError(`${error.message}${hint}`);
        return;
      }

      if (data) {
        logAuditAction(
          'FTO_STATUS_CHANGED',
          entry.employee.name,
          `FTO-only status set to ${nextStatus} (main roster unchanged)`,
          currentUserName,
        );
        onRankSaved(data as FTORankRecord);
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* FTO-Only Status Isolation Notice */}
      <div className="rounded-2xl bg-indigo-950/50 backdrop-blur-xl border border-indigo-400/30 px-4 py-3 flex items-center gap-3 text-xs text-indigo-100 shadow-lg">
        <ShieldCheck className="w-5 h-5 text-indigo-300 shrink-0" />
        <p>
          <strong>FTO Roster Only:</strong> Status changes (<strong>Active / Inactive / LOA / Removed</strong>) apply strictly to this FTO Roster and <strong>never affect</strong> the main Personnel Directory. Only <strong>FTH, OVERWATCH, HR, High Command, and Admin</strong> can edit roster entries or statuses.
        </p>
      </div>

      {/* 6-Rank Roles & Responsibilities Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-400" />
            FTO Rank Hierarchy & Role Responsibilities (OVERWATCH → FTT)
          </h2>
          <span className="text-xs text-slate-400">
            Click a card to filter · {deptScopedRoster.length} Shown
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {FTO_RANK_LIST.map((code) => {
            const meta = FTO_RANK_META[code];
            const isSelected = rankFilter === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setRankFilter((prev) => (prev === code ? 'All' : code))}
                className={`text-left rounded-2xl backdrop-blur-xl border p-4 shadow-xl transition-all flex flex-col gap-3 ${
                  isSelected
                    ? 'bg-indigo-950/55 border-indigo-400/60'
                    : 'bg-slate-950/90 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`px-2.5 py-0.5 rounded border text-xs font-extrabold shrink-0 ${meta.badgeClass}`}>
                      {meta.code}
                    </span>
                    <h3 className="text-sm font-bold text-white truncate">{meta.fullName}</h3>
                  </div>
                  <span className="text-lg font-extrabold text-white shrink-0">{countsByRank[code]}</span>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">{meta.summary}</p>

                <div className="grid grid-cols-1 gap-2 text-[11px] leading-relaxed">
                  <div className="rounded-xl bg-slate-900/80 border border-white/5 px-3 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 block mb-0.5">
                      Interview Responsibility
                    </span>
                    <span className="text-slate-300">{meta.interviewRole}</span>
                  </div>
                  <div className="rounded-xl bg-slate-900/80 border border-white/5 px-3 py-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block mb-0.5">
                      Training Responsibility
                    </span>
                    <span className="text-slate-300">{meta.trainingRole}</span>
                  </div>
                </div>

                <ul className="space-y-1.5 pt-2 border-t border-white/10 mt-auto">
                  {meta.permissions.map((perm) => (
                    <li key={perm} className="flex items-start gap-1.5 text-[11px] text-slate-300 leading-snug">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      </div>

      {/* Department Tabs + Filters Toolbar */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {FTO_DEPARTMENTS.map((dept) => {
              const meta = DEPT_TAB_STYLES[dept];
              const active = deptFilter === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDeptFilter(dept)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider border transition-all ${
                    active
                      ? meta.active
                      : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {hasExplicitRoster && (
              <button
                type="button"
                onClick={() => setShowUnassigned((prev) => !prev)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  showUnassigned
                    ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                    : 'bg-slate-900 text-slate-300 border-white/10 hover:bg-slate-800'
                }`}
              >
                {showUnassigned ? 'Showing Unassigned FTD' : 'Show Unassigned FTD'}
              </button>
            )}
            {canEditRoster && (
              <button
                type="button"
                disabled={!dbReady}
                onClick={() => setEditingTarget({ open: true, employee: null, existing: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white border border-indigo-400/40"
              >
                <Plus className="w-4 h-4" />
                Assign Officer Rank
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search officer name, badge #, Discord tag, or section..."
              className="w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', ...FTO_STATUSES] as const).map((s) => {
              const active = statusFilter === s;
              const count = s === 'All' ? deptScopedRoster.length : countsByStatus[s];
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                    active
                      ? s === 'All'
                        ? 'bg-slate-700 text-white border-slate-500'
                        : FTO_STATUS_STYLES[s]
                      : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {s} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {statusError && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
            {statusError}
          </div>
        )}
      </div>

      {/* Grouped Official Roster Sections */}
      {groupedSections.length === 0 ? (
        <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-12 text-center shadow-xl">
          <Shield className="w-9 h-9 text-slate-600 mx-auto mb-2" />
          <p className="text-sm text-slate-300 font-semibold">No FTO officers match this filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedSections.map(({ section, items }) => {
            const sectionMeta = SECTION_META[section];
            return (
              <div
                key={section}
                className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-0.5 rounded border text-xs font-extrabold ${sectionMeta.badgeClass}`}>
                      {section}
                    </span>
                    <h3 className="text-sm font-bold text-white">{sectionMeta.title}</h3>
                  </div>
                  <span className="text-xs font-semibold text-slate-400">
                    {items.length} {items.length === 1 ? 'officer' : 'officers'}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-950/60 border-b border-white/5 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 font-bold">Dept Rank</th>
                        <th className="px-4 py-2.5 font-bold">Name</th>
                        <th className="px-4 py-2.5 font-bold">Badge #</th>
                        <th className="px-4 py-2.5 font-bold">Roster</th>
                        <th className="px-4 py-2.5 font-bold">FTO Status</th>
                        <th className="px-4 py-2.5 font-bold">Discord Tag</th>
                        <th className="px-4 py-2.5 font-bold text-center">Interviews</th>
                        <th className="px-4 py-2.5 font-bold text-center">Sessions</th>
                        {canEditRoster && <th className="px-4 py-2.5 font-bold text-right">Edit</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {items.map((entry) => (
                        <tr
                          key={entry.employee.id}
                          onClick={() => setReportTarget(entry)}
                          className="hover:bg-indigo-500/10 cursor-pointer transition-colors group"
                          title="Click to open FTO Report Card"
                        >
                          <td className="px-4 py-2.5 text-xs text-slate-300 whitespace-nowrap">
                            {entry.employee.rank || entry.employee.role}
                          </td>
                          <td className="px-4 py-2.5 font-bold text-white group-hover:text-indigo-200 transition-colors whitespace-nowrap">
                            {entry.employee.name}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-300 whitespace-nowrap">
                            {entry.employee.badge_number || '—'}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-200">
                              {entry.ftoDepartment === 'ALL' ? 'Shared' : entry.ftoDepartment}
                            </span>
                          </td>
                          <td
                            className="px-4 py-2.5 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {canEditRoster && dbReady ? (
                              <select
                                disabled={updatingId === entry.employee.id}
                                value={entry.status}
                                onChange={(e) =>
                                  handleQuickStatusChange(entry, e.target.value as FTOStatus)
                                }
                                title="FTO Roster status only (does not affect main roster)"
                                className={`rounded-md border px-2 py-1 text-[11px] font-bold focus:outline-none cursor-pointer disabled:opacity-50 ${FTO_STATUS_STYLES[entry.status]}`}
                              >
                                {FTO_STATUSES.map((s) => (
                                  <option key={s} value={s} className="bg-slate-950 text-white">
                                    {s}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${FTO_STATUS_STYLES[entry.status]}`}
                              >
                                {entry.status}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-slate-300 whitespace-nowrap">
                            {entry.employee.discord_tag || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-xs font-bold text-center text-cyan-300">
                            {entry.interviewsCount}
                          </td>
                          <td className="px-4 py-2.5 text-xs font-bold text-center text-emerald-300">
                            {entry.sessionsCount}
                          </td>
                          {canEditRoster && (
                            <td
                              className="px-4 py-2.5 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                disabled={!dbReady}
                                onClick={() =>
                                  setEditingTarget({
                                    open: true,
                                    employee: entry.employee,
                                    existing: rankMap.get(entry.employee.id) || null,
                                  })
                                }
                                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-300 border border-white/10"
                                title="Edit FTO rank, department & status"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reportTarget && (
        <FTOReportCardModal
          employee={reportTarget.employee}
          ftoRank={reportTarget.rank}
          ftoStatus={reportTarget.status}
          ftoDepartment={reportTarget.ftoDepartment}
          specialty={reportTarget.specialty}
          notes={reportTarget.notes}
          allInterviews={interviews}
          allTrainees={trainees}
          allShadowNotes={shadowNotes}
          onClose={() => setReportTarget(null)}
        />
      )}

      {editingTarget.open && canEditRoster && (
        <AssignRankDialog
          key={editingTarget.employee ? editingTarget.employee.id : 'new-rank'}
          employee={editingTarget.employee}
          allEmployees={allEmployees}
          existing={editingTarget.existing}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          onClose={() => setEditingTarget({ open: false, employee: null, existing: null })}
          onSaved={onRankSaved}
        />
      )}
    </div>
  );
}
