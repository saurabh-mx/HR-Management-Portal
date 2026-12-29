import { useState, useMemo } from 'react';
import { Radio, Search, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import {
  TEN_CODES,
  TEN_CODE_SECTIONS,
  type TenCodeEntry,
  type TenCodeSection,
} from '../data/tenCodes';

export function TenCodesView() {
  const [selectedSection, setSelectedSection] = useState<TenCodeSection>('all');
  const [search, setSearch] = useState('');
  const [quizMode, setQuizMode] = useState(false);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TEN_CODES.filter((entry) => {
      if (selectedSection !== 'all' && entry.section !== selectedSection) return false;
      if (!q) return true;
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.meaning.toLowerCase().includes(q)
      );
    });
  }, [selectedSection, search]);

  const counts = useMemo(() => ({
    all: TEN_CODES.length,
    common: TEN_CODES.filter((e) => e.section === 'common').length,
    codes_signals: TEN_CODES.filter((e) => e.section === 'codes_signals').length,
    other: TEN_CODES.filter((e) => e.section === 'other').length,
  }), []);

  const sectionsToRender: Array<Exclude<TenCodeSection, 'all'>> =
    selectedSection === 'all' ? ['common', 'codes_signals', 'other'] : [selectedSection];

  const toggleReveal = (id: string) => {
    setRevealed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleQuizMode = () => {
    setQuizMode((prev) => !prev);
    setRevealed({});
  };

  const renderSection = (sectionKey: Exclude<TenCodeSection, 'all'>) => {
    const entries: TenCodeEntry[] = filtered.filter((e) => e.section === sectionKey);
    if (entries.length === 0) return null;
    const meta = TEN_CODE_SECTIONS[sectionKey];

    return (
      <div
        key={sectionKey}
        className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b"
          style={{ borderColor: `${meta.color}44` }}
        >
          <div className="space-y-0.5">
            <h3
              className="text-sm font-black uppercase tracking-widest flex items-center gap-2"
              style={{ color: meta.color }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              {meta.label}
            </h3>
            {meta.description && (
              <p className="text-xs text-slate-400">{meta.description}</p>
            )}
          </div>
          <span
            className="self-start sm:self-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border"
            style={{
              color: meta.color,
              borderColor: `${meta.color}44`,
              backgroundColor: `${meta.color}18`,
            }}
          >
            {entries.length} Codes
          </span>
        </div>

        <div
          className={
            sectionKey === 'codes_signals'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3'
          }
        >
          {entries.map((entry) => {
            const isHidden = quizMode && !revealed[entry.id];
            const accent = entry.emergency ? '#ef4444' : meta.color;
            const isLong = entry.meaning.length > 55;

            return (
              <div
                key={entry.id}
                onClick={quizMode ? () => toggleReveal(entry.id) : undefined}
                className={`rounded-2xl p-3.5 border transition-all duration-200 flex gap-3 ${
                  isLong ? 'flex-col items-start' : 'items-center'
                } ${
                  entry.emergency
                    ? 'bg-rose-950/40 border-rose-500/35'
                    : sectionKey === 'codes_signals'
                    ? 'bg-red-950/25 border-red-500/25'
                    : sectionKey === 'common'
                    ? 'bg-blue-950/25 border-blue-500/25'
                    : 'bg-slate-900/75 border-white/10'
                } ${quizMode ? 'cursor-pointer hover:border-amber-400/60' : 'hover:border-white/25'}`}
              >
                <div className={isLong ? 'w-full flex items-center justify-between gap-2' : 'shrink-0'}>
                  <span
                    className="px-2.5 py-1.5 rounded-xl font-mono font-black text-xs inline-block border min-w-[72px] text-center"
                    style={{
                      color: accent,
                      borderColor: `${accent}55`,
                      backgroundColor: `${accent}18`,
                    }}
                  >
                    {entry.code}
                  </span>
                  {isLong && !isHidden && entry.emergency && (
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                </div>

                {isHidden ? (
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Click to reveal
                  </span>
                ) : (
                  <div className="min-w-0 flex-1 flex items-center justify-between gap-2 w-full">
                    <span className="text-xs font-semibold text-slate-100 leading-relaxed break-words">
                      {entry.meaning}
                    </span>
                    {!isLong && entry.emergency && (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Controls */}
      <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-black uppercase tracking-widest text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-400" />
              Official 10-Codes, Codes &amp; Signals
            </h2>
            <p className="text-xs text-slate-300">
              Complete reference of {TEN_CODES.length} department radio 10-codes, response codes, and priority signals.
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleQuizMode}
            className={`inline-flex items-center gap-2 self-start md:self-center px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
              quizMode
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-blue-500/40'
            }`}
          >
            {quizMode ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {quizMode ? 'Show All Meanings' : 'Self-Test (Hide Meanings)'}
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {(['all', 'common', 'codes_signals', 'other'] as TenCodeSection[]).map((key) => {
              const meta = TEN_CODE_SECTIONS[key];
              const active = selectedSection === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedSection(key)}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wider border transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: `${meta.color}25`,
                          color: meta.color,
                          borderColor: `${meta.color}66`,
                        }
                      : {
                          backgroundColor: 'rgba(15, 23, 42, 0.7)',
                          color: '#cbd5e1',
                          borderColor: 'rgba(51, 65, 85, 0.7)',
                        }
                  }
                >
                  {meta.label} ({counts[key]})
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
              placeholder="Search 10-code or meaning..."
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/60"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-12 text-center text-sm text-slate-300">
          No 10-codes match your search.
        </div>
      ) : (
        <div className="space-y-6">{sectionsToRender.map(renderSection)}</div>
      )}
    </div>
  );
}
