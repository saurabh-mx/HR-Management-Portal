import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Edit2,
  Plus,
  RotateCcw,
  Search,
  Square,
  Trash2,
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
  DEFAULT_INTERVIEW_QUESTIONS,
  FTO_RANK_LIST,
  FTO_RANK_META,
  INTERVIEW_FLOW_STEPS,
  QUESTION_CATEGORIES,
} from '../data/ftoContent';
import type { FTOGuideRecord } from '../types';

interface InterviewGuideTabProps {
  customGuides: FTOGuideRecord[];
  currentUserName: string;
  canEditGuides: boolean;
  dbReady: boolean;
  onGuideCreated: (row: FTOGuideRecord) => void;
  onGuideUpdated: (row: FTOGuideRecord) => void;
  onGuideDeleted: (id: string) => void;
}

interface QuestionFormProps {
  editing: FTOGuideRecord | null;
  currentUserName: string;
  onClose: () => void;
  onSaved: (row: FTOGuideRecord, mode: 'create' | 'edit') => void;
}

function QuestionFormDialog({ editing, currentUserName, onClose, onSaved }: QuestionFormProps) {
  const [category, setCategory] = useState(editing?.category || QUESTION_CATEGORIES[0]);
  const [title, setTitle] = useState(editing?.title || '');
  const [guidance, setGuidance] = useState(editing?.guidance || '');
  const [redFlags, setRedFlags] = useState(editing?.red_flags || '');
  const [minRank, setMinRank] = useState<FTORank>(editing?.min_rank || 'FTO');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !guidance.trim()) {
      setError('Question and expected answer guidance are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        const { data, error: updErr } = await supabase
          .from('fto_guides')
          .update({
            category,
            title: title.trim(),
            guidance: guidance.trim(),
            red_flags: redFlags.trim() || null,
            min_rank: minRank,
          })
          .eq('id', editing.id)
          .select()
          .single();
        if (updErr) {
          setError(updErr.message);
          return;
        }
        if (data) {
          logAuditAction('FTO_GUIDE_UPDATED', category, `Updated question: ${title.trim()}`, currentUserName);
          onSaved(data as FTOGuideRecord, 'edit');
        }
      } else {
        const { data, error: insErr } = await supabase
          .from('fto_guides')
          .insert([
            {
              kind: 'interview_question',
              category,
              title: title.trim(),
              guidance: guidance.trim(),
              red_flags: redFlags.trim() || null,
              min_rank: minRank,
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
          logAuditAction('FTO_GUIDE_CREATED', category, `Added interview question: ${title.trim()}`, currentUserName);
          onSaved(data as FTOGuideRecord, 'create');
        }
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-xl shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white">
            {editing ? 'Edit Interview Question' : 'Add Custom Interview Question'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Visible to all FTO ranks (FTT–FTH) inside the Interview Guide.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {QUESTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Recommended Rank
              </label>
              <select
                value={minRank}
                onChange={(e) => setMinRank(e.target.value as FTORank)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {FTO_RANK_LIST.map((r) => (
                  <option key={r} value={r}>
                    {r} — {FTO_RANK_META[r].fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Question to Ask *
            </label>
            <textarea
              required
              rows={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              What a Good Answer Covers *
            </label>
            <textarea
              required
              rows={3}
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Red Flags to Watch For
            </label>
            <textarea
              rows={2}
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
              {saving ? 'Saving...' : editing ? 'Update' : 'Add Question'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InterviewGuideTab({
  customGuides,
  currentUserName,
  canEditGuides,
  dbReady,
  onGuideCreated,
  onGuideUpdated,
  onGuideDeleted,
}: InterviewGuideTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [formState, setFormState] = useState<{ open: boolean; editing: FTOGuideRecord | null }>({
    open: false,
    editing: null,
  });

  const combinedQuestions = useMemo(() => {
    const custom = customGuides
      .filter((g) => g.kind === 'interview_question' && g.is_active)
      .map((g) => ({
        id: g.id,
        category: g.category,
        title: g.title,
        guidance: g.guidance,
        redFlags: g.red_flags || '',
        minRank: g.min_rank,
        customRow: g,
      }));
    const builtIn = DEFAULT_INTERVIEW_QUESTIONS.map((q) => ({
      ...q,
      customRow: null as FTOGuideRecord | null,
    }));
    return [...custom, ...builtIn];
  }, [customGuides]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedQuestions.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.guidance.toLowerCase().includes(q) ||
        item.redFlags.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [combinedQuestions, selectedCategory, searchQuery]);

  const askedCount = Object.values(checkedIds).filter(Boolean).length;

  const handleDeleteCustom = async (row: FTOGuideRecord) => {
    const { error } = await supabase.from('fto_guides').delete().eq('id', row.id);
    if (!error) {
      logAuditAction('FTO_GUIDE_DELETED', row.category, `Deleted question: ${row.title}`, currentUserName);
      onGuideDeleted(row.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* 5-Step Interview Flow */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-300">
          How to Conduct an Interview (5-Step Flow)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {INTERVIEW_FLOW_STEPS.map((s) => (
            <div
              key={s.step}
              className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold uppercase">
                  Step {s.step}
                </span>
                <span className="text-[11px] text-slate-400">{s.duration}</span>
              </div>
              <h3 className="text-sm font-bold text-white leading-snug">{s.title}</h3>
              <p className="text-xs text-slate-300 leading-relaxed">{s.goal}</p>
              <ul className="space-y-1 pt-1 border-t border-white/10 mt-auto">
                {s.tips.map((tip) => (
                  <li key={tip} className="text-[11px] text-slate-400 leading-snug">
                    • {tip}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Question Bank Toolbar */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 p-4 shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search interview questions, model answers, or red flags..."
              className="w-full rounded-xl border border-white/10 bg-slate-900 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
              Asked this session: {askedCount}/{combinedQuestions.length}
            </span>
            {askedCount > 0 && (
              <button
                type="button"
                onClick={() => setCheckedIds({})}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            {canEditGuides && (
              <button
                type="button"
                disabled={!dbReady}
                onClick={() => setFormState({ open: true, editing: null })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white border border-indigo-400/40"
                title={!dbReady ? 'Run supabase/fto_workplace.sql first' : 'Add custom interview question'}
              >
                <Plus className="w-4 h-4" />
                Add Question
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['All', ...QUESTION_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white border-indigo-400/60'
                  : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Questions List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((q) => {
          const isChecked = !!checkedIds[q.id];
          const rankMeta = FTO_RANK_META[q.minRank];
          return (
            <div
              key={q.id}
              className={`rounded-2xl backdrop-blur-xl border p-5 shadow-xl space-y-3 transition-all ${
                isChecked
                  ? 'bg-emerald-950/35 border-emerald-500/40'
                  : 'bg-slate-950/90 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setCheckedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                    className="text-slate-300 hover:text-emerald-300"
                    title="Tick off as asked during live interview"
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-white/10 text-[10px] font-bold uppercase tracking-wider">
                    {q.category}
                  </span>
                  <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${rankMeta.badgeClass}`}>
                    {q.minRank}+
                  </span>
                  {q.customRow && (
                    <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 text-[10px] font-bold uppercase">
                      Custom
                    </span>
                  )}
                </div>
                {canEditGuides && q.customRow && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFormState({ open: true, editing: q.customRow })}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
                      title="Edit custom question"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(q.customRow!)}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-600/80 text-slate-300 hover:text-white border border-white/10"
                      title="Delete custom question"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <h3 className="text-base font-bold text-white leading-snug">{q.title}</h3>

              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 flex gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong className="text-emerald-300">Good Answer: </strong>
                  {q.guidance}
                </p>
              </div>

              {q.redFlags && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 flex gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-200 leading-relaxed">
                    <strong className="text-rose-300">Red Flags: </strong>
                    {q.redFlags}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {formState.open && canEditGuides && (
        <QuestionFormDialog
          key={formState.editing ? `edit-q-${formState.editing.id}` : 'create-q'}
          editing={formState.editing}
          currentUserName={currentUserName}
          onClose={() => setFormState({ open: false, editing: null })}
          onSaved={(saved, mode) => {
            if (mode === 'edit') onGuideUpdated(saved);
            else onGuideCreated(saved);
          }}
        />
      )}
    </div>
  );
}
