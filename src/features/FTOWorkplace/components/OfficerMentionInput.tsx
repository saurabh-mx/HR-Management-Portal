import { useMemo, useRef, useState } from 'react';
import {
  FTO_RANK_ORDER,
  resolveUserFTORank,
  type FTORank,
} from '@/auth/roles/roleMatrix';
import { FTO_RANK_META } from '../data/ftoContent';
import type { FTORankRecord, RosterEmployeeRow } from '../types';

interface OfficerMentionInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  onSelectOfficer?: (employee: RosterEmployeeRow, ftoRank: FTORank | null) => void;
  allEmployees: RosterEmployeeRow[];
  rankRecords: FTORankRecord[];
  placeholder?: string;
}

interface CandidateOption {
  employee: RosterEmployeeRow;
  ftoRank: FTORank | null;
  displayLabel: string;
  isFtd: boolean;
}

interface MentionMatch {
  start: number;
  end: number;
  query: string;
}

function findActiveMention(text: string, caret: number): MentionMatch | null {
  const beforeCaret = text.slice(0, caret);
  const match = beforeCaret.match(/(^|[\s,;])@([^\s,;]*)$/);
  if (!match) return null;
  const full = match[0];
  const prefixLen = match[1].length;
  return {
    start: beforeCaret.length - full.length + prefixLen,
    end: caret,
    query: match[2],
  };
}

export function OfficerMentionInput({
  value,
  onChange,
  onSelectOfficer,
  allEmployees,
  rankRecords,
  placeholder,
}: OfficerMentionInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const options = useMemo<CandidateOption[]>(() => {
    const rankMap = new Map(rankRecords.map((r) => [r.employee_id, r]));
    return allEmployees
      .map((emp) => {
        const explicit = rankMap.get(emp.id);
        const ftoRank = resolveUserFTORank(
          {
            role: emp.role,
            is_admin: Boolean(emp.is_admin),
            cert_fto: Boolean(emp.cert_fto),
            sub_department: emp.sub_department || undefined,
            titles: emp.titles || undefined,
            led_sub_departments: emp.led_sub_departments || undefined,
          },
          explicit?.fto_rank || null,
          explicit?.status || null,
          explicit?.is_overwatcher || null,
        );
        const isFtd =
          (explicit && explicit.status !== 'Removed') ||
          (!explicit &&
            (Boolean(emp.cert_fto) ||
              (emp.sub_department || '').toLowerCase().includes('ftd') ||
              Boolean(emp.titles && /\bFT[HSTIO]\b/i.test(emp.titles)) ||
              (Array.isArray(emp.led_sub_departments) &&
                emp.led_sub_departments.some((d) => d.toLowerCase() === 'ftd'))));
        const displayLabel = emp.badge_number
          ? `${emp.name} (${emp.badge_number})`
          : emp.name;
        return { employee: emp, ftoRank, displayLabel, isFtd };
      })
      .sort((a, b) => {
        if (a.isFtd !== b.isFtd) return a.isFtd ? -1 : 1;
        const ra = a.ftoRank ? FTO_RANK_ORDER[a.ftoRank] : 0;
        const rb = b.ftoRank ? FTO_RANK_ORDER[b.ftoRank] : 0;
        if (ra !== rb) return rb - ra;
        return a.employee.name.localeCompare(b.employee.name);
      });
  }, [allEmployees, rankRecords]);

  const mention = useMemo(() => findActiveMention(value, caret), [value, caret]);

  const filtered = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.trim().toLowerCase();
    return options
      .filter((opt) => {
        if (!q) return true;
        return (
          opt.employee.name.toLowerCase().includes(q) ||
          (opt.employee.badge_number || '').toLowerCase().includes(q) ||
          (opt.ftoRank || '').toLowerCase().includes(q) ||
          (opt.employee.rank || '').toLowerCase().includes(q) ||
          (opt.employee.titles || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [mention, options]);

  const showDropdown = isOpen && mention !== null;
  const clampedIndex =
    filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  const insertOfficer = (opt: CandidateOption) => {
    if (!mention) return;
    const before = value.slice(0, mention.start);
    const after = value.slice(mention.end);
    const trimmedBefore = before.replace(/\s+$/, '');
    const needsComma =
      trimmedBefore.length > 0 &&
      !trimmedBefore.endsWith(',') &&
      !trimmedBefore.endsWith(';');
    const insertion = needsComma ? `, ${opt.displayLabel}` : opt.displayLabel;
    const baseBefore = needsComma ? trimmedBefore : before;
    const nextValue = `${baseBefore}${insertion}${after}`;
    const nextCaret = (baseBefore + insertion).length;

    onChange(nextValue);
    onSelectOfficer?.(opt.employee, opt.ftoRank);
    setIsOpen(false);
    setActiveIndex(0);
    setCaret(nextCaret);

    window.requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value;
    const nextCaret = e.target.selectionStart ?? nextVal.length;
    onChange(nextVal);
    setCaret(nextCaret);
    const nextMention = findActiveMention(nextVal, nextCaret);
    setIsOpen(Boolean(nextMention));
    setActiveIndex(0);
  };

  const syncCaret = () => {
    const nextCaret = inputRef.current?.selectionStart ?? value.length;
    setCaret(nextCaret);
    setIsOpen(Boolean(findActiveMention(value, nextCaret)));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      insertOfficer(filtered[clampedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleChange}
        onClick={syncCaret}
        onKeyUp={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
            syncCaret();
          }
        }}
        onKeyDown={handleKeyDown}
        onFocus={syncCaret}
        onBlur={() => window.setTimeout(() => setIsOpen(false), 180)}
        placeholder={placeholder}
        autoComplete="off"
        className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
      />

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-[120] max-h-56 overflow-y-auto rounded-xl bg-slate-950 border border-white/15 shadow-2xl divide-y divide-white/5">
          {filtered.length === 0 ? (
            <div className="px-3 py-2.5 text-xs text-slate-400 italic">
              No matching officers found in roster.
            </div>
          ) : (
            filtered.map((opt, idx) => {
              const rankMeta = opt.ftoRank ? FTO_RANK_META[opt.ftoRank] : null;
              const isSelected = idx === clampedIndex;
              return (
                <button
                  key={opt.employee.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertOfficer(opt);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                    isSelected ? 'bg-indigo-600/30 text-white' : 'text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {opt.employee.name}{' '}
                      {opt.employee.badge_number && (
                        <span className="text-slate-400 font-normal">
                          ({opt.employee.badge_number})
                        </span>
                      )}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {opt.employee.rank || opt.employee.role}
                      {opt.employee.titles ? ` · ${opt.employee.titles}` : ''}
                    </p>
                  </div>
                  {opt.isFtd && opt.ftoRank && rankMeta ? (
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${rankMeta.badgeClass}`}
                    >
                      {opt.ftoRank}
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded border border-white/10 bg-slate-800 text-[10px] text-slate-300 shrink-0">
                      Roster
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
