import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';

interface MessageContentProps {
  text: string;
  onInternalNavigate?: () => void;
  onQuickReply?: (text: string) => void;
  quickReplyDisabled?: boolean;
}

function isSafeInternalPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

function isSafeExternalUrl(href: string): boolean {
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Dependency-free, XSS-safe markdown renderer using native React elements.
 * Never uses dangerouslySetInnerHTML.
 */
function renderInline(line: string, keyPrefix: string, onInternalNavigate?: () => void): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }

    const [, , linkLabel, linkHref, boldText, codeText] = match;

    if (linkLabel && linkHref) {
      if (isSafeInternalPath(linkHref)) {
        tokens.push(
          <Link
            key={`${keyPrefix}-l-${idx++}`}
            to={linkHref}
            onClick={onInternalNavigate}
            className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2 decoration-emerald-500/40 font-medium transition-colors"
          >
            {linkLabel}
          </Link>
        );
      } else if (isSafeExternalUrl(linkHref)) {
        tokens.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={linkHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 underline underline-offset-2 decoration-sky-500/40 font-medium transition-colors break-all"
          >
            <span>{linkLabel}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        );
      } else {
        tokens.push(linkLabel);
      }
    } else if (boldText) {
      tokens.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-white">
          {boldText}
        </strong>
      );
    } else if (codeText) {
      tokens.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/60 text-amber-300 font-mono text-[11px]"
        >
          {codeText}
        </code>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }

  return tokens;
}

export function MessageContent({
  text,
  onInternalNavigate,
  onQuickReply,
  quickReplyDisabled,
}: MessageContentProps) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  const quickReplies: string[] = [];
  let listItems: string[] = [];
  let blockIdx = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`list-${blockIdx++}`} className="list-disc list-inside space-y-1 text-slate-200 my-1.5 pl-1">
        {listItems.map((item, i) => (
          <li key={`li-${i}`} className="leading-relaxed">
            {renderInline(item, `li-${blockIdx}-${i}`, onInternalNavigate)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    // Collect clickable clarification choice pills emitted as [[Option text]]
    const choiceMatches = Array.from(trimmed.matchAll(/\[\[([^\]]{1,120})\]\]/g));
    if (choiceMatches.length > 0) {
      flushList();
      const stripped = trimmed
        .replace(/^[-*]\s+/, '')
        .replace(/\[\[[^\]]{1,120}\]\]/g, '')
        .trim();
      for (const m of choiceMatches) {
        const label = m[1].trim();
        if (label && !quickReplies.includes(label)) {
          quickReplies.push(label);
        }
      }
      if (stripped) {
        blocks.push(
          <p key={`p-${blockIdx++}`} className="leading-relaxed text-slate-200 my-1 break-words">
            {renderInline(stripped, `p-${i}`, onInternalNavigate)}
          </p>
        );
      }
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      continue;
    }

    flushList();

    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${blockIdx++}`} className="text-xs font-bold uppercase tracking-wider text-white mt-2 mb-1">
          {renderInline(headingMatch[1], `h-${i}`, onInternalNavigate)}
        </p>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${blockIdx++}`} className="leading-relaxed text-slate-200 my-1 break-words">
        {renderInline(rawLine, `p-${i}`, onInternalNavigate)}
      </p>
    );
  }

  flushList();

  return (
    <div className="space-y-1 text-[13px]">
      {blocks}
      {quickReplies.length > 0 && onQuickReply && (
        <div className="flex flex-wrap gap-2 pt-2">
          {quickReplies.map((label) => (
            <button
              key={label}
              type="button"
              disabled={quickReplyDisabled}
              onClick={() => onQuickReply(label)}
              className="text-left text-[11px] font-bold px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
