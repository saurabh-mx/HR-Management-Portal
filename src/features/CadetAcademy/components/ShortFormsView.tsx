import { useState, useMemo } from 'react';
import { Search, Eye, EyeOff, BookMarked } from 'lucide-react';
import {
  SHORT_FORMS,
  SHORT_FORM_CATEGORIES,
  type ShortFormCategory,
} from '../data/shortForms';

export function ShortFormsView() {
  const [selectedCategory, setSelectedCategory] = useState<ShortFormCategory>('all');
  const [search, setSearch] = useState('');
  const [quizMode, setQuizMode] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SHORT_FORMS.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        entry.abbr.toLowerCase().includes(q) ||
        entry.fullForm.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, search]);

  const toggleReveal = (abbr: string) => {
    setRevealed((prev) => ({ ...prev, [abbr]: !prev[abbr] }));
  };

  const handleToggleQuizMode = () => {
    setQuizMode((prev) => !prev);
    setRevealed({});
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Controls */}
      <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-black uppercase tracking-widest text-white flex items-center gap-2">
              <BookMarked className="w-4 h-4 text-sky-400" />
              Short Forms &amp; Abbreviations
            </h2>
            <p className="text-xs text-slate-400">
              Quick reference of {SHORT_FORMS.length} official SASP departments, divisions, HR terms, and field/legal abbreviations.
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleQuizMode}
            className={`inline-flex items-center gap-2 self-start md:self-center px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
              quizMode
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-sky-500/40'
            }`}
          >
            {quizMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {quizMode ? 'Show All Meanings' : 'Self-Test (Hide Meanings)'}
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {(Object.keys(SHORT_FORM_CATEGORIES) as ShortFormCategory[]).map((cat) => {
              const meta = SHORT_FORM_CATEGORIES[cat];
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider border transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: `${meta.color}25`,
                          color: meta.color,
                          borderColor: `${meta.color}66`,
                        }
                      : {
                          backgroundColor: 'rgba(15, 23, 42, 0.6)',
                          color: '#94a3b8',
                          borderColor: 'rgba(51, 65, 85, 0.6)',
                        }
                  }
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search abbreviation or meaning..."
              className="w-full rounded-xl bg-slate-900/80 border border-slate-800 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500/50"
            />
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-12 text-center text-sm text-slate-300">
          No short forms match your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((entry) => {
            const meta = SHORT_FORM_CATEGORIES[entry.category];
            const isHidden = quizMode && !revealed[entry.abbr];

            return (
              <div
                key={entry.abbr}
                onClick={quizMode ? () => toggleReveal(entry.abbr) : undefined}
                className={`bg-slate-950/90 backdrop-blur-xl rounded-2xl p-5 border border-white/10 shadow-xl transition-all duration-200 flex flex-col gap-3 ${
                  quizMode ? 'cursor-pointer hover:border-amber-500/50' : 'hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="text-xl font-black tracking-wider font-mono"
                    style={{ color: meta.color }}
                  >
                    {entry.abbr}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border shrink-0"
                    style={{
                      color: meta.color,
                      borderColor: `${meta.color}44`,
                      backgroundColor: `${meta.color}18`,
                    }}
                  >
                    {meta.label.split(' ')[0]}
                  </span>
                </div>

                {isHidden ? (
                  <div className="rounded-xl bg-slate-900/90 border border-dashed border-amber-500/40 py-4 px-3 text-center">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                      Click to reveal meaning
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-bold text-white leading-snug">
                      {entry.fullForm}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {entry.description}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
