import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Edit2, Plus, Search, Shield } from 'lucide-react';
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
import type {
  FTOInterviewRecord,
  FTORankRecord,
  FTOStatus,
  FTOTraineeRecord,
  RosterEmployeeRow,
} from '../types';

interface FTORosterRanksTabProps {
  allEmployees: RosterEmployeeRow[];
  rankRecords: FTORankRecord[];
  interviews: FTOInterviewRecord[];
  trainees: FTOTraineeRecord[];
  currentUserId: string | null;
  currentUserName: string;
  canManage: boolean;
  dbReady: boolean;
  onRankSaved: (row: FTORankRecord) => void;
}

interface RosterEntry {
  employee: RosterEmployeeRow;
  rank: FTORank;
  rankSource: 'assigned' | 'title' | 'role';
  status: FTOStatus;
  specialty: string | null;
  notes: string | null;
  interviewsCount: number;
  sessionsCount: number;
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
  const [status, setStatus] = useState<FTOStatus>(existing?.status || 'Active');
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
      const { data, error: upsErr } = await supabase
        .from('fto_ranks')
        .upsert(
          {
            employee_id: empId,
            fto_rank: ftoRank,
            status,
            specialty: specialty.trim() || null,
            notes: notes.trim() || null,
            updated_by_id: currentUserId,
            updated_by_name: currentUserName,
          },
          { onConflict: 'employee_id' },
        )
        .select()
        .single();

      if (upsErr) {
        setError(upsErr.message);
        return;
      }
      if (data) {
        logAuditAction(
          'FTO_RANK_UPDATED',
          selectedEmp?.name || empId,
          `Assigned FTO rank ${ftoRank} (${status})`,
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
            {employee ? `Update FTO Rank — ${employee.name}` : 'Assign FTO Rank'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Authoritative FTO rank saved to Supabase and enforced by RLS permissions.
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
                onChange={(e) => setEmpId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="">Select officer...</option>
                {allEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} {e.badge_number ? `(${e.badge_number})` : ''} — {e.rank || e.role}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">FTO Rank</label>
              <select
                value={ftoRank}
                onChange={(e) => setFtoRank(e.target.value as FTORank)}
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
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as FTOStatus)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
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
              {saving ? 'Saving...' : 'Save Rank'}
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
  currentUserId,
  currentUserName,
  canManage,
  dbReady,
  onRankSaved,
}: FTORosterRanksTabProps) {
  const [rankFilter, setRankFilter] = useState<'All' | FTORank>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTarget, setEditingTarget] = useState<{
    open: boolean;
    employee: RosterEmployeeRow | null;
    existing: FTORankRecord | null;
  }>({ open: false, employee: null, existing: null });

  const roster = useMemo<RosterEntry[]>(() => {
    const rankMap = new Map(rankRecords.map((r) => [r.employee_id, r]));
    const interviewCountById = new Map<string, number>();
    const interviewCountByName = new Map<string, number>();
    for (const iv of interviews) {
      if (iv.interviewer_id) {
        interviewCountById.set(iv.interviewer_id, (interviewCountById.get(iv.interviewer_id) || 0) + 1);
      } else {
        const key = iv.interviewer_name.toLowerCase();
        interviewCountByName.set(key, (interviewCountByName.get(key) || 0) + 1);
      }
    }

    const sessionsByTrainer = new Map<string, number>();
    for (const tr of trainees) {
      for (const s of tr.sessions || []) {
        const key = (s.trainer_name || '').toLowerCase();
        if (key) sessionsByTrainer.set(key, (sessionsByTrainer.get(key) || 0) + 1);
      }
    }

    const entries: RosterEntry[] = [];
    for (const emp of allEmployees) {
      const explicit = rankMap.get(emp.id);
      const fromTitle = parseFTORankFromTitles(emp.titles);
      const leadsFtd = Array.isArray(emp.led_sub_departments) && emp.led_sub_departments.some((d) => d.toLowerCase() === 'ftd');
      const isFtdMember =
        Boolean(explicit) ||
        Boolean(fromTitle) ||
        leadsFtd ||
        Boolean(emp.cert_fto) ||
        (emp.sub_department || '').toLowerCase().includes('ftd');

      if (!isFtdMember) continue;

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

      const nameKey = emp.name.toLowerCase();
      const ivCount =
        (interviewCountById.get(emp.id) || 0) + (interviewCountByName.get(nameKey) || 0);
      const sessCount = Array.from(sessionsByTrainer.entries())
        .filter(([k]) => k.includes(nameKey))
        .reduce((acc, [, v]) => acc + v, 0);

      entries.push({
        employee: emp,
        rank: resolvedRank,
        rankSource,
        status: explicit?.status || 'Active',
        specialty: explicit?.specialty || null,
        notes: explicit?.notes || null,
        interviewsCount: ivCount,
        sessionsCount: sessCount,
      });
    }

    return entries.sort((a, b) => {
      const diff = FTO_RANK_ORDER[b.rank] - FTO_RANK_ORDER[a.rank];
      if (diff !== 0) return diff;
      return a.employee.name.localeCompare(b.employee.name);
    });
  }, [allEmployees, rankRecords, interviews, trainees]);

  const countsByRank = useMemo(() => {
    const map: Record<FTORank, number> = { FTH: 0, FTS: 0, FTI: 0, FTO: 0, FTT: 0 };
    roster.forEach((r) => {
      map[r.rank]++;
    });
    return map;
  }, [roster]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roster.filter((r) => {
      if (rankFilter !== 'All' && r.rank !== rankFilter) return false;
      if (!q) return true;
      return (
        r.employee.name.toLowerCase().includes(q) ||
        (r.employee.badge_number || '').toLowerCase().includes(q) ||
        (r.employee.titles || '').toLowerCase().includes(q) ||
        (r.specialty || '').toLowerCase().includes(q) ||
        r.rank.toLowerCase().includes(q)
      );
    });
  }, [roster, rankFilter, searchQuery]);

  const rankMap = useMemo(() => new Map(rankRecords.map((r) => [r.employee_id, r])), [rankRecords]);

  return (
    <div className="space-y-6">
      {/* 5-Rank Guide Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-400" />
            FTO Rank Hierarchy & Duties (FTH → FTT)
          </h2>
          <span className="text-xs text-slate-400">{roster.length} FTD Personnel</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {FTO_RANK_LIST.map((code) => {
            const meta = FTO_RANK_META[code];
            const isSelected = rankFilter === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setRankFilter((prev) => (prev === code ? 'All' : code))}
                className={`text-left rounded-2xl backdrop-blur-xl border p-4 shadow-xl transition-all space-y-2.5 ${
                  isSelected
                    ? 'bg-indigo-950/50 border-indigo-400/60'
                    : 'bg-slate-950/90 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded border text-xs font-extrabold ${meta.badgeClass}`}>
                    {meta.code}
                  </span>
                  <span className="text-lg font-extrabold text-white">{countsByRank[code]}</span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{meta.fullName}</h3>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{meta.summary}</p>
                </div>
                <div className="pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-300">
                  <p>
                    <strong className="text-cyan-300">Interview:</strong> {meta.interviewRole}
                  </p>
                  <p>
                    <strong className="text-emerald-300">Training:</strong> {meta.trainingRole}
                  </p>
                </div>
                <ul className="space-y-1 pt-1 border-t border-white/10">
                  {meta.permissions.map((perm) => (
                    <li key={perm} className="flex items-start gap-1.5 text-[10px] text-slate-400">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      </div>

      {/* Roster Toolbar */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search FTD officers by name, badge, rank, or specialty..."
            className="w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {rankFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setRankFilter('All')}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 text-slate-200 border border-white/10"
            >
              Clear Filter ({rankFilter})
            </button>
          )}
          {canManage && (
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

      {/* Live Roster Table */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900/90 border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3 font-bold">Officer</th>
                <th className="px-4 py-3 font-bold">Dept Rank</th>
                <th className="px-4 py-3 font-bold">FTO Rank</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold">Specialty / Titles</th>
                <th className="px-4 py-3 font-bold text-center">Interviews</th>
                <th className="px-4 py-3 font-bold text-center">Sessions</th>
                {canManage && <th className="px-4 py-3 font-bold text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((entry) => {
                const meta = FTO_RANK_META[entry.rank];
                return (
                  <tr key={entry.employee.id} className="hover:bg-white/5 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-bold text-white">{entry.employee.name}</p>
                      <p className="text-[11px] text-slate-400">{entry.employee.badge_number || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {entry.employee.rank || entry.employee.role}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded border text-xs font-bold ${meta.badgeClass}`}>
                          {entry.rank}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {entry.rankSource === 'assigned'
                            ? 'Assigned'
                            : entry.rankSource === 'title'
                              ? 'From title'
                              : 'Default'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                          entry.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : entry.status === 'On Leave'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : 'bg-slate-700/40 text-slate-300 border-white/10'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300 max-w-xs truncate">
                      {entry.specialty || entry.employee.titles || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-center text-cyan-300">
                      {entry.interviewsCount}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-center text-emerald-300">
                      {entry.sessionsCount}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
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
                          title="Edit FTO rank"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="px-4 py-12 text-center text-sm text-slate-400">
                    <Shield className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    No FTD officers match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editingTarget.open && (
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
