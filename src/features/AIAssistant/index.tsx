import { useMemo, useState, useRef, useEffect, type PointerEvent as ReactPointerEvent } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, getToolOrDynamicToolName, isTextUIPart, isToolUIPart } from 'ai/ui';
import {
  Sparkles,
  X,
  Send,
  Square,
  RotateCcw,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Trash2,
  Lock,
  GripVertical,
} from 'lucide-react';
import { useAuth } from '@/auth/hooks/useAuth';
import { supabase } from '@/lib/supabase/supabaseClient';
import { getDepartmentColor, hexToRgba } from '@/styles/theme';
import { MessageContent } from './components/MessageContent';

type DisplayTier = 'officer' | 'hr_high_command' | 'admin';

function resolveDisplayTier(role?: string, isAdmin?: boolean): DisplayTier {
  if (isAdmin) return 'admin';
  const normalized = (role || '').trim().toLowerCase();
  if (normalized === 'admin') return 'admin';
  if (normalized === 'high command' || normalized === 'hr') return 'hr_high_command';
  return 'officer';
}

const TIER_META: Record<
  DisplayTier,
  {
    label: string;
    scopeNote: string;
    badgeClass: string;
    suggestions: string[];
  }
> = {
  officer: {
    label: 'Officer Scope',
    scopeNote: 'Access to your own records, links, and shared portal resources.',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    suggestions: [
      'Show my dossier, digital ID & bodycam links',
      'What is the difference between Terry v. Ohio & Chimel?',
      'Explain the 4th Amendment & State Impound SOP',
      'Look up speeding in the penal code',
    ],
  },
  hr_high_command: {
    label: 'HR / High Command Scope',
    scopeNote: 'Full access to all officer dossiers, LOAs, strikes, HR tickets, and SOIs.',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    suggestions: [
      'List all pending LOA requests',
      'Show the most recent disciplinary strikes',
      'List open HR requests',
      'Show pending SOI applications',
    ],
  },
  admin: {
    label: 'Admin Scope',
    scopeNote: 'Full read-only access including audit logs, approvals, and security metrics.',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    suggestions: [
      'Give me a full system overview',
      'Show pending account approvals',
      'Show recent auth audit logs',
      'Check recent failed login attempts',
    ],
  },
};

const TOOL_LABELS: Record<string, string> = {
  getMyProfileAndLinks: 'Loading your profile & links',
  getMyLOARequests: 'Checking your LOA requests',
  getMyDisciplinaryRecords: 'Checking your disciplinary record',
  getMyHRRequests: 'Checking your HR tickets',
  getMySOIApplications: 'Checking your SOI applications',
  searchPortalResources: 'Searching portal resources',
  searchDepartmentDocs: 'Reading SOP, Case Law & Amendments',
  searchOfficers: 'Searching personnel roster',
  getOfficerDossier: 'Loading officer dossier',
  queryLOARequests: 'Querying LOA requests',
  queryDisciplinaryRecords: 'Querying disciplinary records',
  queryHRRequests: 'Querying HR requests',
  querySOIApplications: 'Querying SOI applications',
  queryPromotions: 'Querying promotion records',
  getSystemOverview: 'Computing system overview',
  queryAuditLogs: 'Reading system audit logs',
  queryAuthAuditLogs: 'Reading auth audit logs',
  queryApprovalRequests: 'Checking approval requests',
  queryFailedLoginAttempts: 'Inspecting failed login attempts',
};

function getReadableErrorMessage(error: Error): string {
  const raw = (error.message || '').trim();
  if (!raw) {
    return 'Unable to reach the AI assistant right now. Please try again.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim().slice(0, 260);
    }
  } catch {
    // Plain-text error message
  }
  return raw.slice(0, 260);
}

const LAUNCHER_POS_KEY = 'sasp_ai_launcher_pos_v1';
const DRAWER_POS_KEY = 'sasp_ai_drawer_pos_v1';
const VIEWPORT_MARGIN = 12;
const DRAG_THRESHOLD_PX = 5;

interface DragPosition {
  x: number;
  y: number;
}

interface DragState {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startLeft: number;
  startTop: number;
  width: number;
  height: number;
  moved: boolean;
}

function clampPosition(pos: DragPosition, width: number, height: number): DragPosition {
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, pos.x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, pos.y), maxY),
  };
}

function readStoredPosition(key: string): DragPosition | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DragPosition>;
    if (
      typeof parsed.x === 'number' &&
      Number.isFinite(parsed.x) &&
      typeof parsed.y === 'number' &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function writeStoredPosition(key: string, pos: DragPosition) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ x: Math.round(pos.x), y: Math.round(pos.y) }));
  } catch {
    // Ignore storage errors
  }
}

export function AIAssistant() {
  const { profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const [launcherPos, setLauncherPos] = useState<DragPosition | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = readStoredPosition(LAUNCHER_POS_KEY);
    return stored ? clampPosition(stored, 180, 58) : null;
  });
  const [drawerPos, setDrawerPos] = useState<DragPosition | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = readStoredPosition(DRAWER_POS_KEY);
    return stored ? clampPosition(stored, 440, 680) : null;
  });
  const [draggingTarget, setDraggingTarget] = useState<'launcher' | 'drawer' | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const launcherDragRef = useRef<DragState | null>(null);
  const drawerDragRef = useRef<DragState | null>(null);
  const launcherSuppressClickRef = useRef(false);

  const deptColor = getDepartmentColor(profile?.department || '');
  const tier = resolveDisplayTier(profile?.role, profile?.is_admin);
  const meta = TIER_META[tier];

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          const headers: Record<string, string> = {};
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }
          return headers;
        },
      }),
    []
  );

  const { messages, setMessages, sendMessage, status, error, stop, regenerate } = useChat({
    transport,
  });

  const isBusy = status === 'submitted' || status === 'streaming';

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, status, isOpen]);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const onResize = () => {
      setIsDesktop(window.innerWidth >= 640);
      setLauncherPos((prev) => {
        if (!prev) return null;
        const rect = launcherRef.current?.getBoundingClientRect();
        return clampPosition(prev, rect?.width || 180, rect?.height || 58);
      });
      setDrawerPos((prev) => {
        if (!prev) return null;
        const rect = drawerRef.current?.getBoundingClientRect();
        return clampPosition(prev, rect?.width || 440, rect?.height || 680);
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleLauncherPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    launcherSuppressClickRef.current = false;
    launcherDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLeft: rect.left,
      startTop: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleLauncherPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = launcherDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      setDraggingTarget('launcher');
    }
    const next = clampPosition(
      { x: drag.startLeft + dx, y: drag.startTop + dy },
      drag.width,
      drag.height
    );
    setLauncherPos(next);
  };

  const finishLauncherDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = launcherDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      const finalPos = clampPosition(
        { x: drag.startLeft + dx, y: drag.startTop + dy },
        drag.width,
        drag.height
      );
      setLauncherPos(finalPos);
      writeStoredPosition(LAUNCHER_POS_KEY, finalPos);
      launcherSuppressClickRef.current = true;
    }
    launcherDragRef.current = null;
    setDraggingTarget(null);
  };

  const handleDrawerHeaderPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDesktop) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const drawerEl = drawerRef.current;
    if (!drawerEl) return;
    const rect = drawerEl.getBoundingClientRect();
    drawerDragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLeft: rect.left,
      startTop: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDrawerHeaderPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = drawerDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      setDraggingTarget('drawer');
    }
    const next = clampPosition(
      { x: drag.startLeft + dx, y: drag.startTop + dy },
      drag.width,
      drag.height
    );
    setDrawerPos(next);
  };

  const finishDrawerDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = drawerDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (drag.moved) {
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;
      const finalPos = clampPosition(
        { x: drag.startLeft + dx, y: drag.startTop + dy },
        drag.width,
        drag.height
      );
      setDrawerPos(finalPos);
      writeStoredPosition(DRAWER_POS_KEY, finalPos);
    }
    drawerDragRef.current = null;
    setDraggingTarget(null);
  };

  const handleSubmit = (textToSend?: string) => {
    const value = (textToSend ?? input).trim();
    if (!value || isBusy) return;
    sendMessage({ text: value });
    setInput('');
  };

  const handleInternalNavigate = () => {
    if (window.innerWidth < 768) {
      setIsOpen(false);
    }
  };

  const TierIcon = tier === 'admin' ? ShieldAlert : tier === 'hr_high_command' ? ShieldCheck : Shield;

  if (!profile) return null;

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          ref={launcherRef}
          type="button"
          onPointerDown={handleLauncherPointerDown}
          onPointerMove={handleLauncherPointerMove}
          onPointerUp={finishLauncherDrag}
          onPointerCancel={finishLauncherDrag}
          onClick={() => {
            if (launcherSuppressClickRef.current) {
              launcherSuppressClickRef.current = false;
              return;
            }
            setIsOpen(true);
          }}
          aria-label="Open SASP AI Assistant"
          title="Click to open SASP AI • Drag to move"
          className={`fixed z-[70] group flex items-center gap-2 rounded-2xl px-3.5 py-3 bg-slate-950/90 backdrop-blur-xl text-white shadow-[0_12px_40px_rgba(0,0,0,0.6)] touch-none select-none ${launcherPos ? '' : 'bottom-5 right-5'
            } ${draggingTarget === 'launcher'
              ? 'cursor-grabbing scale-[1.03]'
              : 'cursor-grab transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]'
            }`}
          style={{
            ...(launcherPos ? { left: launcherPos.x, top: launcherPos.y } : undefined),
            border: `1px solid ${hexToRgba(deptColor, 0.5)}`,
            boxShadow: `0 0 25px ${hexToRgba(deptColor, 0.2)}, 0 12px 40px rgba(0,0,0,0.65)`,
          }}
        >
          <span
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:rotate-12 shrink-0"
            style={{ backgroundColor: hexToRgba(deptColor, 0.18), color: deptColor }}
          >
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="text-left hidden sm:block pr-0.5">
            <div className="text-xs font-black tracking-widest uppercase leading-tight">SASP AI</div>
            <div className="text-[10px] text-slate-400 font-medium">{meta.label}</div>
          </div>
          <GripVertical className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-300 transition-colors hidden sm:block shrink-0" />
        </button>
      )}

      {/* Draggable Assistant Drawer */}
      {isOpen && (
        <div
          ref={drawerRef}
          role="dialog"
          aria-label="SASP AI Assistant"
          className={`fixed z-[80] w-full sm:w-[440px] h-[88vh] sm:h-[680px] sm:max-h-[calc(100vh-2rem)] flex flex-col bg-slate-950/95 backdrop-blur-2xl sm:rounded-3xl rounded-t-3xl overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)] ${isDesktop && drawerPos ? '' : 'bottom-0 right-0 sm:bottom-4 sm:right-4'
            } ${draggingTarget === 'drawer' ? '' : 'animate-in fade-in slide-in-from-bottom-4 duration-200'}`}
          style={{
            ...(isDesktop && drawerPos ? { left: drawerPos.x, top: drawerPos.y } : undefined),
            border: `1px solid ${hexToRgba(deptColor, 0.35)}`,
          }}
        >
          {/* Header (Drag Handle) */}
          <div
            onPointerDown={handleDrawerHeaderPointerDown}
            onPointerMove={handleDrawerHeaderPointerMove}
            onPointerUp={finishDrawerDrag}
            onPointerCancel={finishDrawerDrag}
            title={isDesktop ? 'Drag header to move SASP AI window' : undefined}
            className={`px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3 shrink-0 select-none ${isDesktop ? (draggingTarget === 'drawer' ? 'cursor-grabbing' : 'cursor-grab') : ''
              } ${isDesktop ? 'touch-none' : ''}`}
            style={{
              background: `linear-gradient(135deg, ${hexToRgba(deptColor, 0.16)}, rgba(15,23,42,0.4))`,
            }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {isDesktop && <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 -ml-1" />}
                <Sparkles className="w-4 h-4 shrink-0" style={{ color: deptColor }} />
                <h2 className="text-sm font-black tracking-widest uppercase text-white truncate">
                  SASP AI
                </h2>
              </div>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${meta.badgeClass}`}>
                  <TierIcon className="w-3 h-3" />
                  {meta.label}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium text-slate-400 bg-slate-900/80 border border-slate-800">
                  <Lock className="w-2.5 h-2.5" />
                  Read-Only
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    stop();
                    setMessages([]);
                  }}
                  title="Clear conversation"
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Assistant"
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-center text-center px-3 space-y-5">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center border"
                  style={{
                    backgroundColor: hexToRgba(deptColor, 0.14),
                    borderColor: hexToRgba(deptColor, 0.35),
                    color: deptColor,
                  }}
                >
                  <TierIcon className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-white">
                    Welcome, {profile.name}
                  </p>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                    {meta.scopeNote} Permissions are enforced server-side against your live roster record.
                  </p>
                </div>
                <div className="w-full space-y-2 pt-1">
                  {meta.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleSubmit(suggestion)}
                      className="w-full text-left text-xs text-slate-300 hover:text-white bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 rounded-xl px-3.5 py-2.5 transition-all"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((message) => {
                  const isUser = message.role === 'user';
                  const toolParts = message.parts.filter(isToolUIPart);
                  const textParts = message.parts.filter(isTextUIPart);
                  const combinedText = textParts.map((part) => part.text).join('');

                  return (
                    <div
                      key={message.id}
                      className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
                        {isUser ? profile.name : 'SASP AI'}
                      </span>

                      {!isUser && toolParts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-0.5 max-w-[92%]">
                          {toolParts.map((part, idx) => {
                            const toolName = getToolOrDynamicToolName(part);
                            const label = TOOL_LABELS[toolName] || toolName;
                            const done = part.state === 'output-available' || part.state === 'output-error';
                            return (
                              <span
                                key={`${message.id}-t-${idx}`}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-medium border ${part.state === 'output-error'
                                    ? 'bg-rose-500/10 text-rose-300 border-rose-500/20'
                                    : 'bg-slate-900/80 text-slate-400 border-slate-800'
                                  }`}
                              >
                                {!done && <Loader2 className="w-3 h-3 animate-spin" />}
                                <span>{label}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {combinedText && (
                        <div
                          className={`max-w-[92%] rounded-2xl px-4 py-3 ${isUser
                              ? 'text-white text-[13px] leading-relaxed rounded-tr-sm border'
                              : 'bg-slate-900/75 border border-white/10 rounded-tl-sm'
                            }`}
                          style={
                            isUser
                              ? {
                                backgroundColor: hexToRgba(deptColor, 0.2),
                                borderColor: hexToRgba(deptColor, 0.4),
                              }
                              : undefined
                          }
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap break-words">{combinedText}</p>
                          ) : (
                            <MessageContent
                              text={combinedText}
                              onInternalNavigate={handleInternalNavigate}
                              onQuickReply={(choice) => handleSubmit(choice)}
                              quickReplyDisabled={isBusy}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                {status === 'submitted' && (
                  <div className="flex items-center gap-2 text-xs text-slate-400 px-2 py-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: deptColor }} />
                    <span>Verifying access & querying records...</span>
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-start justify-between gap-3">
                    <p className="text-xs text-rose-300 leading-relaxed break-words">
                      {getReadableErrorMessage(error)}
                    </p>
                    <button
                      type="button"
                      onClick={() => regenerate()}
                      className="inline-flex items-center gap-1 shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retry
                    </button>
                  </div>
                )}
              </>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit();
            }}
            className="p-3 border-t border-white/10 bg-slate-950/90 shrink-0"
          >
            <div className="flex items-end gap-2 bg-slate-900/90 border border-slate-800 focus-within:border-slate-600 rounded-2xl p-2 transition-colors">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={
                  tier === 'officer'
                    ? 'Ask about your profile, links, LOA, strikes...'
                    : 'Ask about officers, LOAs, strikes, dossiers...'
                }
                disabled={isBusy}
                className="flex-1 bg-transparent resize-none text-sm text-white placeholder:text-slate-500 focus:outline-none px-2 py-1.5 max-h-28 disabled:opacity-60"
              />
              {isBusy ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  aria-label="Stop generation"
                  className="p-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition-colors shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="p-2.5 rounded-xl text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  style={{
                    backgroundColor: input.trim() ? deptColor : 'rgba(51,65,85,0.7)',
                  }}
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-slate-500 text-center mt-2">
              RBAC enforced server-side • Read-only • Queries are audit-logged
            </p>
          </form>
        </div>
      )}
    </>
  );
}
