import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Briefcase,
  ClipboardList,
  Database,
  GraduationCap,
  Lock,
  ScrollText,
} from 'lucide-react';
import { useAuth } from '@/auth/hooks/useAuth';
import {
  canAccessFTOWorkplace,
  canEditFTOGuides,
  canEditFTORoster,
  canEnrollFTOTrainee,
  canLogFTORecords,
  canManageFTO,
  canViewFTOLogs,
  resolveUserFTORank,
  type FTORank,
} from '@/auth/roles/roleMatrix';
import { supabase } from '@/lib/supabase/supabaseClient';
import { FTO_RANK_META } from './data/ftoContent';
import type {
  FTOAuditLogRecord,
  FTOGuideRecord,
  FTOInterviewRecord,
  FTORankRecord,
  FTOShadowNoteRecord,
  FTOTraineeRecord,
  RosterEmployeeRow,
  WorkplaceTab,
} from './types';
import { isMissingTableError } from './utils/candidates';
import { InterviewSheetTab } from './components/InterviewSheetTab';
import { InterviewGuideTab } from './components/InterviewGuideTab';
import { TrainingHubTab } from './components/TrainingHubTab';
import { FTORosterRanksTab } from './components/FTORosterRanksTab';
import { FTOLogsTab } from './components/FTOLogsTab';

const TAB_ROUTES: Record<WorkplaceTab, string> = {
  interviews: '/fto-workplace',
  guide: '/fto-workplace/guide',
  training: '/fto-workplace/training',
  ranks: '/fto-workplace/ranks',
  logs: '/fto-workplace/logs',
};

function getTabFromPath(pathname: string): WorkplaceTab {
  if (pathname.startsWith('/fto-workplace/guide')) return 'guide';
  if (pathname.startsWith('/fto-workplace/training')) return 'training';
  if (pathname.startsWith('/fto-workplace/ranks')) return 'ranks';
  if (pathname.startsWith('/fto-workplace/logs')) return 'logs';
  return 'interviews';
}

export default function FTOWorkplace() {
  const { profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = getTabFromPath(location.pathname);

  const [allEmployees, setAllEmployees] = useState<RosterEmployeeRow[]>([]);
  const [rankRecords, setRankRecords] = useState<FTORankRecord[]>([]);
  const [interviews, setInterviews] = useState<FTOInterviewRecord[]>([]);
  const [trainees, setTrainees] = useState<FTOTraineeRecord[]>([]);
  const [guides, setGuides] = useState<FTOGuideRecord[]>([]);
  const [shadowNotes, setShadowNotes] = useState<FTOShadowNoteRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<FTOAuditLogRecord[]>([]);
  const [logsReady, setLogsReady] = useState(false);

  const [missingTables, setMissingTables] = useState<string[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [isRealtimeLive, setIsRealtimeLive] = useState(false);
  const [isLogsLive, setIsLogsLive] = useState(false);

  const myRankRecord = useMemo(
    () => rankRecords.find((r) => r.employee_id === profile?.id) || null,
    [rankRecords, profile?.id],
  );

  const effectiveRank = resolveUserFTORank(
    profile,
    myRankRecord?.fto_rank || null,
    myRankRecord?.status || null,
    myRankRecord?.is_overwatcher || null,
  );
  const hasAccess = canAccessFTOWorkplace(
    profile,
    myRankRecord?.fto_rank || null,
    myRankRecord?.status || null,
    myRankRecord?.is_overwatcher || null,
  );
  const displayRank: FTORank = effectiveRank || 'FTH';
  const canLog = canLogFTORecords(effectiveRank, profile);
  const canEditGuides = canEditFTOGuides(profile, effectiveRank);
  const canManage = canManageFTO(effectiveRank, profile);
  const canEnroll = canEnrollFTOTrainee(profile, effectiveRank);
  const canEditRoster = canEditFTORoster(profile, effectiveRank);
  const canSeeLogs = canViewFTOLogs(profile, effectiveRank);
  const dbReady = missingTables.length === 0;

  const currentUserName = profile
    ? `${profile.name}${profile.badge_number ? ` (${profile.badge_number})` : ''}`
    : 'Officer';

  useEffect(() => {
    let active = true;

    async function loadWorkplaceData() {
      setLoadingData(true);
      setLoadError(null);
      const missing: string[] = [];

      const [empRes, rankRes, ivRes, trRes, guideRes, noteRes] = await Promise.all([
        supabase
          .from('employees')
          .select('id, name, badge_number, role, rank, department, sub_department, led_sub_departments, titles, cert_fto, is_admin, status, discord_tag, citizen_id')
          .order('name', { ascending: true }),
        supabase.from('fto_ranks').select('*'),
        supabase.from('fto_interviews').select('*').order('interview_date', { ascending: false }),
        supabase.from('fto_trainees').select('*').order('updated_at', { ascending: false }),
        supabase.from('fto_guides').select('*').order('sort_order', { ascending: true }),
        supabase.from('fto_shadow_notes').select('*').order('created_at', { ascending: false }),
      ]);

      if (!active) return;

      if (empRes.data) setAllEmployees(empRes.data as RosterEmployeeRow[]);

      const checks: Array<{ name: string; res: { data: unknown; error: { code?: string; message?: string } | null } }> = [
        { name: 'fto_ranks', res: rankRes },
        { name: 'fto_interviews', res: ivRes },
        { name: 'fto_trainees', res: trRes },
        { name: 'fto_guides', res: guideRes },
        { name: 'fto_shadow_notes', res: noteRes },
      ];

      const fatalErrors: string[] = [];
      for (const c of checks) {
        if (c.res.error) {
          if (isMissingTableError(c.res.error)) {
            missing.push(c.name);
          } else {
            fatalErrors.push(`${c.name}: ${c.res.error.message || 'error'}`);
          }
        }
      }

      if (!rankRes.error && rankRes.data) setRankRecords(rankRes.data as FTORankRecord[]);
      if (!ivRes.error && ivRes.data) setInterviews(ivRes.data as FTOInterviewRecord[]);
      if (!trRes.error && trRes.data) setTrainees(trRes.data as FTOTraineeRecord[]);
      if (!guideRes.error && guideRes.data) setGuides(guideRes.data as FTOGuideRecord[]);
      if (!noteRes.error && noteRes.data) setShadowNotes(noteRes.data as FTOShadowNoteRecord[]);

      setMissingTables(missing);
      if (fatalErrors.length > 0) {
        setLoadError(fatalErrors.join(' | '));
      }
      setLoadingData(false);
    }

    loadWorkplaceData();
    return () => {
      active = false;
    };
  }, [profile?.id]);

  // Realtime sync: when any FTO logs/updates a score, refresh all open browsers instantly
  useEffect(() => {
    if (!dbReady || !hasAccess) return;
    const channel = supabase
      .channel('fto_interviews_live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'fto_interviews' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const incoming = payload.new as FTOInterviewRecord;
            setInterviews((prev) => {
              if (prev.some((x) => x.id === incoming.id)) {
                return prev.map((x) => (x.id === incoming.id ? incoming : x));
              }
              return [incoming, ...prev];
            });
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const incoming = payload.new as FTOInterviewRecord;
            setInterviews((prev) => prev.map((x) => (x.id === incoming.id ? incoming : x)));
          } else if (payload.eventType === 'DELETE' && payload.old) {
            const oldId = (payload.old as { id?: string }).id;
            if (oldId) {
              setInterviews((prev) => prev.filter((x) => x.id !== oldId));
            }
          }
        },
      )
      .subscribe((status) => {
        setIsRealtimeLive(status === 'SUBSCRIBED');
      });

    return () => {
      setIsRealtimeLive(false);
      supabase.removeChannel(channel);
    };
  }, [dbReady, hasAccess]);

  const fetchAuditLogs = useMemo(
    () => async () => {
      if (!canSeeLogs) return;
      const { data, error } = await supabase
        .from('fto_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300);
      if (error) {
        if (isMissingTableError(error)) {
          setLogsReady(false);
        }
        return;
      }
      setLogsReady(true);
      if (data) setAuditLogs(data as FTOAuditLogRecord[]);
    },
    [canSeeLogs],
  );

  useEffect(() => {
    if (!canSeeLogs) return;
    let cancelled = false;
    supabase
      .from('fto_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          if (isMissingTableError(error)) setLogsReady(false);
          return;
        }
        setLogsReady(true);
        if (data) setAuditLogs(data as FTOAuditLogRecord[]);
      });

    const channel = supabase
      .channel('fto_audit_logs_live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'fto_audit_logs' },
        (payload) => {
          if (payload.new) {
            const incoming = payload.new as FTOAuditLogRecord;
            setLogsReady(true);
            setAuditLogs((prev) =>
              prev.some((x) => x.id === incoming.id) ? prev : [incoming, ...prev].slice(0, 300),
            );
          }
        },
      )
      .subscribe((status) => {
        setIsLogsLive(status === 'SUBSCRIBED');
      });

    return () => {
      cancelled = true;
      setIsLogsLive(false);
      supabase.removeChannel(channel);
    };
  }, [canSeeLogs]);

  if (!hasAccess) {
    return (
      <div className="p-8 min-h-[70vh] flex items-center justify-center">
        <div className="max-w-md w-full rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-white/10 p-8 text-center shadow-2xl space-y-4">
          <div className="w-14 h-14 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7 text-rose-400" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">FTO Access Restricted</h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            The FTO Workplace is restricted strictly to FTO department ranks (<strong className="text-slate-200">FTT, FTO, FTI, FTS, FTH, OVERWATCH</strong>), <strong className="text-slate-200">High Command</strong>, <strong className="text-slate-200">HR</strong>, and <strong className="text-slate-200">Admins</strong>.
          </p>
        </div>
      </div>
    );
  }

  const rankMeta = FTO_RANK_META[displayRank];
  const permissionSummary = canSeeLogs
    ? 'Full FTO Workplace Access (incl. FTO Logs & Roster)'
    : canManage
      ? 'Full Access except FTO Logs (Roster, Enroll, Guides & Approvals)'
      : canLog
        ? 'Log Interviews, Add Scores & Training Sessions (View-only Roster)'
        : 'View-Only (Scores, Roster, Interview & Training Guides)';

  const tabs: Array<{ id: WorkplaceTab; label: string; icon: typeof ClipboardList; badge?: number }> = [
    { id: 'interviews', label: 'Interview Sheet', icon: ClipboardList, badge: interviews.length },
    { id: 'guide', label: 'Interview Guide', icon: BookOpen },
    { id: 'training', label: 'Training Hub', icon: GraduationCap, badge: trainees.length },
    { id: 'ranks', label: 'FTO Ranks & Roster', icon: Award },
    ...(canSeeLogs
      ? [{ id: 'logs' as WorkplaceTab, label: 'FTO Logs', icon: ScrollText, badge: logsReady ? auditLogs.length : undefined }]
      : []),
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 min-h-full">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white flex items-center gap-3.5">
            <div className="p-2.5 bg-slate-900/80 rounded-xl border border-white/10 shadow-inner">
              <Briefcase className="w-7 h-7 text-indigo-400" />
            </div>
            <span>
              FTO <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">Workplace</span>
            </span>
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            Rank-structured workspace for interviews, repeat-candidate tracking, new-joiner training guides, and FTD evaluations.
          </p>
        </div>

        {/* Active Rank Badge */}
        <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 px-4 py-3 shadow-xl flex items-center gap-3 shrink-0">
          <span className={`px-3 py-1 rounded-lg border text-sm font-extrabold ${rankMeta.badgeClass}`}>
            {rankMeta.code}
          </span>
          <div>
            <p className="text-xs font-bold text-white">{rankMeta.fullName}</p>
            <p className="text-[11px] text-slate-400">{permissionSummary}</p>
          </div>
        </div>
      </div>

      {/* Database Setup Banner (if SQL not run yet) */}
      {missingTables.length > 0 && (
        <div className="rounded-2xl bg-amber-950/80 backdrop-blur-xl border border-amber-500/40 p-4 shadow-xl flex items-start gap-3">
          <Database className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-100 space-y-1">
            <p className="font-bold text-sm text-amber-200">One-Time Database Setup Required</p>
            <p className="leading-relaxed">
              Run <code className="px-1.5 py-0.5 rounded bg-black/40 text-amber-200">supabase/fto_workplace.sql</code> in your Supabase Dashboard → SQL Editor to enable saving for:{' '}
              <span className="font-semibold">{missingTables.join(', ')}</span>. Built-in Interview Guides, How-to-Train Phases, Rank Hierarchy, and the live FTD Roster are already active below.
            </p>
          </div>
        </div>
      )}

      {loadError && (
        <div className="rounded-2xl bg-rose-950/75 border border-rose-500/40 p-4 flex items-start gap-3 text-xs text-rose-100">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div>
            <p className="font-bold">Database Error</p>
            <p>{loadError}</p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(TAB_ROUTES[tab.id])}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-400/60 shadow-lg'
                  : 'bg-slate-950/90 text-slate-300 border-white/10 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loading Indicator */}
      {loadingData ? (
        <div className="rounded-2xl bg-slate-950/90 border border-white/10 p-12 text-center text-sm text-slate-300">
          Loading FTO Workplace...
        </div>
      ) : (
        <>
          {activeTab === 'interviews' && (
            <InterviewSheetTab
              interviews={interviews}
              shadowNotes={shadowNotes}
              allEmployees={allEmployees}
              rankRecords={rankRecords}
              currentUserId={profile?.id || null}
              currentUserName={currentUserName}
              currentFTORank={displayRank}
              canLog={canLog}
              canManage={canManage}
              dbReady={dbReady}
              isRealtimeLive={isRealtimeLive}
              onInterviewCreated={(row) => setInterviews((prev) => [row, ...prev])}
              onInterviewUpdated={(row) =>
                setInterviews((prev) => prev.map((x) => (x.id === row.id ? row : x)))
              }
              onInterviewDeleted={(id) =>
                setInterviews((prev) => prev.filter((x) => x.id !== id))
              }
              onShadowNoteCreated={(note) => setShadowNotes((prev) => [note, ...prev])}
              onShadowNoteDeleted={(id) =>
                setShadowNotes((prev) => prev.filter((x) => x.id !== id))
              }
            />
          )}

          {activeTab === 'guide' && (
            <InterviewGuideTab
              customGuides={guides}
              currentUserName={currentUserName}
              canEditGuides={canEditGuides}
              dbReady={dbReady}
              onGuideCreated={(row) => setGuides((prev) => [row, ...prev])}
              onGuideUpdated={(row) =>
                setGuides((prev) => prev.map((x) => (x.id === row.id ? row : x)))
              }
              onGuideDeleted={(id) => setGuides((prev) => prev.filter((x) => x.id !== id))}
            />
          )}

          {activeTab === 'training' && (
            <TrainingHubTab
              trainees={trainees}
              customGuides={guides}
              shadowNotes={shadowNotes}
              allEmployees={allEmployees}
              currentUserId={profile?.id || null}
              currentUserName={currentUserName}
              currentFTORank={displayRank}
              canLog={canLog}
              canEditGuides={canEditGuides}
              canEnroll={canEnroll}
              canManage={canManage}
              dbReady={dbReady}
              onTraineeCreated={(row) => setTrainees((prev) => [row, ...prev])}
              onTraineeUpdated={(row) =>
                setTrainees((prev) => prev.map((x) => (x.id === row.id ? row : x)))
              }
              onTraineeDeleted={(id) =>
                setTrainees((prev) => prev.filter((x) => x.id !== id))
              }
              onGuideCreated={(row) => setGuides((prev) => [row, ...prev])}
              onGuideDeleted={(id) => setGuides((prev) => prev.filter((x) => x.id !== id))}
              onShadowNoteCreated={(note) => setShadowNotes((prev) => [note, ...prev])}
              onShadowNoteDeleted={(id) =>
                setShadowNotes((prev) => prev.filter((x) => x.id !== id))
              }
            />
          )}

          {activeTab === 'ranks' && (
            <FTORosterRanksTab
              allEmployees={allEmployees}
              rankRecords={rankRecords}
              interviews={interviews}
              trainees={trainees}
              shadowNotes={shadowNotes}
              currentUserId={profile?.id || null}
              currentUserName={currentUserName}
              canEditRoster={canEditRoster}
              dbReady={dbReady}
              onRankSaved={(saved) =>
                setRankRecords((prev) => {
                  const idx = prev.findIndex((x) => x.employee_id === saved.employee_id);
                  if (idx >= 0) {
                    const next = [...prev];
                    next[idx] = saved;
                    return next;
                  }
                  return [...prev, saved];
                })
              }
            />
          )}
          {activeTab === 'logs' && (
            canSeeLogs ? (
              <FTOLogsTab
                logs={auditLogs}
                logsReady={logsReady}
                isLive={isLogsLive}
                onRefresh={fetchAuditLogs}
              />
            ) : (
              <div className="rounded-2xl bg-slate-950/95 border border-white/10 p-10 text-center space-y-3 shadow-xl">
                <Lock className="w-8 h-8 text-rose-400 mx-auto" />
                <h2 className="text-xl font-bold text-white">Restricted to OVERWATCH, FTH &amp; Admin</h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  FTO Logs are only accessible to OVERWATCH, Field Training Head (FTH), and Administrators.
                </p>
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
