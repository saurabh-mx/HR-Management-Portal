export interface SubDepartmentPost {
  id: string;
  sub_department: string;
  author: string;
  title: string;
  message: string;
  category: string;
  created_at: string;
}

export const DOC_TYPES = [
  'SOP',
  'Guide',
  'Policy',
  'Form',
  'Handbook',
  'Template',
  'Reference',
  'Other',
] as const;

export type SubDeptDocType = (typeof DOC_TYPES)[number];

export const DOC_TYPE_STYLES: Record<SubDeptDocType, string> = {
  SOP: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  Guide: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Policy: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Form: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Handbook: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  Template: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  Reference: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  Other: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
};

export const DEPT_COLORS: Record<string, { light: string; dark: string }> = {
  HEAT: { light: '#FDE8E8', dark: '#B83232' },
  FTD: { light: '#E8F1FC', dark: '#245A9B' },
  ASD: { light: '#E3F5F6', dark: '#00656B' },
  K9: { light: '#FFF4CC', dark: '#8A6800' },
  'MEDIA TEAM': { light: '#F0E8F8', dark: '#5B2E8A' },
  DOC: { light: '#F1F3F5', dark: '#4B5563' },
  SBI: { light: '#FFF0DF', dark: '#9A4D00' },
  MEU: { light: '#EBEAF9', dark: '#37317F' },
  DAO: { light: '#FCE7F3', dark: '#9D174D' },
  ALL: { light: '#E0E7FF', dark: '#4F46E5' },
};

export function getDeptColors(dept: string): { light: string; dark: string } {
  return DEPT_COLORS[dept] || DEPT_COLORS.ALL;
}

export function isValidDocType(value: string): value is SubDeptDocType {
  return (DOC_TYPES as readonly string[]).includes(value);
}

/**
 * Validates and normalizes an external document URL.
 * Allows only http:// and https:// schemes to prevent javascript:/data: injection.
 */
export function sanitizeDocumentUrl(raw?: string | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getLinkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

/**
 * Stores document type and optional external URL cleanly as trailing metadata
 * inside `sub_department_posts.message`, matching the portal's delimiter convention.
 */
export function serializeDocumentMessage(
  notes: string,
  docType: SubDeptDocType,
  docUrl?: string | null,
): string {
  const cleanNotes = notes.trim();
  const safeUrl = sanitizeDocumentUrl(docUrl);
  const metaLines: string[] = [`[DOC_TYPE]=${docType}`];
  if (safeUrl) {
    metaLines.push(`[DOC_URL]=${safeUrl}`);
  }
  if (!cleanNotes) {
    return metaLines.join('\n');
  }
  return `${cleanNotes}\n\n${metaLines.join('\n')}`;
}

export function parseDocumentMessage(message: string): {
  notes: string;
  docType: SubDeptDocType;
  docUrl: string | null;
} {
  const lines = (message || '').split(/\r?\n/);
  let docType: SubDeptDocType = 'Other';
  let docUrl: string | null = null;
  let endIndex = lines.length;
  let seenType = false;
  let seenUrl = false;
  let readingMeta = false;

  while (endIndex > 0) {
    const current = lines[endIndex - 1].trim();
    if (current === '') {
      if (readingMeta) break;
      endIndex--;
      continue;
    }
    if (!seenUrl && current.startsWith('[DOC_URL]=')) {
      docUrl = sanitizeDocumentUrl(current.slice('[DOC_URL]='.length));
      seenUrl = true;
      readingMeta = true;
      endIndex--;
      continue;
    }
    if (!seenType && current.startsWith('[DOC_TYPE]=')) {
      const candidate = current.slice('[DOC_TYPE]='.length).trim();
      if (isValidDocType(candidate)) {
        docType = candidate;
      }
      seenType = true;
      readingMeta = true;
      endIndex--;
      continue;
    }
    break;
  }

  return {
    notes: lines.slice(0, endIndex).join('\n').trim(),
    docType,
    docUrl,
  };
}
