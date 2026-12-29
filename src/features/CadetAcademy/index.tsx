import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  ShieldAlert,
  BookOpen,
  Scale,
  FileText,
  Gavel,
  Sparkles,
  Play,
  Trophy,
  CheckCircle2,
  Layers,
  ClipboardCheck,
  ExternalLink,
  ArrowLeft,
  Lock,
  BookMarked,
  Radio,
  ListOrdered,
  PhoneCall,
} from 'lucide-react';
import { useAuth } from '@/auth/hooks/useAuth';
import { canAccessCadetAcademy, canReviewCadetTests, isFTDMember } from '@/auth/roles/roleMatrix';
import { supabase } from '@/lib/supabase/supabaseClient';
import { logAuditAction } from '@/lib/auditLogger';
import { getDepartmentColor, hexToRgba } from '@/styles/theme';
import {
  CATEGORY_META,
  PASS_THRESHOLD_PERCENT,
  type AcademyCategory,
  type AcademyQuestion,
  type PenalCodeRow,
  type QuizAttempt,
} from './types';
import {
  STATIC_FLASHCARDS,
  STATIC_QUESTIONS,
  buildQuizSession,
  generatePenalCodeFlashcards,
} from './data/questionBank';
import { QuizRunner } from './components/QuizRunner';
import { StudyDeck } from './components/StudyDeck';
import { ResultsTracker } from './components/ResultsTracker';
import { ShortFormsView } from './components/ShortFormsView';
import { TenCodesView } from './components/TenCodesView';
import { PrioritySequenceView } from './components/PrioritySequenceView';
import { RadioCallsView } from './components/RadioCallsView';

type AcademyTab = 'tests' | 'study' | 'short_forms' | 'ten_codes' | 'priority' | 'radio_calls' | 'results';

const CATEGORY_ICONS: Record<AcademyCategory, typeof GraduationCap> = {
  all: Sparkles,
  sop: ShieldAlert,
  case_law: Gavel,
  amendments: Scale,
  penal_code: FileText,
};

export default function CadetAcademy({ initialTab = 'tests' }: { initialTab?: AcademyTab }) {
  const { profile } = useAuth();
  const hasAccess = canAccessCadetAcademy(profile);
  const canReviewAll = canReviewCadetTests(profile);
  const deptColor = getDepartmentColor(profile?.department || '');

  const [activeTab, setActiveTab] = useState<AcademyTab>(initialTab);
  const [penalCodeRows, setPenalCodeRows] = useState<PenalCodeRow[]>([]);
  const [questionCount, setQuestionCount] = useState<number>(10);

  // Active quiz state
  const [activeQuizCategory, setActiveQuizCategory] = useState<AcademyCategory | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<AcademyQuestion[]>([]);
  const [quizSessionKey, setQuizSessionKey] = useState(0);

  const attemptsKey = `cadet_academy_attempts_${profile?.id || 'guest'}`;
  const masteredKey = `cadet_academy_mastered_${profile?.id || 'guest'}`;

  const [attempts, setAttempts] = useState<QuizAttempt[]>(() => {
    try {
      const saved = localStorage.getItem(attemptsKey);
      return saved ? (JSON.parse(saved) as QuizAttempt[]) : [];
    } catch {
      return [];
    }
  });
  const [masteredIds, setMasteredIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(masteredKey);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!hasAccess) return;
    let active = true;
    supabase
      .from('penal_code')
      .select('pc_number, offense, classification, sentence, fine, points, title_header, description')
      .order('pc_number', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.warn('Unable to load penal code for Cadet Academy:', error.message);
          return;
        }
        setPenalCodeRows((data || []) as PenalCodeRow[]);
      });
    return () => {
      active = false;
    };
  }, [hasAccess]);

  const allFlashcards = useMemo(() => {
    return [...STATIC_FLASHCARDS, ...generatePenalCodeFlashcards(penalCodeRows)];
  }, [penalCodeRows]);

  const availableCounts = useMemo(() => {
    const validPc = penalCodeRows.filter(
      (r) => r.offense?.trim() && r.description?.trim() && r.description.trim().length > 10
    ).length;
    const sop = STATIC_QUESTIONS.filter((q) => q.category === 'sop').length;
    const caseLaw = STATIC_QUESTIONS.filter((q) => q.category === 'case_law').length;
    const amendments = STATIC_QUESTIONS.filter((q) => q.category === 'amendments').length;
    const pcPool = validPc >= 4 ? Math.min(25, validPc) : 0;
    return {
      all: sop + caseLaw + amendments + pcPool,
      sop,
      case_law: caseLaw,
      amendments,
      penal_code: pcPool,
    };
  }, [penalCodeRows]);

  const bestScore = attempts.length > 0 ? Math.max(...attempts.map((a) => a.percentage)) : null;
  const passedCount = attempts.filter((a) => a.passed).length;

  const accessBadge = useMemo(() => {
    if (profile?.is_admin || (profile?.role || '').toLowerCase() === 'admin') {
      return { label: 'Admin Access', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' };
    }
    const roleLower = (profile?.role || '').toLowerCase();
    if (roleLower === 'high command' || roleLower === 'hr') {
      return { label: `${profile?.role} Reviewer`, cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
    }
    if (isFTDMember(profile)) {
      return { label: 'FTD Instructor', cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' };
    }
    return { label: 'Cadet / Student', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
  }, [profile]);

  if (!hasAccess) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full glass-panel rounded-3xl p-8 text-center space-y-5 border border-rose-500/30">
          <div className="w-14 h-14 rounded-2xl mx-auto bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black uppercase tracking-widest text-white">
              Access Restricted
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              The Cadet Academy &amp; Testing Hub is reserved for{' '}
              <strong className="text-slate-200">Students (Cadets), FTD, HR, High Command,</strong>{' '}
              and <strong className="text-slate-200">Admin</strong> personnel.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold uppercase tracking-widest transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const startQuiz = (category: AcademyCategory) => {
    const questions = buildQuizSession(category, questionCount, penalCodeRows);
    setActiveQuizCategory(category);
    setActiveQuestions(questions);
    setQuizSessionKey((prev) => prev + 1);
  };

  const handleToggleMastered = (id: string) => {
    setMasteredIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(masteredKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleQuizComplete = (result: {
    category: AcademyCategory;
    score: number;
    total: number;
    percentage: number;
    passed: boolean;
    durationSeconds: number;
  }) => {
    const attempt: QuizAttempt = {
      id: `${Date.now()}`,
      officerName: profile?.name || 'Unknown',
      badgeNumber: profile?.badge_number || '—',
      ...result,
      completedAt: new Date().toISOString(),
      source: 'local',
    };

    setAttempts((prev) => {
      const next = [attempt, ...prev].slice(0, 50);
      try {
        localStorage.setItem(attemptsKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });

    const targetLabel = `${profile?.name || 'Unknown'}${
      profile?.badge_number ? ` (${profile.badge_number})` : ''
    }`;
    const statusText = result.passed ? 'PASSED' : 'FAILED';
    void logAuditAction(
      'ACADEMY_TEST_COMPLETED',
      targetLabel,
      `[cat=${result.category}] ${result.score}/${result.total} (${result.percentage}%) ${statusText} in ${result.durationSeconds}s`,
      targetLabel
    );
  };

  if (activeQuizCategory) {
    return (
      <div className="p-4 sm:p-8 max-w-4xl mx-auto">
        <QuizRunner
          key={quizSessionKey}
          category={activeQuizCategory}
          questions={activeQuestions}
          onComplete={handleQuizComplete}
          onExit={() => {
            setActiveQuizCategory(null);
            setActiveQuestions([]);
          }}
          onRetake={() => startQuiz(activeQuizCategory)}
        />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-fade-in">
      {/* Hero Header */}
      <div
        className="glass-panel rounded-3xl p-6 sm:p-8 border relative overflow-hidden"
        style={{ borderColor: hexToRgba(deptColor, 0.3) }}
      >
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl pointer-events-none opacity-20"
          style={{ backgroundColor: deptColor }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${accessBadge.cls}`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                {accessBadge.label}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-slate-900/80 text-slate-400 border border-slate-800">
                Pass Mark: {PASS_THRESHOLD_PERCENT}%
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              Cadet Academy &amp; <span style={{ color: deptColor }}>Testing Hub</span>
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              Study official SASP documentation and test your mastery of SOP &amp; Engagement Rules,
              DOJ Case Law, Constitutional Amendments, and live Penal Code charges.
            </p>
          </div>

          <Link
            to="/documents"
            className="inline-flex items-center gap-2 self-start lg:self-center px-4 py-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold uppercase tracking-widest transition-colors shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            Open Reference Docs
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </Link>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 relative z-10">
          <div className="rounded-2xl bg-slate-950/60 border border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Attempts Taken
            </p>
            <p className="text-2xl font-black text-white mt-1">{attempts.length}</p>
          </div>
          <div className="rounded-2xl bg-slate-950/60 border border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Best Score
            </p>
            <p className="text-2xl font-black text-emerald-400 mt-1">
              {bestScore !== null ? `${bestScore}%` : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-950/60 border border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Tests Passed
            </p>
            <p className="text-2xl font-black text-white mt-1">{passedCount}</p>
          </div>
          <div className="rounded-2xl bg-slate-950/60 border border-white/5 p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              Cards Mastered
            </p>
            <p className="text-2xl font-black text-sky-400 mt-1">
              {masteredIds.length} <span className="text-xs text-slate-500">/ {allFlashcards.length}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex rounded-2xl bg-slate-950/70 border border-white/10 p-1.5 gap-1">
          {[
            { id: 'tests' as const, label: 'Practice & Tests', icon: ClipboardCheck },
            { id: 'study' as const, label: 'Study Flashcards', icon: Layers },
            { id: 'short_forms' as const, label: 'Short Forms', icon: BookMarked },
            { id: 'ten_codes' as const, label: '10-Codes', icon: Radio },
            { id: 'priority' as const, label: 'Priority Sequence', icon: ListOrdered },
            { id: 'radio_calls' as const, label: 'Radio Calls', icon: PhoneCall },
            { id: 'results' as const, label: canReviewAll ? 'Results & Cadet Log' : 'My Results', icon: Trophy },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                  active
                    ? 'bg-slate-800 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" style={{ color: active ? deptColor : undefined }} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'tests' && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="uppercase font-bold tracking-widest text-[10px]">Questions:</span>
            {[10, 15, 20].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setQuestionCount(num)}
                className={`px-3 py-1.5 rounded-xl font-bold border transition-colors ${
                  questionCount === num
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'tests' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {(['all', 'sop', 'case_law', 'amendments', 'penal_code'] as AcademyCategory[]).map(
            (cat) => {
              const meta = CATEGORY_META[cat];
              const Icon = CATEGORY_ICONS[cat];
              const poolSize = availableCounts[cat];
              const disabled = poolSize === 0;
              const bestForCat = attempts
                .filter((a) => a.category === cat)
                .reduce<number | null>((max, a) => (max === null || a.percentage > max ? a.percentage : max), null);

              return (
                <div
                  key={cat}
                  className={`glass-panel rounded-3xl p-6 flex flex-col justify-between gap-6 border transition-all duration-300 ${
                    cat === 'all' ? 'md:col-span-2 xl:col-span-1 border-emerald-500/30' : 'border-white/5 hover:border-white/15'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center border"
                        style={{
                          backgroundColor: hexToRgba(meta.color, 0.15),
                          borderColor: hexToRgba(meta.color, 0.35),
                          color: meta.color,
                        }}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-slate-900/90 border border-slate-800 text-slate-400">
                        {disabled ? 'Sync Needed' : `${poolSize} Qs`}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-lg font-black text-white">{meta.label}</h3>
                      <p className="text-xs text-slate-400 leading-relaxed">{meta.description}</p>
                    </div>

                    {bestForCat !== null && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Best Score: {bestForCat}%
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => startQuiz(cat)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: disabled ? 'rgba(51,65,85,0.5)' : hexToRgba(meta.color, 0.2),
                      color: disabled ? '#94a3b8' : meta.color,
                      border: `1px solid ${disabled ? 'rgba(71,85,105,0.4)' : hexToRgba(meta.color, 0.45)}`,
                    }}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {disabled
                      ? 'Penal Code Not Synced'
                      : `Start ${Math.min(questionCount, poolSize)}-Question Test`}
                  </button>
                </div>
              );
            }
          )}
        </div>
      )}

      {activeTab === 'study' && (
        <StudyDeck
          cards={allFlashcards}
          masteredIds={masteredIds}
          onToggleMastered={handleToggleMastered}
        />
      )}

      {activeTab === 'short_forms' && <ShortFormsView />}

      {activeTab === 'ten_codes' && <TenCodesView />}

      {activeTab === 'priority' && <PrioritySequenceView />}

      {activeTab === 'radio_calls' && <RadioCallsView />}

      {activeTab === 'results' && (
        <ResultsTracker localAttempts={attempts} canReviewAll={canReviewAll} />
      )}
    </div>
  );
}
