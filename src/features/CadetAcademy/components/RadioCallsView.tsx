import { useState, useMemo } from 'react';
import {
  PhoneCall,
  Search,
  Copy,
  Check,
  Shield,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/hooks/useAuth';
import {
  RADIO_CALLS,
  RADIO_CALL_CATEGORIES,
  type RadioCallCategory,
} from '../data/radioCalls';

const CATEGORY_ORDER: Array<Exclude<RadioCallCategory, 'all'>> = [
  'patrol',
  'emergency',
  'backup',
  'pursuits',
  'special',
  'duty',
];

export function RadioCallsView() {
  const { profile } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<RadioCallCategory>('all');
  const [search, setSearch] = useState('');
  const [callsignPreview, setCallsignPreview] = useState<string>(
    profile?.badge_number || profile?.callsign || ''
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RADIO_CALLS.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.formats.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, search]);

  const sectionsToRender =
    selectedCategory === 'all' ? CATEGORY_ORDER : [selectedCategory];

  const formatWithCallsign = (line: string) => {
    const cs = callsignPreview.trim();
    if (!cs) return line;
    return line.replace(/\[CallSign\]/g, cs);
  };

  const handleCopy = async (id: string, lines: string[]) => {
    const text = lines.map(formatWithCallsign).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success('Radio format copied');
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header & Controls */}
      <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-black uppercase tracking-widest text-white flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-sky-400" />
              Radio Call Formats
            </h2>
            <p className="text-xs text-slate-300">
              All {RADIO_CALLS.length} standard SASP radio callout templates. Enter your callsign to preview your exact calls.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="callsign-preview"
              className="text-[10px] font-black uppercase tracking-widest text-slate-400 whitespace-nowrap"
            >
              My Callsign:
            </label>
            <input
              id="callsign-preview"
              type="text"
              value={callsignPreview}
              onChange={(e) => setCallsignPreview(e.target.value)}
              placeholder="[CallSign]"
              className="w-32 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-1.5 text-xs font-mono font-bold text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
            />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {(['all', ...CATEGORY_ORDER] as RadioCallCategory[]).map((cat) => {
              const meta = RADIO_CALL_CATEGORIES[cat];
              const active = selectedCategory === cat;
              const count =
                cat === 'all'
                  ? RADIO_CALLS.length
                  : RADIO_CALLS.filter((e) => e.category === cat).length;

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
                          backgroundColor: 'rgba(15, 23, 42, 0.7)',
                          color: '#cbd5e1',
                          borderColor: 'rgba(51, 65, 85, 0.7)',
                        }
                  }
                >
                  {meta.label} ({count})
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
              placeholder="Search code or radio call..."
              className="w-full rounded-xl bg-slate-900/90 border border-slate-700 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60"
            />
          </div>
        </div>
      </div>

      {/* Radio Format Sections */}
      {filtered.length === 0 ? (
        <div className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-12 text-center text-sm text-slate-300">
          No radio call formats match your search.
        </div>
      ) : (
        <div className="space-y-6">
          {sectionsToRender.map((cat) => {
            const entries = filtered.filter((e) => e.category === cat);
            if (entries.length === 0) return null;
            const meta = RADIO_CALL_CATEGORIES[cat];
            const HeaderIcon = cat === 'patrol' || cat === 'duty' ? Shield : AlertCircle;

            return (
              <div
                key={cat}
                className="bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl rounded-3xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap pb-2 border-b border-white/10">
                  <h3
                    className="text-base font-bold text-white flex items-center gap-2.5"
                  >
                    <HeaderIcon className="w-4 h-4" style={{ color: meta.color }} />
                    <span>{meta.label}</span>
                  </h3>
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border"
                    style={{
                      color: meta.color,
                      borderColor: `${meta.color}44`,
                      backgroundColor: `${meta.color}18`,
                    }}
                  >
                    {entries.length} {entries.length === 1 ? 'format' : 'formats'}
                  </span>
                </div>

                <div className="space-y-3">
                  {entries.map((entry) => {
                    const isCopied = copiedId === entry.id;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-3 hover:border-white/20 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span
                              className="px-2.5 py-1 rounded-full text-[11px] font-mono font-black border"
                              style={{
                                color: meta.color,
                                borderColor: `${meta.color}55`,
                                backgroundColor: `${meta.color}18`,
                              }}
                            >
                              {entry.code}
                            </span>
                            <span className="text-sm font-bold text-white">
                              {entry.title}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopy(entry.id, entry.formats)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-300 hover:text-white transition-colors"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>

                        <div
                          className="rounded-xl bg-black/50 border-l-2 p-3.5 space-y-2"
                          style={{ borderLeftColor: meta.color }}
                        >
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            Radio Format:
                          </p>
                          <div className="space-y-1.5">
                            {entry.formats.map((line, idx) => (
                              <p
                                key={idx}
                                className="font-mono text-xs sm:text-[13px] text-slate-100 leading-relaxed break-words"
                              >
                                {formatWithCallsign(line)}
                              </p>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
