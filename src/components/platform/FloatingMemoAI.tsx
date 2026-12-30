import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  History,
  Maximize2,
  MessageSquare,
  Minus,
  Plus,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { MemoAiMark } from './MemoAiLogo';
import {
  appendConversationMessage,
  createConversation,
  fetchMemoAiContext,
  listConversationMessages,
  listUserConversations,
  recordMonotonicUsage,
  ROLE_LABELS_AR,
  streamMemoAiChat,
  type MemoAiContextResponse,
  type MemoAiConversation,
  type MemoAiMessage,
} from '../../platform/memoAi';
import { usePlatform } from '../../platform/PlatformContext';

const WELCOME_DISMISSED_KEY = 'memostore_floating_memo_ai_welcome_dismissed';

// Safe React text formatting (no dangerouslySetInnerHTML)
function renderInlineTokens(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#20254A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          dir="ltr"
          className="px-1 py-0.5 rounded bg-[#EEF0FD] text-[#3346D3] text-[11px] font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function MiniFormattedText({ text }: { text: string }) {
  const safeText = typeof text === 'string' ? text : '';
  const lines = safeText.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-[1.7] text-[#26324B] break-words">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-0.5" />;
        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const clean = line.replace(/^#{1,3}\s+/, '');
          return (
            <p key={i} className="font-extrabold text-[#20254A] text-[13px]">
              {renderInlineTokens(clean)}
            </p>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-1.5 ps-0.5">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#3346D3] shrink-0" />
              <p className="flex-1">{renderInlineTokens(line.slice(2))}</p>
            </div>
          );
        }
        const ordered = line.match(/^(\d+)[.)]\s+(.*)$/);
        if (ordered) {
          return (
            <div key={i} className="flex items-start gap-1.5 ps-0.5">
              <span className="text-[11px] font-extrabold text-[#3346D3] tabular-nums mt-0.5 shrink-0">
                {ordered[1]}.
              </span>
              <p className="flex-1">{renderInlineTokens(ordered[2])}</p>
            </div>
          );
        }
        return <p key={i}>{renderInlineTokens(line)}</p>;
      })}
    </div>
  );
}

// Local error boundary so an unexpected error inside Memo AI never crashes the main platform
class MemoAiWidgetErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('[Memo AI Widget] Caught unexpected render error:', error?.message || String(error));
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-40 w-[calc(100vw-2rem)] sm:w-[340px] bg-white rounded-2xl border border-[#E5484D]/35 shadow-[0_14px_38px_rgba(32,37,74,0.18)] p-4 text-center space-y-2.5"
        >
          <AlertTriangle className="w-6 h-6 text-[#E5484D] mx-auto" />
          <p className="text-xs font-bold text-[#20254A]">تعذر عرض نافذة Memo AI مؤقتاً</p>
          <p className="text-[11px] text-[#55607A]">المنصة تعمل بشكل طبيعي. يمكنك إعادة المحاولة الآن.</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="px-4 py-1.5 text-xs ds-btn-primary cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function FloatingMemoAI() {
  const { user, authReady, currentPath, navigate, showToast } = usePlatform();
  const basePath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  // Panel state (kept mounted at App root so state persists seamlessly across route changes)
  const [panelState, setPanelState] = useState<'closed' | 'open' | 'minimized'>('closed');
  const panelStateRef = useRef<'closed' | 'open' | 'minimized'>('closed');
  panelStateRef.current = panelState;
  const [showWelcomeTip, setShowWelcomeTip] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Memo AI state (loaded once per user session; NEVER re-fetched on open/close)
  const [ctx, setCtx] = useState<MemoAiContextResponse | null>(null);
  const [ctxLoading, setCtxLoading] = useState(false);
  const [ctxError, setCtxError] = useState('');
  const loadedForUidRef = useRef<string | null>(null);
  const inFlightLoadRef = useRef(false);
  const activeUidRef = useRef<string | null>(null);

  const [conversations, setConversations] = useState<MemoAiConversation[]>([]);
  const [convsError, setConvsError] = useState('');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MemoAiMessage[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);
  const [msgsError, setMsgsError] = useState('');

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Track current authenticated UID for stale-request cancellation
  activeUidRef.current = user?.uid ?? null;

  // Clear state strictly whenever user logs out or switches account (data isolation)
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      abortRef.current?.abort();
      loadedForUidRef.current = null;
      inFlightLoadRef.current = false;
      setCtx(null);
      setCtxLoading(false);
      setCtxError('');
      setConversations([]);
      setConvsError('');
      setActiveConvId(null);
      setMessages([]);
      setMsgsError('');
      setInput('');
      setStreaming(false);
      setStreamingText('');
      setChatError('');
      setLastFailedPrompt(null);
      setPanelState('closed');
      setHistoryOpen(false);
      return;
    }
    if (loadedForUidRef.current && loadedForUidRef.current !== user.uid) {
      abortRef.current?.abort();
      loadedForUidRef.current = null;
      inFlightLoadRef.current = false;
      setCtx(null);
      setCtxLoading(false);
      setCtxError('');
      setConversations([]);
      setConvsError('');
      setActiveConvId(null);
      setMessages([]);
      setMsgsError('');
      setInput('');
      setStreaming(false);
      setStreamingText('');
      setChatError('');
      setLastFailedPrompt(null);
    }
  }, [authReady, user]);

  // Show polite first-appearance welcome bubble once per session for signed-in users
  useEffect(() => {
    if (!authReady || !user || basePath === '/memo-ai') {
      setShowWelcomeTip(false);
      return;
    }
    try {
      const dismissed = sessionStorage.getItem(WELCOME_DISMISSED_KEY);
      if (dismissed === '1') return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      if (panelStateRef.current === 'closed') {
        setShowWelcomeTip(true);
      }
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [authReady, user, basePath]);

  const dismissWelcomeTip = () => {
    setShowWelcomeTip(false);
    try {
      sessionStorage.setItem(WELCOME_DISMISSED_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  // Fetch Memo AI context & conversation list strictly ONCE per user session on first open
  const ensureLoadedOnce = useCallback(
    async (force = false) => {
      if (!authReady || !user) return;
      if (!force && loadedForUidRef.current === user.uid) return;
      if (inFlightLoadRef.current) return;

      if (!user.emailVerified) {
        setCtxLoading(false);
        setCtxError('يرجى تأكيد بريدك الإلكتروني أولاً لاستخدام مساعد Memo AI.');
        return;
      }

      const requestUid = user.uid;
      inFlightLoadRef.current = true;
      setCtxLoading(true);
      setCtxError('');
      setConvsError('');
      try {
        const [contextRes, convList] = await Promise.all([
          fetchMemoAiContext(user),
          listUserConversations(requestUid).catch((err) => {
            console.error('[Memo AI Widget] Failed to load conversations list:', err?.message || String(err));
            if (activeUidRef.current === requestUid) {
              setConvsError('تعذر تحميل سجل المحادثات السابقة حالياً.');
            }
            return [] as MemoAiConversation[];
          }),
        ]);
        if (activeUidRef.current !== requestUid) return;
        loadedForUidRef.current = requestUid;
        setCtx(contextRes);
        setConversations(convList);
      } catch (err: any) {
        console.error('[Memo AI Widget] Failed to load context:', err?.message || String(err));
        if (activeUidRef.current !== requestUid) return;
        setCtxError(err?.message || 'تعذر الاتصال بمساعد Memo AI حالياً. يرجى المحاولة مرة أخرى.');
      } finally {
        inFlightLoadRef.current = false;
        if (activeUidRef.current === requestUid) {
          setCtxLoading(false);
        }
      }
    },
    [authReady, user]
  );

  useEffect(() => {
    if (
      panelState === 'open' &&
      authReady &&
      user &&
      loadedForUidRef.current !== user.uid &&
      !inFlightLoadRef.current &&
      !ctxError
    ) {
      ensureLoadedOnce(false);
    }
  }, [panelState, authReady, user, ctxError, ensureLoadedOnce]);

  useEffect(() => {
    if (panelState === 'open') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, streamingText, chatError, panelState]);

  const handleToggleButton = () => {
    dismissWelcomeTip();
    setPanelState((prev) => (prev === 'open' ? 'minimized' : 'open'));
  };

  const handleMinimize = () => {
    setHistoryOpen(false);
    setPanelState('minimized');
  };

  const handleClose = () => {
    setHistoryOpen(false);
    setPanelState('closed');
  };

  const handleNewChat = () => {
    if (streaming) abortRef.current?.abort();
    setActiveConvId(null);
    setMessages([]);
    setMsgsError('');
    setStreamingText('');
    setChatError('');
    setLastFailedPrompt(null);
    setHistoryOpen(false);
  };

  const handleSelectConversation = async (convId: string) => {
    if (!user || streaming) return;
    const requestUid = user.uid;
    setActiveConvId(convId);
    setHistoryOpen(false);
    setChatError('');
    setLastFailedPrompt(null);
    setMsgsError('');
    setMsgsLoading(true);
    try {
      const loaded = await listConversationMessages(convId, requestUid);
      if (activeUidRef.current !== requestUid) return;
      setMessages(loaded);
    } catch (err: any) {
      console.error('[Memo AI Widget] Failed to load conversation messages:', err?.message || String(err));
      if (activeUidRef.current !== requestUid) return;
      setMsgsError('تعذر تحميل رسائل هذه المحادثة. تحقق من الاتصال ثم أعد المحاولة.');
    } finally {
      if (activeUidRef.current === requestUid) {
        setMsgsLoading(false);
      }
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast('تعذر النسخ', 'error');
    }
  };

  const handleSend = async (overrideText?: string, isRetry = false) => {
    if (!user || !ctx || streaming) return;
    const text = (overrideText ?? input).trim();
    if (!text) return;

    if (!ctx.user?.role || !ctx.plan || !ctx.usage) {
      setChatError('بيانات جلسة Memo AI غير مكتملة. اضغط إعادة المحاولة أو حدّث النافذة.');
      return;
    }
    if (!ctx.enabled || !ctx.enabledForRole) {
      setChatError('خدمة Memo AI غير مفعّلة حالياً لحسابك.');
      return;
    }
    if (ctx.usage.dailyRemaining <= 0) {
      setChatError(`استهلكت حدك اليومي (${ctx.plan.dailyLimit} رسالة) في باقة ${ctx.plan.nameAr}.`);
      return;
    }
    if (ctx.usage.monthlyRemaining <= 0) {
      setChatError(`استهلكت حدك الشهري (${ctx.plan.monthlyLimit} رسالة) في باقة ${ctx.plan.nameAr}.`);
      return;
    }

    setChatError('');
    setLastFailedPrompt(null);
    setHistoryOpen(false);
    if (!isRetry) setInput('');

    const lastMsg = messages[messages.length - 1];
    const skipDuplicateUser = Boolean(isRetry && lastMsg && lastMsg.sender === 'user' && lastMsg.content.trim() === text);
    const historyBase = skipDuplicateUser ? messages.slice(0, -1) : messages;
    const historyForApi = historyBase
      .filter((m) => !m.isError)
      .map((m) => ({ sender: m.sender, content: m.content }));

    let convId = activeConvId;
    let currentMessages = [...messages];

    setStreaming(true);
    setStreamingText('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (!convId) {
        const created = await createConversation(user.uid, ctx.user.role, text);
        convId = created.id;
        setActiveConvId(convId);
        setConversations((prev) => [created, ...prev]);
      }

      if (!skipDuplicateUser) {
        const tempUserMsg: MemoAiMessage = {
          id: `fl_u_${Date.now()}`,
          conversationId: convId,
          userUid: user.uid,
          sender: 'user',
          content: text,
          model: ctx.model,
          isError: false,
        };
        currentMessages = [...currentMessages, tempUserMsg];
        setMessages(currentMessages);

        appendConversationMessage({
          conversationId: convId,
          userUid: user.uid,
          sender: 'user',
          content: text,
          model: ctx.model,
          nextCount: currentMessages.length,
        }).catch(() => {});
      }

      const result = await streamMemoAiChat({
        user,
        message: text,
        history: historyForApi,
        signal: controller.signal,
        onDelta: (delta) => setStreamingText((prev) => prev + delta),
      });

      const assistantMsg: MemoAiMessage = {
        id: `fl_a_${Date.now()}`,
        conversationId: convId,
        userUid: user.uid,
        sender: 'assistant',
        content: result.fullText,
        model: result.model,
        isError: false,
      };
      const finalMessages = [...currentMessages, assistantMsg];
      setMessages(finalMessages);
      setStreamingText('');
      setCtx((prev) => (prev ? { ...prev, usage: result.usage } : prev));

      setConversations((prev) => {
        const target = prev.find((c) => c.id === convId);
        if (!target) return prev;
        const updated = {
          ...target,
          messageCount: finalMessages.length,
          lastMessagePreview: result.fullText.replace(/\s+/g, ' ').slice(0, 120),
        };
        return [updated, ...prev.filter((c) => c.id !== convId)];
      });

      await Promise.all([
        appendConversationMessage({
          conversationId: convId,
          userUid: user.uid,
          sender: 'assistant',
          content: result.fullText,
          model: result.model,
          nextCount: finalMessages.length,
        }).catch(() => {}),
        recordMonotonicUsage(user.uid, ctx.user.role, ctx.plan.id).catch(() => {}),
      ]);
      setLastFailedPrompt(null);
    } catch (err: any) {
      setLastFailedPrompt(text);
      if (err?.name === 'AbortError') {
        setChatError('تم إيقاف الرد. لم يتم خصم أي رسالة من رصيدك.');
      } else {
        setChatError(err?.message || 'حدث خطأ أثناء توليد الرد. لم يتم خصم أي رسالة من رصيدك.');
      }
      setStreamingText('');
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Security & UX gate: never render for logged-out visitors or over the full-screen /memo-ai page
  if (!authReady || !user || basePath === '/memo-ai') {
    return null;
  }

  const hasActiveContext = messages.length > 0 || streaming;
  const safeRoleLabel = ctx?.user?.role ? ROLE_LABELS_AR[ctx.user.role] || 'مساعدك الذكي في MemoStore' : 'مساعدك الذكي في MemoStore';
  const safeUserName = ctx?.user?.name || user?.displayName || 'شريكنا';
  const safeShortcuts = Array.isArray(ctx?.shortcuts) ? ctx.shortcuts.slice(0, 3) : [];
  const safePlanName = ctx?.plan?.nameAr || 'المجانية';
  const safeDailyRemaining = typeof ctx?.usage?.dailyRemaining === 'number' ? ctx.usage.dailyRemaining : 0;

  return (
    <MemoAiWidgetErrorBoundary>
    <div dir="rtl" className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-40 flex flex-col items-end gap-3 pointer-events-none">
      {/* Mini Floating Chat Window */}
      {panelState === 'open' && (
        <div
          role="dialog"
          aria-label="مساعد Memo AI"
          className="pointer-events-auto w-[calc(100vw-2rem)] sm:w-[390px] h-[min(74vh,550px)] bg-white rounded-3xl border border-[#DCE1F2] shadow-[0_20px_60px_rgba(32,37,74,0.22)] flex flex-col overflow-hidden"
        >
          {/* Premium Header */}
          <div className="px-4 py-3 bg-[#20254A] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <MemoAiMark size={32} idPrefix="fl-mai-hdr" />
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight truncate flex items-center gap-1.5">
                  <span dir="ltr">Memo AI</span>
                  {ctx && <span className="w-1.5 h-1.5 rounded-full bg-[#27C6DA]" />}
                </p>
                <p className="text-[11px] text-[#C8D0EC] truncate">{safeRoleLabel}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleNewChat}
                title="محادثة جديدة"
                aria-label="محادثة جديدة"
                className="p-1.5 rounded-lg text-[#C8D0EC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen((p) => !p)}
                title="سجل المحادثات"
                aria-label="سجل المحادثات"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  historyOpen ? 'bg-white/15 text-[#27C6DA]' : 'text-[#C8D0EC] hover:text-white hover:bg-white/10'
                }`}
              >
                <History className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelState('minimized');
                  navigate('/memo-ai');
                }}
                title="فتح الصفحة الكاملة"
                aria-label="فتح صفحة Memo AI الكاملة"
                className="p-1.5 rounded-lg text-[#C8D0EC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleMinimize}
                title="تصغير النافذة"
                aria-label="تصغير النافذة"
                className="p-1.5 rounded-lg text-[#C8D0EC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleClose}
                title="إغلاق"
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-[#C8D0EC] hover:text-[#FF9EA1] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Optional Inline History List */}
          {historyOpen ? (
            <div className="flex-1 overflow-y-auto bg-[#F7F8FF] p-3 space-y-1.5">
              <div className="flex items-center justify-between px-1 pb-2">
                <p className="text-xs font-extrabold text-[#20254A]">سجل محادثاتك ({conversations.length})</p>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="text-[11px] font-bold text-[#3346D3] hover:underline cursor-pointer"
                >
                  العودة للدردشة
                </button>
              </div>
              {convsError ? (
                <div className="p-4 rounded-2xl bg-white border border-[#E5484D]/30 text-center space-y-2">
                  <AlertTriangle className="w-5 h-5 text-[#E5484D] mx-auto" />
                  <p className="text-xs font-semibold text-[#26324B]">{convsError}</p>
                  <button
                    type="button"
                    onClick={() => ensureLoadedOnce(true)}
                    className="px-3.5 py-1.5 text-[11px] ds-btn-primary cursor-pointer"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : conversations.length === 0 ? (
                <p className="text-xs text-[#7B849A] text-center py-8">لا توجد محادثات محفوظة بعد.</p>
              ) : (
                conversations.map((c) => {
                  const active = c.id === activeConvId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectConversation(c.id)}
                      className={`w-full text-start p-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#EEF0FD] border-[#3346D3]/35 text-[#20254A]'
                          : 'bg-white border-[#E7EAF3] hover:border-[#3346D3]/30 text-[#26324B]'
                      }`}
                    >
                      <p className="text-xs font-bold truncate flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#3346D3] shrink-0" />
                        <span className="truncate">{c.title}</span>
                      </p>
                      {c.lastMessagePreview && (
                        <p className="text-[11px] text-[#7B849A] mt-1 truncate">{c.lastMessagePreview}</p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            /* Chat Messages Body */
            <div className="flex-1 overflow-y-auto bg-[#F7F8FF] p-3.5 space-y-3.5">
              {ctxLoading ? (
                <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
                  <MemoAiMark size={44} className="animate-pulse" idPrefix="fl-mai-ld" />
                  <p className="text-xs font-semibold text-[#55607A]">جارٍ تجهيز Memo AI...</p>
                </div>
              ) : ctxError ? (
                <div className="p-4 rounded-2xl bg-white border border-[#E5484D]/30 text-center space-y-2.5">
                  <AlertTriangle className="w-6 h-6 text-[#E5484D] mx-auto" />
                  <p className="text-xs font-semibold text-[#26324B]">{ctxError}</p>
                  <button
                    type="button"
                    onClick={() => ensureLoadedOnce(true)}
                    className="px-4 py-1.5 text-xs ds-btn-primary cursor-pointer"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : ctx && (!ctx.enabled || !ctx.enabledForRole) ? (
                <div className="p-4 rounded-2xl bg-white border border-[#F59E0B]/35 text-center space-y-2">
                  <AlertTriangle className="w-6 h-6 text-[#B45309] mx-auto" />
                  <p className="text-xs font-bold text-[#20254A]">Memo AI متوقف مؤقتاً</p>
                  <p className="text-[11px] text-[#55607A]">
                    {!ctx.enabled
                      ? 'الخدمة متوقفة مؤقتاً من قِبل الإدارة.'
                      : 'الخدمة غير مفعّلة حالياً لهذا النوع من الحسابات.'}
                  </p>
                </div>
              ) : msgsLoading ? (
                <p className="text-xs text-[#7B849A] text-center py-8">جارٍ تحميل الرسائل...</p>
              ) : msgsError ? (
                <div className="p-4 rounded-2xl bg-white border border-[#E5484D]/30 text-center space-y-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#E5484D] mx-auto" />
                  <p className="text-xs font-semibold text-[#26324B]">{msgsError}</p>
                  <div className="flex items-center justify-center gap-2">
                    {activeConvId && (
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(activeConvId)}
                        className="px-3.5 py-1.5 text-xs ds-btn-primary cursor-pointer"
                      >
                        إعادة المحاولة
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="px-3.5 py-1.5 text-xs font-bold text-[#55607A] bg-[#F7F8FF] border border-[#DCE1F2] rounded-xl cursor-pointer"
                    >
                      محادثة جديدة
                    </button>
                  </div>
                </div>
              ) : messages.length === 0 && !streaming ? (
                <div className="space-y-4 py-2">
                  <div className="bg-white rounded-2xl p-4 border border-[#E7EAF3] shadow-xs space-y-1.5">
                    <p className="text-sm font-extrabold text-[#20254A]">
                      أهلاً يا {safeUserName} 👋
                    </p>
                    <p className="text-xs text-[#55607A] leading-relaxed">
                      أنا Memo AI — متصل ببيانات حسابك الفعلية. اسألني عن مبيعاتك، منتجاتك، أو خطة تسويق جاهزة!
                    </p>
                  </div>

                  {safeShortcuts.length > 0 && (
                    <div className="space-y-2">
                      {safeShortcuts.map((s) => (
                        <button
                          key={s.title}
                          type="button"
                          onClick={() => handleSend(s.prompt)}
                          className="w-full text-start p-3 rounded-xl bg-white border border-[#E7EAF3] hover:border-[#3346D3]/45 hover:bg-[#FAFBFD] transition-all cursor-pointer group"
                        >
                          <p className="text-xs font-extrabold text-[#20254A] group-hover:text-[#3346D3] flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#7657E8] shrink-0" />
                            <span>{s.title}</span>
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div key={msg.id} className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                      {!isUser && <MemoAiMark size={26} className="mt-0.5" idPrefix={`fl-m-${idx}`} />}
                      <div className={`max-w-[85%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 ${
                            isUser
                              ? 'ds-gradient-brand text-white text-[13px] leading-[1.6] rounded-te-sm'
                              : 'bg-white border border-[#E7EAF3] shadow-xs rounded-ts-sm'
                          }`}
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          ) : (
                            <MiniFormattedText text={msg.content} />
                          )}
                        </div>
                        {!isUser && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#7B849A] hover:text-[#3346D3] mt-1 px-1 cursor-pointer"
                          >
                            {copiedId === msg.id ? <Check className="w-3 h-3 text-[#16A36A]" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedId === msg.id ? 'تم النسخ' : 'نسخ'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {streaming && (
                <div className="flex items-start gap-2">
                  <MemoAiMark size={26} className="mt-0.5 animate-pulse" idPrefix="fl-mai-str" />
                  <div className="max-w-[85%] rounded-2xl rounded-ts-sm px-3.5 py-2.5 bg-white border border-[#3346D3]/20 shadow-xs">
                    {streamingText ? (
                      <MiniFormattedText text={streamingText} />
                    ) : (
                      <div className="flex items-center gap-1 py-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3346D3] animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#7657E8] animate-bounce [animation-delay:120ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#27C6DA] animate-bounce [animation-delay:240ms]" />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {chatError && (
                <div className="p-2.5 rounded-xl bg-[#FDECEC] border border-[#E5484D]/30 text-[11px] font-semibold text-[#B42318] space-y-2">
                  <div className="flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{chatError}</span>
                  </div>
                  {lastFailedPrompt && !streaming && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSend(lastFailedPrompt, true)}
                        className="px-3 py-1 rounded-lg bg-white border border-[#E5484D]/35 text-[#B42318] hover:bg-[#FFF5F5] text-[11px] font-bold cursor-pointer"
                      >
                        إعادة المحاولة
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div ref={endRef} />
            </div>
          )}

          {/* Compact Composer */}
          {!historyOpen && ctx && ctx.enabled && ctx.enabledForRole && (
            <div className="border-t border-[#E7EAF3] bg-white px-3 py-2.5 shrink-0 space-y-1.5">
              <div className="flex items-end gap-1.5 bg-[#F7F8FF] border border-[#D8DDF0] focus-within:border-[#3346D3] rounded-2xl p-1.5">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  maxLength={4000}
                  placeholder="اكتب سؤالك لـ Memo AI..."
                  className="flex-1 bg-transparent resize-none outline-none text-[13px] text-[#20254A] placeholder:text-[#8F9AC4] px-2 py-1.5 max-h-24 leading-relaxed"
                />
                {streaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    aria-label="إيقاف الرد"
                    className="p-2 rounded-xl bg-[#E5484D] text-white hover:opacity-90 cursor-pointer shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!input.trim()}
                    onClick={() => handleSend()}
                    aria-label="إرسال الرسالة"
                    className="p-2 rounded-xl ds-gradient-brand text-white hover:opacity-95 disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#7B849A] px-1">
                <span className="truncate">باقة: {safePlanName}</span>
                <span className="tabular-nums font-semibold shrink-0">{safeDailyRemaining} رسالة متبقية اليوم</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* First-appearance polite welcome bubble */}
      {panelState !== 'open' && showWelcomeTip && (
        <div className="pointer-events-auto relative max-w-[240px] bg-white border border-[#DCE1F2] rounded-2xl shadow-[0_10px_30px_rgba(32,37,74,0.14)] px-3.5 py-2.5 text-xs text-[#20254A]">
          <button
            type="button"
            onClick={dismissWelcomeTip}
            aria-label="إخفاء الرسالة"
            className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#20254A] text-white flex items-center justify-center shadow cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleToggleButton}
            className="text-start cursor-pointer"
          >
            <p className="font-extrabold text-[#3346D3]">أهلاً بك! أنا Memo AI ✨</p>
            <p className="text-[11px] text-[#55607A] mt-0.5 leading-relaxed">
              اضغط هنا لو محتاج مساعدة سريعة في مبيعاتك أو منتجاتك.
            </p>
          </button>
        </div>
      )}

      {/* Floating Circular AI Button + Desktop Hover Label */}
      <div className="pointer-events-auto group relative flex items-center">
        <span
          className="hidden md:block absolute left-[calc(100%+10px)] whitespace-nowrap px-3 py-1.5 rounded-xl bg-[#20254A] text-white text-xs font-bold shadow-lg opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all pointer-events-none"
          dir="ltr"
        >
          Memo AI
        </span>

        <button
          type="button"
          onClick={handleToggleButton}
          aria-label={panelState === 'open' ? 'تصغير Memo AI' : 'فتح مساعد Memo AI'}
          title="Memo AI"
          className="relative w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full ds-gradient-brand text-white shadow-[0_10px_28px_rgba(51,70,211,0.42)] hover:shadow-[0_14px_34px_rgba(118,87,232,0.5)] hover:scale-105 active:scale-95 transition-all flex items-center justify-center cursor-pointer ring-2 ring-white/90"
        >
          {/* Subtle non-distracting pulse ring when closed */}
          {panelState !== 'open' && (
            <span className="absolute inset-0 rounded-full bg-[#27C6DA]/25 animate-ping [animation-duration:3.2s] pointer-events-none" />
          )}

          {panelState === 'open' ? (
            <Minus className="w-6 h-6 relative z-10" />
          ) : (
            <Bot className="w-7 h-7 relative z-10" />
          )}

          {/* Subtle cyan indicator dot when streaming or minimized with active chat */}
          {panelState !== 'open' && (
            <span
              className={`absolute top-1 right-1 w-3 h-3 rounded-full border-2 border-white z-20 ${
                streaming ? 'bg-[#F59E0B] animate-pulse' : hasActiveContext ? 'bg-[#16A36A]' : 'bg-[#27C6DA]'
              }`}
            />
          )}
        </button>
      </div>
    </div>
    </MemoAiWidgetErrorBoundary>
  );
}
