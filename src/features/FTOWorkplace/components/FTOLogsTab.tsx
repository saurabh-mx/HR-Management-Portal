import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { FTORank } from '@/auth/roles/roleMatrix';
import { FTO_RANK_META } from '../data/ftoContent';
import type { FTOAuditLogRecord } from '../types';

interface FTOLogsTabProps {
  logs: FTOAuditLogRecord[];
  logsReady: boolean;
  isLive: boolean;
  onRefresh: () => void;
}

const TABLE_LABELS: Record<string, string> = {
  fto_interviews: 'Interviews & Scores',
  fto_ranks: 'FTO Ranks & Status',
  fto_trainees: 'Trainees',
  fto_guides: 'Guides & Questions',
  fto_shadow_notes: 'Shadow Notes',
};

const ACTION_STYLES: Record<'INSERT' | 'UPDATE' | 'DELETE', string> = {
  INSERT: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  UPDATE: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  DELETE: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

function escapeCsvCell(raw: unknown): string {
  let str = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function getChangedKeys(
  oldData: Record<string, unknown> | null,
  newData: Record<string, unknown> | null,
): Array<{ key: string; before: unknown; after: unknown }> {
  const skip = new Set(['updated_at', 'created_at']);
  const keys = new Set([
    ...Object.keys(oldData || {}),
    ...Object.keys(newData || {}),
  ]);
  const diffs: Array<{ key: string; before: unknown; after: unknown }> = [];
  for (const key of keys) {
    if (skip.has(key)) continue;
    const before = oldData?.[key];
    const after = newData?.[key];
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      diffs.push({ key, before, after });
    }
  }
  return diffs;
}

function formatDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export function FTOLogsTab({ logs, logsReady, isLive, onRefresh }: FTOLogsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [tableFilter, setTableFilter] = useState<string>('All');
  const [actionFilter, setActionFilter] = useState<'All' | 'INSERT' | 'UPDATE' | 'DELETE'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const stats = useMemo(() => {
    let interviews = 0;
    let ranks = 0;
    let deletes = 0;
    for (const log of logs) {
      if (log.table_name === 'fto_interviews') interviews++;
      if (log.table_name === 'fto_ranks') ranks++;
      if (log.action === 'DELETE') deletes++;
    }
    return { total: logs.length, interviews, ranks, deletes };
  }, [logs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (tableFilter !== 'All' && log.table_name !== tableFilter) return false;
      if (actionFilter !== 'All' && log.action !== actionFilter) return false;
      if (!q) return true;
      return (
        log.actor_name.toLowerCase().includes(q) ||
        (log.actor_rank || '').toLowerCase().includes(q) ||
        (log.target_label || '').toLowerCase().includes(q) ||
        log.summary.toLowerCase().includes(q) ||
        log.table_name.toLowerCase().includes(q)
      );
    });
  }, [logs, tableFilter, actionFilter, searchQuery]);

  const handleExportCsv = () => {
    const headers = ['Time', 'Action', 'Section', 'Target', 'Actor', 'Actor Rank', 'Summary'];
    const rows = filtered.map((l) =>
      [
        l.created_at,
        l.action,
        TABLE_LABELS[l.table_name] || l.table_name,
        l.target_label || '',
        l.actor_name,
        l.actor_rank || '',
        l.summary,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sasp-fto-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Restricted Access Banner */}
      <div className="rounded-2xl bg-sky-950/50 backdrop-blur-xl border border-sky-400/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-100 shadow-lg">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-sky-300 shrink-0" />
          <p>
            <strong>Restricted Oversight Trail:</strong> Read-only audit log visible strictly to{' '}
            <strong>OVERWATCH</strong>, <strong>FTH</strong>, and <strong>Admin</strong>. Every interview score, edit, rank/status update, trainee change, and deletion is recorded automatically.
          </p>
        </div>
        {isLive && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Live Stream
          </span>
        )}
      </div>

      {!logsReady && (
        <div className="rounded-2xl bg-amber-950/80 border border-amber-500/40 p-4 flex items-start gap-3 text-xs text-amber-100 shadow-xl">
          <Database className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm text-amber-200">One-Time Logs Setup Required</p>
            <p>
              Run <code className="px-1.5 py-0.5 rounded bg-black/40 text-amber-200">supabase/fto_overwatch_logs.sql</code> in Supabase Dashboard → SQL Editor to activate the <strong>OVERWATCH</strong> role and automatic immutable FTO audit triggers.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Events', value: stats.total, color: 'text-white' },
          { label: 'Interview & Score Logs', value: stats.interviews, color: 'text-cyan-300' },
          { label: 'Rank & Status Logs', value: stats.ranks, color: 'text-amber-300' },
          { label: 'Deletions', value: stats.deletes, color: 'text-rose-300' },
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

      {/* Filters Toolbar */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search officer, candidate, rank, or change summary..."
            className="w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200"
          >
            <option value="All">All Sections</option>
            {Object.entries(TABLE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'All' | 'INSERT' | 'UPDATE' | 'DELETE')}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-200"
          >
            <option value="All">All Actions</option>
            <option value="INSERT">Created (INSERT)</option>
            <option value="UPDATE">Updated (UPDATE)</option>
            <option value="DELETE">Deleted (DELETE)</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/10"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-slate-200 border border-white/10"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Logs Feed */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-2">
            <ScrollText className="w-10 h-10 text-slate-500 mx-auto" />
            <p className="text-lg font-semibold text-white">No FTO audit logs yet</p>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              {logsReady
                ? 'Every interview score submission, edit, FTO rank/status update, trainee session, and deletion will appear here automatically.'
                : 'Run supabase/fto_overwatch_logs.sql in Supabase Dashboard to enable automatic FTO audit logging.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((log) => {
              const expanded = expandedId === log.id;
              const diffs = getChangedKeys(log.old_data, log.new_data);
              const rankMeta =
                log.actor_rank && log.actor_rank in FTO_RANK_META
                  ? FTO_RANK_META[log.actor_rank as FTORank]
                  : null;
              return (
                <div key={log.id} className="hover:bg-white/[0.03] transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedId((prev) => (prev === log.id ? null : log.id))}
                    className="w-full px-4 py-3.5 text-left flex flex-col md:flex-row md:items-center justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {expanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${ACTION_STYLES[log.action]}`}>
                            {log.action}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-200">
                            {TABLE_LABELS[log.table_name] || log.table_name}
                          </span>
                          {log.target_label && (
                            <span className="text-xs font-extrabold text-white truncate">
                              {log.target_label}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">{log.summary}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pl-6 md:pl-0 shrink-0 text-[11px] flex-wrap">
                      <span className="text-slate-200 font-semibold">{log.actor_name}</span>
                      {log.actor_rank && rankMeta && (
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${rankMeta.badgeClass}`}>
                          {log.actor_rank}
                        </span>
                      )}
                      <span className="text-slate-500">
                        {new Date(log.created_at).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </button>

                  {expanded && (
                    <div className="px-10 pb-4 space-y-2">
                      {diffs.length === 0 ? (
                        <p className="text-xs text-slate-500 italic">No field-level diff available.</p>
                      ) : (
                        <div className="rounded-xl bg-slate-900/90 border border-white/10 overflow-hidden divide-y divide-white/5">
                          {diffs.map((d) => (
                            <div key={d.key} className="grid grid-cols-1 md:grid-cols-3 gap-2 p-2.5 text-[11px]">
                              <span className="font-bold text-indigo-300 uppercase tracking-wider">
                                {d.key}
                              </span>
                              <div className="min-w-0">
                                <span className="text-[10px] uppercase text-rose-300 font-bold block">Before</span>
                                <pre className="text-slate-300 whitespace-pre-wrap break-words font-mono text-[10px]">
                                  {formatDiffValue(d.before)}
                                </pre>
                              </div>
                              <div className="min-w-0">
                                <span className="text-[10px] uppercase text-emerald-300 font-bold block">After</span>
                                <pre className="text-slate-200 whitespace-pre-wrap break-words font-mono text-[10px]">
                                  {formatDiffValue(d.after)}
                                </pre>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
