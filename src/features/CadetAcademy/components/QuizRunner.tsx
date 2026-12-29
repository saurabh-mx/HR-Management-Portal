import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Award,
  Clock,
  BookOpen,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import {
  CATEGORY_META,
  PASS_THRESHOLD_PERCENT,
  type AcademyCategory,
  type AcademyQuestion,
} from '../types';

interface QuizRunnerProps {
  category: AcademyCategory;
  questions: AcademyQuestion[];
  onComplete: (result: {
    category: AcademyCategory;
    score: number;
    total: number;
    percentage: number;
    passed: boolean;
    durationSeconds: number;
  }) => void;
  onExit: () => void;
  onRetake: () => void;
}

export function QuizRunner({ category, questions, onComplete, onExit, onRetake }: QuizRunnerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Array<number | null>>(() =>
    Array.from({ length: questions.length }, () => null)
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => setElapsedSeconds((prev) => prev + 1), 1000);
    return () => clearInterval(timer);
  }, [finished]);

  const currentQuestion = questions[currentIndex];
  const selectedOption = answers[currentIndex];
  const isAnswered = selectedOption !== null;
  const meta = CATEGORY_META[category];

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleSelect = (optionIdx: number) => {
    if (isAnswered) return;
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIndex] = optionIdx;
      return next;
    });
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    const score = questions.reduce(
      (sum, q, idx) => sum + (answers[idx] === q.correctIndex ? 1 : 0),
      0
    );
    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const passed = percentage >= PASS_THRESHOLD_PERCENT;

    setFinished(true);
    onComplete({
      category,
      score,
      total,
      percentage,
      passed,
      durationSeconds: elapsedSeconds,
    });
  };

  if (!currentQuestion && !finished) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
        <p className="text-slate-300 text-sm">
          No questions available for this topic right now. Sync the Penal Code or pick another subject.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold uppercase tracking-widest transition-colors"
        >
          Back to Academy Hub
        </button>
      </div>
    );
  }

  if (finished) {
    const score = questions.reduce(
      (sum, q, idx) => sum + (answers[idx] === q.correctIndex ? 1 : 0),
      0
    );
    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const passed = percentage >= PASS_THRESHOLD_PERCENT;
    const missed = questions
      .map((q, idx) => ({ q, chosen: answers[idx] }))
      .filter(({ q, chosen }) => chosen !== q.correctIndex);

    return (
      <div className="space-y-6 animate-fade-in">
        <div
          className={`glass-panel rounded-3xl p-8 text-center border ${
            passed ? 'border-emerald-500/40' : 'border-rose-500/40'
          }`}
        >
          <div
            className={`w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center border ${
              passed
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
            }`}
          >
            {passed ? <Award className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
          </div>
          <p
            className={`text-xs font-black uppercase tracking-[0.2em] mb-2 ${
              passed ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {passed ? 'Assessment Passed' : 'Review Recommended'}
          </p>
          <h2 className="text-4xl font-black text-white mb-2">
            {score} / {total}{' '}
            <span className={passed ? 'text-emerald-400' : 'text-rose-400'}>({percentage}%)</span>
          </h2>
          <p className="text-sm text-slate-400 mb-6">
            {meta.label} • Pass mark: {PASS_THRESHOLD_PERCENT}% • Completed in{' '}
            <span className="font-mono text-slate-200">{formatTime(elapsedSeconds)}</span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRetake}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-widest transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              New Randomized Attempt
            </button>
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-widest transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Hub
            </button>
          </div>
        </div>

        {missed.length > 0 && (
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-rose-400 flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Review Missed Questions ({missed.length})
            </h3>
            <div className="space-y-4">
              {missed.map(({ q, chosen }) => (
                <div
                  key={q.id}
                  className="rounded-2xl bg-slate-950/60 border border-slate-800/80 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {q.badge}
                    </span>
                    <span className="text-[10px] text-slate-500">{q.source}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{q.question}</p>
                  <div className="text-xs space-y-1">
                    <p className="text-rose-400">
                      Your answer: {chosen !== null ? q.options[chosen] : 'No answer'}
                    </p>
                    <p className="text-emerald-400 font-semibold">
                      Correct answer: {q.options[q.correctIndex]}
                    </p>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed pt-1 border-t border-slate-800/60">
                    {q.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const progress = Math.round(((currentIndex + (isAnswered ? 1 : 0)) / questions.length) * 100);
  const categoryMeta = CATEGORY_META[currentQuestion.category];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Status Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Exit quiz"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs font-black uppercase tracking-widest text-white">{meta.label}</p>
            <p className="text-[11px] text-slate-400">
              Question {currentIndex + 1} of {questions.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-slate-300 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-slate-800">
          <Clock className="w-3.5 h-3.5 text-emerald-400" />
          {formatTime(elapsedSeconds)}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-slate-900/80 overflow-hidden border border-slate-800/70">
        <div
          className="h-full transition-all duration-300 rounded-full"
          style={{ width: `${progress}%`, backgroundColor: meta.color }}
        />
      </div>

      {/* Question Card */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span
            className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border"
            style={{
              color: categoryMeta.color,
              borderColor: `${categoryMeta.color}55`,
              backgroundColor: `${categoryMeta.color}18`,
            }}
          >
            {categoryMeta.shortLabel} • {currentQuestion.badge}
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            Source: {currentQuestion.source}
          </span>
        </div>

        <h3 className="text-lg sm:text-xl font-bold text-white leading-snug whitespace-pre-line">
          {currentQuestion.question}
        </h3>

        <div className="space-y-3">
          {currentQuestion.options.map((option, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrect = idx === currentQuestion.correctIndex;
            let stateClasses =
              'bg-slate-900/70 border-slate-800 text-slate-200 hover:border-slate-600 hover:bg-slate-800/70 cursor-pointer';

            if (isAnswered) {
              if (isCorrect) {
                stateClasses = 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200';
              } else if (isSelected && !isCorrect) {
                stateClasses = 'bg-rose-500/15 border-rose-500/50 text-rose-200';
              } else {
                stateClasses = 'bg-slate-900/40 border-slate-800/60 text-slate-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelect(idx)}
                className={`w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-4 transition-all duration-200 ${stateClasses}`}
              >
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-lg bg-slate-950/60 border border-white/10 text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="text-sm font-medium leading-relaxed">{option}</span>
                </div>
                {isAnswered && isCorrect && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                )}
                {isAnswered && isSelected && !isCorrect && (
                  <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Explanation after answering */}
        {isAnswered && (
          <div
            className={`rounded-2xl p-4 border space-y-1.5 animate-fade-in ${
              selectedOption === currentQuestion.correctIndex
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-rose-500/10 border-rose-500/30'
            }`}
          >
            <p
              className={`text-xs font-black uppercase tracking-widest ${
                selectedOption === currentQuestion.correctIndex
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {selectedOption === currentQuestion.correctIndex ? 'Correct!' : 'Incorrect'}
            </p>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              {currentQuestion.explanation}
            </p>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={!isAnswered}
            onClick={handleNext}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-xs uppercase tracking-widest transition-all"
          >
            {currentIndex + 1 < questions.length ? 'Next Question' : 'View Final Score'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
