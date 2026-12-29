import { useState, useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Search,
  ListOrdered,
  Swords,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  PRIORITY_SEQUENCE,
  PRIORITY_TIER_META,
  type PriorityCallEntry,
  type PriorityTier,
} from '../data/prioritySequence';

function pickDuelPair(): [PriorityCallEntry, PriorityCallEntry] {
  const firstIdx = Math.floor(Math.random() * PRIORITY_SEQUENCE.length);
  let secondIdx = Math.floor(Math.random() * PRIORITY_SEQUENCE.length);
  while (secondIdx === firstIdx) {
    secondIdx = Math.floor(Math.random() * PRIORITY_SEQUENCE.length);
  }
  return [PRIORITY_SEQUENCE[firstIdx], PRIORITY_SEQUENCE[secondIdx]];
}

export function PrioritySequenceView() {
  const [selectedTier, setSelectedTier] = useState<PriorityTier>('all');
  const [search, setSearch] = useState('');

  // Optional quick priority comparison drill
  const [drillOpen, setDrillOpen] = useState(false);
  const [pair, setPair] = useState<[PriorityCallEntry, PriorityCallEntry]>(() => pickDuelPair());
  const [chosenRank, setChosenRank] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PRIORITY_SEQUENCE.filter((entry) => {
      if (selectedTier !== 'all' && entry.tier !== selectedTier) return false;
      if (!q) return true;
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q)
      );
    });
  }, [selectedTier, search]);

  const counts = useMemo(
    () => ({
      all: PRIORITY_SEQUENCE.length,
      critical: PRIORITY_SEQUENCE.filter((e) => e.tier === 'critical').length,
      high: PRIORITY_SEQUENCE.filter((e) => e.tier === 'high').length,
      medium: PRIORITY_SEQUENCE.filter((e) => e.tier === 'medium').length,
      low: PRIORITY_SEQUENCE.filter((e) => e.tier === 'low').length,
    }),
    []
  );

  const [left, right] = pair;
  const winnerRank = Math.min(left.rank, right.rank);

  const handleChoose = (entry: PriorityCallEntry) => {
    if (chosenRank !== null) return;
    setChosenRank(entry.rank);
    if (entry.rank === winnerRank) {
      setStreak((prev) => prev + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNextDuel = () => {
    setPair(pickDuelPair());
    setChosenRank(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Controls */}
      <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-black uppercase tracking-widest text-white flex items-center gap-2">
              <ListOrdered className="w-4 h-4 text-red-400" />
              SASP Priority Call Sequence
            </h2>
            <p className="text-xs text-slate-300">
              Official dispatch response order from highest priority (#1) to lowest priority (#{PRIORITY_SEQUENCE.length}).
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setDrillOpen((prev) => !prev);
              setChosenRank(null);
            }}
            className={`inline-flex items-center gap-2 self-start md:self-center px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest border transition-all ${
              drillOpen
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-amber-500/40'
            }`}
          >
            <Swords className="w-4 h-4" />
            {drillOpen ? 'Hide Priority Drill' : 'Practice Priority Drill'}
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {(['all', 'critical', 'high', 'medium', 'low'] as PriorityTier[]).map((tier) => {
              const meta = PRIORITY_TIER_META[tier];
              const active = selectedTier === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setSelectedTier(tier)}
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
                  {meta.label} ({counts[tier]})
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
              placeholder="Search call or code..."
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>
      </div>

      {/* Interactive Priority Drill */}
      {drillOpen && (
        <div className="bg-slate-950/90 backdrop-blur-xl border border-amber-500/35 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-amber-300">
                Which Call Takes HIGHER Priority?
              </p>
              <p className="text-[11px] text-slate-400">
                Click the call officers should prioritize first.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-widest bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Streak: {streak}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[left, right].map((entry) => {
              const isWinner = entry.rank === winnerRank;
              const isChosen = chosenRank === entry.rank;
              const meta = PRIORITY_TIER_META[entry.tier];
              const answered = chosenRank !== null;

              let borderStyle = 'border-white/15 hover:border-amber-400/60 bg-slate-900/80';
              if (answered) {
                if (isWinner) {
                  borderStyle = 'border-emerald-500/60 bg-emerald-950/40';
                } else if (isChosen) {
                  borderStyle = 'border-rose-500/60 bg-rose-950/40';
                } else {
                  borderStyle = 'border-white/5 bg-slate-900/40 opacity-70';
                }
              }

              return (
                <button
                  key={entry.rank}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChoose(entry)}
                  className={`rounded-2xl border p-5 text-left transition-all flex flex-col gap-2 cursor-pointer disabled:cursor-default ${borderStyle}`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className="font-mono font-black text-sm px-2.5 py-1 rounded-lg border"
                      style={{
                        color: meta.color,
                        borderColor: `${meta.color}55`,
                        backgroundColor: `${meta.color}18`,
                      }}
                    >
                      {entry.code}
                    </span>
                    {answered && isWinner && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                    {answered && isChosen && !isWinner && (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-white">{entry.description}</p>
                  {answered && (
                    <p className="text-[11px] font-mono text-slate-300">
                      Priority Rank: #{entry.rank} ({meta.label})
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {chosenRank !== null && (
            <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
              <p
                className={`text-xs font-bold ${
                  chosenRank === winnerRank ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {chosenRank === winnerRank
                  ? `Correct! #${winnerRank} takes priority over #${Math.max(left.rank, right.rank)}.`
                  : `Not quite — #${winnerRank} (${left.rank === winnerRank ? left.code : right.code}) takes priority over #${Math.max(left.rank, right.rank)}.`}
              </p>
              <button
                type="button"
                onClick={handleNextDuel}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-widest transition-colors"
              >
                Next Pair
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Priority Ladder */}
      <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl overflow-hidden">
        <div className="px-5 py-3 bg-red-950/40 border-b border-red-500/30 flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-red-300">
          <span className="flex items-center gap-1.5">
            <ArrowUp className="w-3.5 h-3.5" />
            Highest Priority Call
          </span>
          <span>#1</span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-300">
            No calls match your search.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((entry) => {
              const meta = PRIORITY_TIER_META[entry.tier];
              return (
                <div
                  key={entry.rank}
                  className="px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-center gap-3 sm:w-[270px] shrink-0">
                    <span className="text-[11px] font-mono font-bold text-slate-500 w-7 shrink-0">
                      #{entry.rank}
                    </span>
                    <span
                      className={`flex-1 px-3 py-2 rounded-xl text-xs font-black tracking-wider uppercase text-center border ${meta.bgClass} ${meta.borderClass}`}
                      style={{ color: meta.color }}
                    >
                      {entry.code}
                    </span>
                  </div>

                  <div className="flex-1 flex items-center justify-between gap-3 pl-10 sm:pl-0">
                    <span className="text-sm font-semibold text-slate-100">
                      {entry.description}
                    </span>
                    <span
                      className="hidden md:inline-block px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border shrink-0"
                      style={{
                        color: meta.color,
                        borderColor: `${meta.color}44`,
                        backgroundColor: `${meta.color}18`,
                      }}
                    >
                      {meta.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="px-5 py-3 bg-blue-950/40 border-t border-blue-500/30 flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-blue-300">
          <span className="flex items-center gap-1.5">
            <ArrowDown className="w-3.5 h-3.5" />
            Lowest Priority Call
          </span>
          <span>#{PRIORITY_SEQUENCE.length}</span>
        </div>
      </div>

      {/* Footer Note (Verbatim from official sheet) */}
      <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 rounded-2xl px-5 py-3 flex items-center gap-2.5 text-xs text-slate-300">
        <Info className="w-4 h-4 text-slate-400 shrink-0" />
        <span>
          This sheet is subject to change and is a work in progress so keep on checking it on a regular basis.
        </span>
      </div>
    </div>
  );
}
