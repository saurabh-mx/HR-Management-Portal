import { useEffect, useState } from 'react';
import { Award, CheckCircle2, XCircle, Search, Users, History, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/supabaseClient';
import { CATEGORY_META, type AcademyCategory, type QuizAttempt } from '../types';

interface ResultsTrackerProps {
  localAttempts: QuizAttempt[];
  canReviewAll: boolean;
}

function parseAuditAttempt(row: {
  id: string;
  created_at: string;
  target_employee?: string | null;
  details?: string | null;
}): QuizAttempt | null {
  const details = row.details || '';
  const match = details.match(
    /\[cat=([a-z_]+)\]\s+(\d+)\/(\d+)\s+\((\d+)%\)\s+(PASSED|FAILED)\s+in\s+(\d+)s/i
  );
  if (!match) return null;

  const target = row.target_employee || 'Unknown';
  const badgeMatch = target.match(/\(([^)]+)\)\s*$/);
  const badgeNumber = badgeMatch ? badgeMatch[1] : '—';
  const officerName = badgeMatch ? target.replace(/\s*\([^)]+\)\s*$/, '').trim() : target;

  return {
    id: row.id,
    officerName,
    badgeNumber,
    category: (match[1] as AcademyCategory) || 'all',
    score: Number(match[2]),
    total: Number(match[3]),
    percentage: Number(match[4]),
    passed: match[5].toUpperCase() === 'PASSED',
    durationSeconds: Number(match[6]),
    completedAt: row.created_at,
    source: 'audit_log',
  };
}

export function ResultsTracker({ localAttempts, canReviewAll }: ResultsTrackerProps) {
  const [departmentAttempts, setDepartmentAttempts] = useState<QuizAttempt[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'failed'>('all');

  useEffect(() => {
    if (!canReviewAll) return;
    let active = true;

    async function fetchDepartmentResults() {
      setLoadingLogs(true);
      const { data, error } = await supabase
        .from('audit_logs')
        .select('id, created_at, target_employee, details')
        .eq('action_type', 'ACADEMY_TEST_COMPLETED')
        .order('created_at', { ascending: false })
        .limit(150);

      if (!active) return;
      if (error) {
        console.warn('Could not load department academy results:', error.message);
        setDepartmentAttempts([]);
      } else {
        const parsed = (data || [])
          .map(parseAuditAttempt)
          .filter((item): item is QuizAttempt => item !== null);
        setDepartmentAttempts(parsed);
      }
      setLoadingLogs(false);
    }

    fetchDepartmentResults();
    return () => {
      active = false;
    };
  }, [canReviewAll]);

  const filterAttempts = (list: QuizAttempt[]) => {
    const q = search.trim().toLowerCase();
    return list.filter((a) => {
      if (statusFilter === 'passed' && !a.passed) return false;
      if (statusFilter === 'failed' && a.passed) return false;
      if (!q) return true;
      return (
        a.officerName.toLowerCase().includes(q) ||
        a.badgeNumber.toLowerCase().includes(q) ||
        (CATEGORY_META[a.category]?.label || '').toLowerCase().includes(q)
      );
    });
  };

  const renderTable = (rows: QuizAttempt[], showOfficer: boolean) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-500">
            {showOfficer && <th className="py-3 px-3">Cadet / Officer</th>}
            <th className="py-3 px-3">Subject</th>
            <th className="py-3 px-3">Score</th>
            <th className="py-3 px-3">Result</th>
            <th className="py-3 px-3">Duration</th>
            <th className="py-3 px-3 text-right">Date</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/50">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-white/5 transition-colors">
              {showOfficer && (
                <td className="py-3 px-3">
                  <div className="font-semibold text-white">{row.officerName}</div>
                  <div className="text-[11px] font-mono text-slate-500">{row.badgeNumber}</div>
                </td>
              )}
              <td className="py-3 px-3 text-slate-300 font-medium">
                {CATEGORY_META[row.category]?.label || row.category}
              </td>
              <td className="py-3 px-3 font-mono text-white">
                {row.score}/{row.total} ({row.percentage}%)
              </td>
              <td className="py-3 px-3">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    row.passed
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  }`}
                >
                  {row.passed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {row.passed ? 'Passed' : 'Retry'}
                </span>
              </td>
              <td className="py-3 px-3 font-mono text-xs text-slate-400">
                {Math.floor(row.durationSeconds / 60)}m {row.durationSeconds % 60}s
              </td>
              <td className="py-3 px-3 text-right text-xs text-slate-400 whitespace-nowrap">
                {new Date(row.completedAt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const visibleDeptAttempts = filterAttempts(departmentAttempts);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Personal Attempts */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-black uppercase tracking-widest text-white">
            Your Recent Attempts
          </h3>
        </div>
        {localAttempts.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 italic">
            You haven&apos;t completed any assessments yet. Pick a subject from the Practice &amp; Tests tab to begin!
          </div>
        ) : (
          renderTable(localAttempts, false)
        )}
      </div>

      {/* FTD / HR / High Command / Admin Evaluation Log */}
      {canReviewAll && (
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-black uppercase tracking-widest text-white">
                Cadet Evaluation Log (FTD / HR / HC / Admin)
              </h3>
            </div>
            <div className="flex gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search cadet or badge..."
                  className="rounded-xl bg-slate-900/80 border border-slate-800 pl-9 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/50"
                />
              </div>
              {(['all', 'passed', 'failed'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-colors ${
                    statusFilter === status
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {loadingLogs ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading department exam records...
            </div>
          ) : visibleDeptAttempts.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 italic flex flex-col items-center gap-2">
              <Award className="w-7 h-7 text-slate-700" />
              <span>No cadet exam records recorded yet.</span>
            </div>
          ) : (
            renderTable(visibleDeptAttempts, true)
          )}
        </div>
      )}
    </div>
  );
}
