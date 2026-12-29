import { Fragment, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Link2,
  Plus,
  Search,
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
import {
  DOC_TYPES,
  DOC_TYPE_STYLES,
  getDeptColors,
  getLinkHost,
  parseDocumentMessage,
  sanitizeDocumentUrl,
  serializeDocumentMessage,
  type SubDepartmentPost,
  type SubDeptDocType,
} from '../utils/documents';

interface SubDepartmentDocumentsProps {
  documents: SubDepartmentPost[];
  selectedSubDept: string;
  availableSubDepts: string[];
  manageableSubDepts: string[];
  authorName: string;
  isAdmin: boolean;
  adminSafeMode: boolean;
  ledSubDepartments: string[];
  onSelectSubDept: (dept: string) => void;
  onDocCreated: (doc: SubDepartmentPost) => void;
  onDocUpdated: (doc: SubDepartmentPost) => void;
  onDocDeleted: (id: string) => void;
  isFormOpen: boolean;
  onFormOpenChange: (open: boolean) => void;
}

function renderInlineFormatting(line: string, keyPrefix: string) {
  const tokens = line.split(/(\*\*.*?\*\*|__.*?__)/g);
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={key} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('__') && token.endsWith('__') && token.length > 4) {
      return (
        <span key={key} className="underline underline-offset-2">
          {token.slice(2, -2)}
        </span>
      );
    }
    return <Fragment key={key}>{token}</Fragment>;
  });
}

function FormattedNotes({ text }: { text: string }) {
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-200">
      {lines.map((line, i) => {
        if (line.startsWith('# ')) {
          return (
            <h4 key={i} className="mt-3 text-base font-bold text-white first:mt-0">
              {renderInlineFormatting(line.slice(2), `h-${i}`)}
            </h4>
          );
        }
        if (line.trim() === '') {
          return <div key={i} className="h-2" />;
        }
        return <p key={i}>{renderInlineFormatting(line, `p-${i}`)}</p>;
      })}
    </div>
  );
}

interface ParsedDoc {
  post: SubDepartmentPost;
  notes: string;
  docType: SubDeptDocType;
  docUrl: string | null;
}

interface DocumentFormDialogProps {
  open: boolean;
  editingDoc: ParsedDoc | null;
  defaultDept: string;
  manageableSubDepts: string[];
  authorName: string;
  onClose: () => void;
  onSaved: (doc: SubDepartmentPost, mode: 'create' | 'edit') => void;
}

function DocumentFormDialog({
  open,
  editingDoc,
  defaultDept,
  manageableSubDepts,
  authorName,
  onClose,
  onSaved,
}: DocumentFormDialogProps) {
  const [formDept, setFormDept] = useState(editingDoc ? editingDoc.post.sub_department : defaultDept);
  const [formTitle, setFormTitle] = useState(editingDoc ? editingDoc.post.title : '');
  const [formType, setFormType] = useState<SubDeptDocType>(editingDoc ? editingDoc.docType : 'SOP');
  const [formUrl, setFormUrl] = useState(editingDoc?.docUrl || '');
  const [formNotes, setFormNotes] = useState(editingDoc?.notes || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const targetDept = formDept.trim();
    const cleanTitle = formTitle.trim();
    const cleanNotes = formNotes.trim();
    const rawUrl = formUrl.trim();

    if (!targetDept || targetDept === 'All') {
      setFormError('Please select a specific sub-department.');
      return;
    }
    if (!cleanTitle) {
      setFormError('Document title is required.');
      return;
    }
    let validatedUrl: string | null = null;
    if (rawUrl) {
      validatedUrl = sanitizeDocumentUrl(rawUrl);
      if (!validatedUrl) {
        setFormError('Please enter a valid http:// or https:// URL.');
        return;
      }
    }
    if (!cleanNotes && !validatedUrl) {
      setFormError('Add either a document link or notes/content.');
      return;
    }

    const message = serializeDocumentMessage(cleanNotes, formType, validatedUrl);
    setIsSaving(true);

    try {
      if (editingDoc) {
        const { data, error } = await supabase
          .from('sub_department_posts')
          .update({
            sub_department: targetDept,
            title: cleanTitle,
            message,
            category: 'Document',
          })
          .eq('id', editingDoc.post.id)
          .select()
          .single();

        if (error) {
          console.error('Error updating sub-department document:', error);
          setFormError(`Failed to update document: ${error.message}`);
          return;
        }

        const updated = (data || {
          ...editingDoc.post,
          sub_department: targetDept,
          title: cleanTitle,
          message,
          category: 'Document',
        }) as SubDepartmentPost;

        logAuditAction(
          'SUB_DEPT_DOC_UPDATED',
          targetDept,
          `Updated ${formType} document: ${cleanTitle}`,
          authorName,
        );
        onSaved(updated, 'edit');
      } else {
        const { data, error } = await supabase
          .from('sub_department_posts')
          .insert([
            {
              sub_department: targetDept,
              author: authorName,
              title: cleanTitle,
              message,
              category: 'Document',
            },
          ])
          .select()
          .single();

        if (error) {
          console.error('Error creating sub-department document:', error);
          setFormError(`Failed to save document: ${error.message}`);
          return;
        }

        if (data) {
          logAuditAction(
            'SUB_DEPT_DOC_CREATED',
            targetDept,
            `Added ${formType} document: ${cleanTitle}`,
            authorName,
          );
          onSaved(data as SubDepartmentPost, 'create');
        }
      }

      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-xl shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-white flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-indigo-400" />
            {editingDoc ? 'Edit Department Document' : 'Add Department Document'}
          </DialogTitle>
          <DialogDescription className="text-slate-400">
            Store an SOP, guide, template, or external link (Google Docs, Drive, Sheets, PDF) for a sub-department.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveDocument} className="space-y-4 mt-2">
          {formError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Sub-Department
              </label>
              <select
                required
                value={formDept}
                onChange={(e) => setFormDept(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              >
                <option value="" disabled>
                  Select department...
                </option>
                {(editingDoc
                  ? Array.from(new Set([editingDoc.post.sub_department, ...manageableSubDepts]))
                  : manageableSubDepts
                ).map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Document Type
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as SubDeptDocType)}
                className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              >
                {DOC_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Document Title
            </label>
            <input
              required
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Air Unit Flight Protocol SOP"
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Document Link <span className="text-slate-500 font-normal normal-case">(optional, https://)</span>
            </label>
            <input
              type="url"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://docs.google.com/..."
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Notes / Content
            </label>
            <textarea
              rows={5}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Add summary, instructions, or full document text. Supports # Heading, **bold**, and __underline__."
              className="w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 resize-y"
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 border border-indigo-400/40 shadow-lg transition-colors"
            >
              {isSaving ? 'Saving...' : editingDoc ? 'Save Changes' : 'Add Document'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function SubDepartmentDocuments({
  documents,
  selectedSubDept,
  availableSubDepts,
  manageableSubDepts,
  authorName,
  isAdmin,
  adminSafeMode,
  ledSubDepartments,
  onSelectSubDept,
  onDocCreated,
  onDocUpdated,
  onDocDeleted,
  isFormOpen,
  onFormOpenChange,
}: SubDepartmentDocumentsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDocType, setSelectedDocType] = useState<'All' | SubDeptDocType>('All');

  const [editingDoc, setEditingDoc] = useState<ParsedDoc | null>(null);
  const [createTargetDept, setCreateTargetDept] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<ParsedDoc | null>(null);
  const [docToDelete, setDocToDelete] = useState<ParsedDoc | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const parsedDocs = useMemo<ParsedDoc[]>(() => {
    return documents
      .map((post) => {
        const parsed = parseDocumentMessage(post.message);
        return {
          post,
          notes: parsed.notes,
          docType: parsed.docType,
          docUrl: parsed.docUrl,
        };
      })
      .sort((a, b) => new Date(b.post.created_at).getTime() - new Date(a.post.created_at).getTime());
  }, [documents]);

  const countsByDept = useMemo(() => {
    const map: Record<string, number> = {};
    for (const dept of availableSubDepts) {
      map[dept] = 0;
    }
    for (const item of parsedDocs) {
      map[item.post.sub_department] = (map[item.post.sub_department] || 0) + 1;
    }
    return map;
  }, [availableSubDepts, parsedDocs]);

  const presentDocTypes = useMemo(() => {
    const set = new Set<SubDeptDocType>();
    for (const item of parsedDocs) {
      set.add(item.docType);
    }
    return DOC_TYPES.filter((t) => set.has(t));
  }, [parsedDocs]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parsedDocs.filter((item) => {
      if (selectedDocType !== 'All' && item.docType !== selectedDocType) return false;
      if (!q) return true;
      return (
        item.post.title.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.post.sub_department.toLowerCase().includes(q) ||
        item.post.author.toLowerCase().includes(q) ||
        item.docType.toLowerCase().includes(q) ||
        (item.docUrl ? item.docUrl.toLowerCase().includes(q) : false)
      );
    });
  }, [parsedDocs, searchQuery, selectedDocType]);

  const canManageDoc = (item: ParsedDoc) => {
    return (
      item.post.author === authorName ||
      (isAdmin && adminSafeMode) ||
      ledSubDepartments.includes(item.post.sub_department)
    );
  };

  const openCreateDialog = (targetDept?: string) => {
    setEditingDoc(null);
    setCreateTargetDept(targetDept || null);
    onFormOpenChange(true);
  };

  const openEditDialog = (item: ParsedDoc) => {
    setCreateTargetDept(null);
    setEditingDoc(item);
    onFormOpenChange(true);
  };

  const closeFormDialog = () => {
    setEditingDoc(null);
    setCreateTargetDept(null);
    onFormOpenChange(false);
  };

  const defaultCreateDept =
    createTargetDept && manageableSubDepts.includes(createTargetDept)
      ? createTargetDept
      : selectedSubDept !== 'All' && manageableSubDepts.includes(selectedSubDept)
        ? selectedSubDept
        : manageableSubDepts[0] || '';

  const handleSavedDocument = (savedDoc: SubDepartmentPost, mode: 'create' | 'edit') => {
    if (mode === 'edit') {
      onDocUpdated(savedDoc);
      if (viewingDoc?.post.id === savedDoc.id) {
        const parsed = parseDocumentMessage(savedDoc.message);
        setViewingDoc({ post: savedDoc, ...parsed });
      }
    } else {
      onDocCreated(savedDoc);
    }
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase
        .from('sub_department_posts')
        .delete()
        .eq('id', docToDelete.post.id);

      if (error) {
        console.error('Error deleting sub-department document:', error);
        setDeleteError(`Failed to delete document: ${error.message}`);
        return;
      }

      logAuditAction(
        'SUB_DEPT_DOC_DELETED',
        docToDelete.post.sub_department,
        `Deleted ${docToDelete.docType} document: ${docToDelete.post.title}`,
        authorName,
      );
      if (viewingDoc?.post.id === docToDelete.post.id) {
        setViewingDoc(null);
      }
      onDocDeleted(docToDelete.post.id);
      setDocToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyLink = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const canCreateInCurrentDept =
    selectedSubDept === 'All'
      ? manageableSubDepts.length > 0
      : manageableSubDepts.includes(selectedSubDept);

  return (
    <div className="space-y-6 pb-12">
      {/* Per-Department Folders Overview (when viewing All Sub-Departments) */}
      {selectedSubDept === 'All' && availableSubDepts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-300 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-indigo-400" />
              Department Folders
            </h2>
            <span className="text-xs text-slate-400">
              {parsedDocs.length} {parsedDocs.length === 1 ? 'document' : 'documents'} across {availableSubDepts.length} departments
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {availableSubDepts.map((dept) => {
              const colors = getDeptColors(dept);
              const count = countsByDept[dept] || 0;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => onSelectSubDept(dept)}
                  className="group relative overflow-hidden rounded-xl bg-slate-950/90 backdrop-blur-xl border border-white/10 hover:border-white/25 p-4 text-left shadow-xl transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div
                    className="absolute top-0 left-0 right-0 h-1"
                    style={{ backgroundColor: colors.dark }}
                  />
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: colors.dark, color: colors.light }}
                    >
                      {dept}
                    </span>
                    <FolderOpen
                      className="w-4 h-4 opacity-70 group-hover:opacity-100 transition-opacity"
                      style={{ color: colors.light }}
                    />
                  </div>
                  <p className="text-lg font-bold text-white leading-tight">{count}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {count === 1 ? 'Document saved' : 'Documents saved'}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search & Type Filter Bar */}
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                selectedSubDept === 'All'
                  ? 'Search documents across all departments...'
                  : `Search ${selectedSubDept} documents...`
              }
              className="w-full rounded-xl border border-white/10 bg-slate-900/90 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-slate-300 px-2">
            <FileText className="w-4 h-4 text-indigo-400" />
            <span>
              {filteredDocs.length} {filteredDocs.length === 1 ? 'Document' : 'Documents'}
              {selectedSubDept !== 'All' ? ` in ${selectedSubDept}` : ''}
            </span>
          </div>
        </div>

        {presentDocTypes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(['All', ...presentDocTypes] as const).map((type) => {
              const active = selectedDocType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedDocType(type)}
                  className={`px-3 py-1 rounded-full text-xs font-bold tracking-wide transition-all border ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-400/60 shadow-md'
                      : 'bg-slate-900/80 text-slate-400 border-white/10 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {type === 'All' ? 'All Types' : type}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Document Cards Grid / Empty State */}
      {filteredDocs.length === 0 ? (
        <div className="text-center py-16 px-6 rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 shadow-xl">
          <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10">
            <FileText className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-xl text-white font-semibold mb-2">
            {searchQuery || selectedDocType !== 'All'
              ? 'No matching documents found'
              : selectedSubDept === 'All'
                ? 'No department documents yet'
                : `No documents saved for ${selectedSubDept} yet`}
          </p>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {searchQuery || selectedDocType !== 'All'
              ? 'Try clearing your search or switching the document type filter.'
              : 'Keep SOPs, guides, Google Docs links, templates, and handbooks organized here for your department.'}
          </p>
          {canCreateInCurrentDept && !searchQuery && selectedDocType === 'All' && (
            <button
              type="button"
              onClick={() => openCreateDialog(selectedSubDept !== 'All' ? selectedSubDept : undefined)}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/40 shadow-lg transition-all"
            >
              <Plus className="w-4 h-4" />
              {selectedSubDept === 'All' ? 'Add First Document' : `Add ${selectedSubDept} Document`}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDocs.map((item) => {
            const colors = getDeptColors(item.post.sub_department);
            const canManage = canManageDoc(item);
            const host = item.docUrl ? getLinkHost(item.docUrl) : null;

            return (
              <div
                key={item.post.id}
                className="group relative flex flex-col rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/10 hover:border-white/25 shadow-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ background: `linear-gradient(to right, ${colors.dark}, ${colors.light})` }}
                />

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                        style={{ backgroundColor: colors.dark, color: colors.light }}
                      >
                        {item.post.sub_department}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${DOC_TYPE_STYLES[item.docType]}`}
                      >
                        {item.docType}
                      </span>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditDialog(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-white/10 transition-colors"
                          title="Edit Document"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDocToDelete(item);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-200 bg-slate-900 hover:bg-rose-600/80 border border-white/10 transition-colors"
                          title="Delete Document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white leading-snug line-clamp-2">
                      {item.post.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      By <span className="text-slate-300 font-medium">{item.post.author}</span> ·{' '}
                      {new Date(item.post.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  </div>

                  {item.notes ? (
                    <p className="text-sm text-slate-300 leading-relaxed line-clamp-3 flex-1">
                      {item.notes.replace(/(\*\*|__|^# )/gm, '')}
                    </p>
                  ) : (
                    <p className="text-xs italic text-slate-500 flex-1">External document link attached.</p>
                  )}

                  {host && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-2.5 py-1 w-fit max-w-full">
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{host}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-3 border-t border-white/10 mt-auto">
                    <button
                      type="button"
                      onClick={() => setViewingDoc(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-slate-800/90 hover:bg-slate-700 border border-white/10 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </button>
                    {item.docUrl && (
                      <a
                        href={item.docUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white border transition-colors hover:brightness-110"
                        style={{
                          backgroundColor: colors.dark,
                          borderColor: `${colors.light}40`,
                          color: colors.light,
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Link
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Document Modal */}
      {isFormOpen && (
        <DocumentFormDialog
          key={editingDoc ? `edit-${editingDoc.post.id}` : `create-${defaultCreateDept}`}
          open={isFormOpen}
          editingDoc={editingDoc}
          defaultDept={defaultCreateDept}
          manageableSubDepts={manageableSubDepts}
          authorName={authorName}
          onClose={closeFormDialog}
          onSaved={handleSavedDocument}
        />
      )}

      {/* View Document Modal */}
      <Dialog open={!!viewingDoc} onOpenChange={(open) => !open && setViewingDoc(null)}>
        <DialogContent className="bg-slate-950/95 border border-white/15 text-slate-100 max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl">
          {viewingDoc && (() => {
            const colors = getDeptColors(viewingDoc.post.sub_department);
            const canManage = canManageDoc(viewingDoc);
            return (
              <>
                <DialogHeader className="space-y-2 pr-6">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: colors.dark, color: colors.light }}
                    >
                      {viewingDoc.post.sub_department}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded border text-[11px] font-bold uppercase tracking-wider ${DOC_TYPE_STYLES[viewingDoc.docType]}`}
                    >
                      {viewingDoc.docType}
                    </span>
                  </div>
                  <DialogTitle className="text-xl font-bold text-white leading-snug">
                    {viewingDoc.post.title}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-400">
                    Added by {viewingDoc.post.author} on{' '}
                    {new Date(viewingDoc.post.created_at).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </DialogDescription>
                </DialogHeader>

                {viewingDoc.docUrl && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-900 border border-white/10 p-3">
                    <Link2 className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span className="text-xs text-slate-300 truncate flex-1 min-w-[160px]">
                      {viewingDoc.docUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(viewingDoc.post.id, viewingDoc.docUrl!)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 transition-colors"
                    >
                      {copiedId === viewingDoc.post.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                    <a
                      href={viewingDoc.docUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors hover:brightness-110"
                      style={{
                        backgroundColor: colors.dark,
                        borderColor: `${colors.light}40`,
                        color: colors.light,
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open
                    </a>
                  </div>
                )}

                <div className="rounded-xl bg-slate-900/70 border border-white/10 p-4">
                  {viewingDoc.notes ? (
                    <FormattedNotes text={viewingDoc.notes} />
                  ) : (
                    <p className="text-sm italic text-slate-400">
                      No additional notes provided. Use the link above to open the document.
                    </p>
                  )}
                </div>

                <DialogFooter className="gap-2 pt-2">
                  {canManage && (
                    <div className="flex items-center gap-2 mr-auto">
                      <button
                        type="button"
                        onClick={() => {
                          const target = viewingDoc;
                          setViewingDoc(null);
                          openEditDialog(target);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-white/10"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDocToDelete(viewingDoc);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-200 bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingDoc(null)}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-white/10"
                  >
                    Close
                  </button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!docToDelete} onOpenChange={(open) => !open && setDocToDelete(null)}>
        <DialogContent className="bg-slate-950/95 border border-rose-500/30 text-slate-100 max-w-md shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2.5">
              <Trash2 className="w-5 h-5 text-rose-400" />
              Delete Document
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              Are you sure you want to delete{' '}
              <span className="text-white font-semibold">{docToDelete?.post.title}</span> from{' '}
              {docToDelete?.post.sub_department}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-sm text-rose-200">
              {deleteError}
            </div>
          )}
          <DialogFooter className="gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDocToDelete(null)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 border border-rose-400/50"
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
