import { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  CheckCircle2,
  Search,
  Sparkles,
} from 'lucide-react';
import { CATEGORY_META, type AcademyCategory, type StudyFlashcard } from '../types';

interface StudyDeckProps {
  cards: StudyFlashcard[];
  masteredIds: string[];
  onToggleMastered: (id: string) => void;
}

export function StudyDeck({ cards, masteredIds, onToggleMastered }: StudyDeckProps) {
  const [selectedCategory, setSelectedCategory] = useState<AcademyCategory>('all');
  const [search, setSearch] = useState('');
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((card) => {
      if (selectedCategory !== 'all' && card.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        card.front.toLowerCase().includes(q) ||
        card.back.toLowerCase().includes(q) ||
        card.badge.toLowerCase().includes(q)
      );
    });
  }, [cards, selectedCategory, search]);

  const safeIndex = filtered.length > 0 ? Math.min(index, filtered.length - 1) : 0;
  const activeCard = filtered[safeIndex];
  const isMastered = activeCard ? masteredIds.includes(activeCard.id) : false;
  const masteredInView = filtered.filter((c) => masteredIds.includes(c.id)).length;

  const handleCategoryChange = (cat: AcademyCategory) => {
    setSelectedCategory(cat);
    setIndex(0);
    setIsFlipped(false);
  };

  const goPrev = () => {
    setIsFlipped(false);
    setIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
  };

  const goNext = () => {
    setIsFlipped(false);
    setIndex((prev) => (prev + 1) % filtered.length);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Filter Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {(['all', 'sop', 'case_law', 'amendments', 'penal_code'] as AcademyCategory[]).map(
            (cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {CATEGORY_META[cat].shortLabel}
                </button>
              );
            }
          )}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setIndex(0);
              setIsFlipped(false);
            }}
            placeholder="Filter cards..."
            className="w-full rounded-xl bg-slate-900/80 border border-slate-800 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
      </div>

      {/* Mastery Progress */}
      <div className="glass-panel rounded-2xl px-5 py-3 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 text-xs text-slate-300 font-semibold">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>
            Mastered: <strong className="text-white">{masteredInView}</strong> / {filtered.length}
          </span>
        </div>
        <span className="text-[11px] text-slate-500">Click the card to reveal the answer</span>
      </div>

      {!activeCard ? (
        <div className="glass-panel rounded-3xl p-12 text-center text-slate-400 text-sm">
          No flashcards match your filter.
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Interactive Flip Card */}
          <button
            type="button"
            onClick={() => setIsFlipped((prev) => !prev)}
            className="w-full min-h-[290px] sm:min-h-[320px] glass-panel rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-5 border transition-all duration-300 hover:scale-[1.01] cursor-pointer relative overflow-hidden"
            style={{
              borderColor: isFlipped
                ? 'rgba(16, 185, 129, 0.45)'
                : `${CATEGORY_META[activeCard.category].color}44`,
            }}
          >
            <div className="absolute top-5 left-5 flex items-center gap-2">
              <span
                className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border"
                style={{
                  color: CATEGORY_META[activeCard.category].color,
                  borderColor: `${CATEGORY_META[activeCard.category].color}55`,
                  backgroundColor: `${CATEGORY_META[activeCard.category].color}18`,
                }}
              >
                {activeCard.badge}
              </span>
              {isMastered && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  Mastered
                </span>
              )}
            </div>
            <span className="absolute top-5 right-5 text-[11px] font-mono text-slate-500">
              {safeIndex + 1} / {filtered.length}
            </span>

            <p className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-500 pt-6">
              {isFlipped ? 'Official Rule / Definition' : 'Study Prompt'}
            </p>

            {isFlipped ? (
              <p className="text-base sm:text-lg text-slate-100 leading-relaxed whitespace-pre-wrap max-w-2xl">
                {activeCard.back}
              </p>
            ) : (
              <div className="space-y-3 max-w-2xl">
                <h3 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                  {activeCard.front}
                </h3>
                {activeCard.hint && (
                  <p className="text-xs text-slate-400 italic">Hint: {activeCard.hint}</p>
                )}
              </div>
            )}

            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-slate-400 pt-2">
              <RotateCw className="w-3.5 h-3.5" />
              {isFlipped ? 'Flip to prompt' : 'Flip to answer'}
            </span>
          </button>

          {/* Controls */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={goPrev}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold uppercase tracking-wider transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>

            <button
              type="button"
              onClick={() => onToggleMastered(activeCard.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
                isMastered
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-emerald-500/40'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isMastered ? 'Mastered' : 'Mark Mastered'}
            </button>

            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
