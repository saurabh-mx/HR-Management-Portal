import { useState } from 'react';
import { MessageSquarePlus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/supabaseClient';
import { logAuditAction } from '@/lib/auditLogger';
import type { FTORank } from '@/auth/roles/roleMatrix';
import { FTO_RANK_META } from '../data/ftoContent';
import type { FTOShadowNoteRecord } from '../types';

interface ShadowNotesPanelProps {
  targetType: 'interview' | 'trainee';
  targetId: string;
  targetLabel: string;
  notes: FTOShadowNoteRecord[];
  currentUserId: string | null;
  currentUserName: string;
  currentFTORank: FTORank;
  canPost: boolean;
  canManageAll: boolean;
  dbReady: boolean;
  onNoteCreated: (note: FTOShadowNoteRecord) => void;
  onNoteDeleted: (id: string) => void;
}

export function ShadowNotesPanel({
  targetType,
  targetId,
  targetLabel,
  notes,
  currentUserId,
  currentUserName,
  currentFTORank,
  canPost,
  canManageAll,
  dbReady,
  onNoteCreated,
  onNoteDeleted,
}: ShadowNotesPanelProps) {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const relevantNotes = notes
    .filter((n) => n.target_type === targetType && n.target_id === targetId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    if (!dbReady) {
      setError('Run supabase/fto_workplace.sql in Supabase Dashboard to save shadow notes.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: insertError } = await supabase
        .from('fto_shadow_notes')
        .insert([
          {
            target_type: targetType,
            target_id: targetId,
            author_id: currentUserId,
            author_name: currentUserName,
            author_fto_rank: currentFTORank,
            note: clean,
          },
        ])
        .select()
        .single();

      if (insertError) {
        setError(insertError.message);
        return;
      }

      if (data) {
        logAuditAction(
          'FTO_SHADOW_NOTE_ADDED',
          targetLabel,
          `Added shadow note on ${targetType}: ${targetLabel}`,
          currentUserName,
        );
        onNoteCreated(data as FTOShadowNoteRecord);
        setDraft('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (note: FTOShadowNoteRecord) => {
    setError(null);
    const { error: delError } = await supabase
      .from('fto_shadow_notes')
      .delete()
      .eq('id', note.id);

    if (delError) {
      setError(delError.message);
      return;
    }
    onNoteDeleted(note.id);
  };

  return (
    <div className="space-y-3 rounded-xl bg-slate-900/80 border border-white/10 p-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-2">
          <MessageSquarePlus className="w-4 h-4" />
          Shadow & Peer Notes ({relevantNotes.length})
        </h4>
        <span className="text-[11px] text-slate-400">
          {canPost ? 'Available to FTO+' : 'View-only (FTT)'}
        </span>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {canPost && (
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Add shadow observation as ${currentFTORank}...`}
            className="flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
          />
          <button
            type="submit"
            disabled={submitting || !draft.trim()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white border border-indigo-400/40 shrink-0"
          >
            {submitting ? 'Saving...' : 'Post'}
          </button>
        </form>
      )}

      {relevantNotes.length === 0 ? (
        <p className="text-xs text-slate-500 italic">No shadow notes logged yet.</p>
      ) : (
        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {relevantNotes.map((n) => {
            const rankKey = (n.author_fto_rank || 'FTT') as FTORank;
            const rankMeta = FTO_RANK_META[rankKey] || FTO_RANK_META.FTT;
            const canDelete = canManageAll || (canPost && Boolean(currentUserId && n.author_id === currentUserId));
            return (
              <div
                key={n.id}
                className="rounded-lg bg-slate-950/90 border border-white/10 p-2.5 flex items-start justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-white">{n.author_name}</span>
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${rankMeta.badgeClass}`}>
                      {rankKey}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(n.created_at).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                    {n.note}
                  </p>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => handleDelete(n)}
                    className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 shrink-0"
                    title="Delete shadow note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
