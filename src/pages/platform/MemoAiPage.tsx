import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  ImagePlus,
  Menu,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { MemoAiMark } from '../../components/platform/MemoAiLogo';
import {
  appendConversationMessage,
  createConversation,
  deleteConversationWithMessages,
  fetchMemoAiContext,
  fetchPaymentStatus,
  listConversationMessages,
  listUserConversations,
  recordMonotonicUsage,
  ROLE_LABELS_AR,
  startPaymobCheckout,
  streamMemoAiChat,
  type MemoAiContextResponse,
  type MemoAiConversation,
  type MemoAiMessage,
  type MemoAiPlanConfig,
  type PaymobStatusResponse,
} from '../../platform/memoAi';
import { usePlatform } from '../../platform/PlatformContext';

// Safe React markdown-lite renderer (ZERO dangerouslySetInnerHTML)
function renderInline(line: string): React.ReactNode[] {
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
          className="px-1.5 py-0.5 rounded bg-[#EEF0FD] text-[#3346D3] text-[12px] font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-2 text-[14px] leading-[1.8] text-[#26324B] break-words">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="text-sm font-extrabold text-[#20254A] pt-1">
              {renderInline(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="text-[15px] font-extrabold text-[#20254A] pt-1.5">
              {renderInline(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h3 key={i} className="text-base font-extrabold text-[#20254A] pt-1.5">
              {renderInline(line.slice(2))}
            </h3>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
          return (
            <div key={i} className="flex items-start gap-2 ps-1">
              <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#3346D3] shrink-0" />
              <p className="flex-1">{renderInline(line.slice(2))}</p>
            </div>
          );
        }
        const orderedMatch = line.match(/^(\d+)[.)]\s+(.*)$/);
        if (orderedMatch) {
          return (
            <div key={i} className="flex items-start gap-2 ps-1">
              <span className="text-xs font-extrabold text-[#3346D3] tabular-nums mt-1 shrink-0 min-w-[18px]">
                {orderedMatch[1]}.
              </span>
              <p className="flex-1">{renderInline(orderedMatch[2])}</p>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export function MemoAiPage() {
  const { user, authReady, isAdmin, merchantProfile, affiliateProfile, navigate, showToast, signInWithGoogle, authBusy } =
    usePlatform();

  const [ctx, setCtx] = useState<MemoAiContextResponse | null>(null);
  const [ctxLoading, setCtxLoading] = useState(true);
  const [ctxError, setCtxError] = useState('');

  const [conversations, setConversations] = useState<MemoAiConversation[]>([]);
  const [convsLoading, setConvsLoading] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MemoAiMessage[]>([]);
  const [msgsLoading, setMsgsLoading] = useState(false);

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MemoAiConversation | null>(null);
  const [attachment, setAttachment] = useState<{ data: string; mimeType: string; name: string } | null>(null);
  const [payStatus, setPayStatus] = useState<PaymobStatusResponse | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutMsg, setCheckoutMsg] = useState<{ type: 'ok' | 'err'; text: string; url?: string | null } | null>(null);
  const [walletPhone, setWalletPhone] = useState('');
  const [walletPlanId, setWalletPlanId] = useState<'pro' | 'premium' | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (plansOpen && user) {
      setCheckoutMsg(null);
      fetchPaymentStatus(user)
        .then(setPayStatus)
        .catch(() => setPayStatus(null));
    }
  }, [plansOpen, user]);

  const handlePaymobCheckout = async (planId: 'pro' | 'premium', paymentMethod: 'card' | 'wallet') => {
    if (!user) return;
    setCheckoutBusy(`${planId}:${paymentMethod}`);
    setCheckoutMsg(null);
    try {
      const res = await startPaymobCheckout({
        user,
        planId,
        paymentMethod,
        walletPhone: paymentMethod === 'wallet' ? walletPhone : undefined,
      });
      setCheckoutMsg({
        type: 'ok',
        text: res.message,
        url: res.checkoutUrl || res.redirectUrl || null,
      });
    } catch (err: any) {
      setCheckoutMsg({
        type: 'err',
        text: err?.message || 'تعذر بدء الدفع الإلكتروني حالياً.',
      });
    } finally {
      setCheckoutBusy(null);
    }
  };

  const dashboardBackPath = useMemo(() => {
    if (isAdmin) return '/admin';
    if (merchantProfile) return '/merchant';
    if (affiliateProfile) return '/affiliate';
    return '/';
  }, [isAdmin, merchantProfile, affiliateProfile]);

  const loadContextAndConversations = useCallback(async () => {
    if (!user) return;
    if (!user.emailVerified) {
      setCtxError('يرجى تأكيد بريدك الإلكتروني أولاً لاستخدام مساعد Memo AI.');
      setCtxLoading(false);
      setConvsLoading(false);
      return;
    }
    setCtxLoading(true);
    setCtxError('');
    setConvsLoading(true);
    try {
      const [contextRes, convList] = await Promise.all([
        fetchMemoAiContext(user),
        listUserConversations(user.uid).catch((err) => {
          console.error('[Memo AI Page] Failed to load conversations:', err?.message || String(err));
          return [] as MemoAiConversation[];
        }),
      ]);
      setCtx(contextRes);
      setConversations(convList);
    } catch (err: any) {
      console.error('[Memo AI Page] Failed to load context:', err?.message || String(err));
      setCtxError(err?.message || 'تعذر تحميل إعدادات Memo AI.');
    } finally {
      setCtxLoading(false);
      setConvsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      loadContextAndConversations();
    } else if (authReady && !user) {
      setCtxLoading(false);
    }
  }, [authReady, user, loadContextAndConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, chatError]);

  const handleSelectConversation = async (convId: string) => {
    if (!user || streaming) return;
    setActiveConvId(convId);
    setSidebarOpen(false);
    setChatError('');
    setMsgsLoading(true);
    try {
      const loaded = await listConversationMessages(convId, user.uid);
      setMessages(loaded);
    } catch {
      showToast('تعذر تحميل رسائل المحادثة', 'error');
    } finally {
      setMsgsLoading(false);
    }
  };

  const handleNewChat = () => {
    if (streaming) abortRef.current?.abort();
    setActiveConvId(null);
    setMessages([]);
    setStreamingText('');
    setChatError('');
    setAttachment(null);
    setSidebarOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteConversationWithMessages(deleteTarget.id, user.uid);
      setConversations((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (activeConvId === deleteTarget.id) {
        setActiveConvId(null);
        setMessages([]);
      }
      showToast('تم حذف المحادثة بنجاح', 'success');
    } catch {
      showToast('تعذر حذف المحادثة', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      showToast('تعذر النسخ', 'error');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('يُسمح فقط بإرفاق صور JPG أو PNG أو WebP', 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('الحد الأقصى لحجم الصورة هو 2 ميجابايت', 'error');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({ data: reader.result, mimeType: file.type, name: file.name });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async (overrideText?: string, isRegenerate = false) => {
    if (!user || !ctx || streaming) return;
    const text = (overrideText ?? input).trim();
    if (!text) return;

    if (!ctx.enabled || !ctx.enabledForRole) {
      setChatError('خدمة Memo AI غير مفعّلة حالياً لحسابك.');
      return;
    }
    if (ctx.usage.dailyRemaining <= 0) {
      setChatError(`استهلكت حدك اليومي (${ctx.plan.dailyLimit} رسالة). يمكنك طلب ترقية الباقة أو المتابعة غداً.`);
      return;
    }
    if (ctx.usage.monthlyRemaining <= 0) {
      setChatError(`استهلكت حدك الشهري (${ctx.plan.monthlyLimit} رسالة). يمكنك طلب ترقية الباقة.`);
      return;
    }

    setChatError('');
    if (!isRegenerate) setInput('');
    const activeAttachment = attachment;
    setAttachment(null);

    const historyForApi = (isRegenerate ? messages.slice(0, -1) : messages)
      .filter((m) => !m.isError)
      .map((m) => ({ sender: m.sender, content: m.content }));

    let convId = activeConvId;
    let currentMessages = isRegenerate ? messages.slice(0, -1) : [...messages];

    setStreaming(true);
    setStreamingText('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // Create conversation doc if first message
      if (!convId) {
        const created = await createConversation(user.uid, ctx.user.role, text);
        convId = created.id;
        setActiveConvId(convId);
        setConversations((prev) => [created, ...prev]);
      }

      // Persist user message (unless regenerating the last assistant reply)
      if (!isRegenerate) {
        const tempUserMsg: MemoAiMessage = {
          id: `temp_u_${Date.now()}`,
          conversationId: convId,
          userUid: user.uid,
          sender: 'user',
          content: activeAttachment ? `${text}\n\n[مرفق صورة: ${activeAttachment.name}]` : text,
          model: ctx.model,
          isError: false,
        };
        currentMessages = [...currentMessages, tempUserMsg];
        setMessages(currentMessages);

        appendConversationMessage({
          conversationId: convId,
          userUid: user.uid,
          sender: 'user',
          content: tempUserMsg.content,
          model: ctx.model,
          nextCount: currentMessages.length,
        }).catch(() => {});
      }

      const result = await streamMemoAiChat({
        user,
        message: text,
        history: historyForApi,
        attachment: activeAttachment ? { data: activeAttachment.data, mimeType: activeAttachment.mimeType } : null,
        signal: controller.signal,
        onDelta: (delta) => setStreamingText((prev) => prev + delta),
      });

      const assistantMsg: MemoAiMessage = {
        id: `temp_a_${Date.now()}`,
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

      // Update live quota snapshot from server response
      setCtx((prev) => (prev ? { ...prev, usage: result.usage } : prev));

      // Move active conversation to top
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

      // Persist assistant message & monotonic usage counter (ONLY after successful response)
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
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setChatError('تم إيقاف الرد بناءً على طلبك. لم يتم خصم أي رسالة من رصيدك.');
      } else {
        setChatError(err?.message || 'حدث خطأ أثناء توليد الرد. لم يتم خصم أي رسالة من رصيدك.');
      }
      setStreamingText('');
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleRegenerateLast = () => {
    if (streaming || messages.length === 0) return;
    const lastUser = [...messages].reverse().find((m) => m.sender === 'user');
    if (!lastUser) return;
    const cleanedText = lastUser.content.replace(/\n\n\[مرفق صورة: .*\]$/, '').trim();
    if (!cleanedText) return;
    handleSend(cleanedText, true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!authReady) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F7F8FF] flex items-center justify-center text-sm text-[#55607A]">
        جارٍ التحقق من الحساب...
      </div>
    );
  }

  if (!user) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F7F8FF] flex items-center justify-center px-4">
        <div className="max-w-md w-full ds-card p-8 text-center space-y-5">
          <MemoAiMark size={64} className="mx-auto" idPrefix="mai-auth" />
          <div>
            <h1 className="text-2xl font-extrabold text-[#20254A]">Memo AI</h1>
            <p className="text-sm text-[#55607A] mt-2 leading-relaxed">
              مساعدك الذكي داخل MemoStore Affiliate لتحليل بياناتك الفعلية وزيادة مبيعاتك وعمولاتك. سجّل دخولك للمتابعة.
            </p>
          </div>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => signInWithGoogle()}
            className="w-full py-3 text-sm ds-btn-primary cursor-pointer disabled:opacity-60"
          >
            {authBusy ? 'جارٍ تسجيل الدخول...' : 'الدخول عبر حساب Google'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs font-semibold text-[#55607A] hover:text-[#3346D3] cursor-pointer"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  const dailyPct = ctx && ctx.plan.dailyLimit > 0 ? Math.min(100, Math.round((ctx.usage.dailyUsed / ctx.plan.dailyLimit) * 100)) : 0;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#20254A] text-white">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <MemoAiMark size={32} idPrefix="mai-sb" />
          <div className="min-w-0">
            <p className="font-brand font-extrabold text-base leading-none truncate" dir="ltr">
              Memo <span className="text-[#27C6DA]">AI</span>
            </p>
            <p className="text-[10px] text-[#9BA7D1] mt-1 truncate">MemoStore Affiliate</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 text-[#C8D0EC] hover:text-white cursor-pointer"
          aria-label="إغلاق القائمة"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={handleNewChat}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl ds-gradient-brand text-white text-sm font-bold shadow-[0_6px_16px_rgba(51,70,211,0.35)] hover:opacity-95 transition-opacity cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>محادثة جديدة</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 space-y-1">
        <p className="px-2 py-1 text-[11px] font-semibold text-[#8F9AC4]">سجل المحادثات</p>
        {convsLoading ? (
          <p className="px-2 py-4 text-xs text-[#9BA7D1]">جارٍ تحميل السجل...</p>
        ) : conversations.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[#9BA7D1] leading-relaxed">
            لا توجد محادثات محفوظة بعد. ابدأ أول سؤال الآن!
          </p>
        ) : (
          conversations.map((conv) => {
            const active = conv.id === activeConvId;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1.5 rounded-xl px-2.5 py-2 transition-colors ${
                  active ? 'bg-white/14 text-white' : 'text-[#C8D0EC] hover:bg-white/[0.07]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectConversation(conv.id)}
                  className="flex-1 min-w-0 flex items-center gap-2 text-start cursor-pointer"
                >
                  <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#27C6DA]' : 'text-[#8F9AC4]'}`} />
                  <span className="text-xs font-semibold truncate">{conv.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(conv)}
                  aria-label="حذف المحادثة"
                  className="opacity-70 group-hover:opacity-100 p-1 text-[#9BA7D1] hover:text-[#FF9EA1] cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Quota & Plan Summary */}
      {ctx && (
        <div className="p-3 border-t border-white/10 space-y-2.5 shrink-0">
          <div className="p-3 rounded-xl bg-white/[0.06] border border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#27C6DA] flex items-center gap-1">
                <Crown className="w-3.5 h-3.5" />
                {ctx.plan.nameAr}
              </span>
              <span className="font-mono-num tabular-nums text-[11px] text-[#C8D0EC]">
                {ctx.usage.dailyRemaining} متبقي اليوم
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#27C6DA] transition-all"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
            <p className="text-[11px] text-[#9BA7D1] tabular-nums">
              اليوم: {ctx.usage.dailyUsed}/{ctx.plan.dailyLimit} · الشهر: {ctx.usage.monthlyUsed}/{ctx.plan.monthlyLimit}
            </p>
            <button
              type="button"
              onClick={() => setPlansOpen(true)}
              className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-bold text-white transition-colors cursor-pointer"
            >
              عرض الباقات والترقية
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate(dashboardBackPath)}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs font-semibold text-[#C8D0EC] hover:text-white hover:bg-white/[0.08] rounded-xl transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للوحة التحكم</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div dir="rtl" className="h-screen w-full bg-[#F7F8FF] text-[#26324B] flex overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 h-full shadow-[2px_0_24px_rgba(32,37,74,0.12)]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#20254A]/55 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">{sidebarContent}</div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-6 bg-white/95 backdrop-blur-md border-b border-[#E7EAF3] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 text-[#20254A] hover:bg-[#EEF0FD] rounded-xl cursor-pointer"
              aria-label="فتح سجل المحادثات"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <MemoAiMark size={30} className="lg:hidden" idPrefix="mai-hdr" />
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[#20254A] truncate flex items-center gap-2">
                  <span>Memo AI</span>
                  {ctx && (
                    <span className="text-xs font-semibold text-[#3346D3]">
                      · {ROLE_LABELS_AR[ctx.user.role]}
                    </span>
                  )}
                </h1>
                <p className="text-[11px] text-[#7B849A] truncate">
                  {ctx ? `متصل ببيانات حسابك الفعلية · نموذج ${ctx.model}` : 'جارٍ الاتصال ببيانات حسابك...'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {ctx && (
              <button
                type="button"
                onClick={() => setPlansOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E7EAF3] bg-[#F7F8FF] text-xs font-bold text-[#20254A] hover:border-[#3346D3]/35 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#7657E8]" />
                <span>{ctx.usage.dailyRemaining} رسالة متبقية</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#3346D3] bg-[#EEF0FD] hover:bg-[#E1E5FC] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">جديدة</span>
            </button>
          </div>
        </header>

        {/* Scrollable Chat Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {ctxLoading ? (
              <div className="py-16 text-center space-y-3">
                <MemoAiMark size={48} className="mx-auto animate-pulse" idPrefix="mai-ld" />
                <p className="text-sm font-semibold text-[#55607A]">جارٍ تجهيز Memo AI وقراءة بيانات حسابك...</p>
              </div>
            ) : ctxError ? (
              <div className="ds-card border-[#E5484D]/35 p-6 text-center space-y-3">
                <AlertTriangle className="w-8 h-8 text-[#E5484D] mx-auto" />
                <p className="text-sm font-bold text-[#20254A]">{ctxError}</p>
                <button
                  type="button"
                  onClick={loadContextAndConversations}
                  className="px-4 py-2 text-xs ds-btn-primary cursor-pointer"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : ctx && (!ctx.enabled || !ctx.enabledForRole) ? (
              <div className="ds-card border-[#F59E0B]/40 p-8 text-center space-y-3">
                <AlertTriangle className="w-10 h-10 text-[#B45309] mx-auto" />
                <h2 className="text-lg font-extrabold text-[#20254A]">Memo AI متوقف مؤقتاً</h2>
                <p className="text-sm text-[#55607A]">
                  {!ctx.enabled
                    ? 'تم إيقاف خدمة Memo AI مؤقتاً من قِبل إدارة المنصة.'
                    : 'خدمة Memo AI غير مفعّلة حالياً لهذا النوع من الحسابات.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate(dashboardBackPath)}
                  className="px-5 py-2.5 text-xs ds-btn-primary cursor-pointer"
                >
                  العودة للوحة التحكم
                </button>
              </div>
            ) : msgsLoading ? (
              <div className="py-12 text-center text-sm text-[#55607A]">جارٍ تحميل المحادثة...</div>
            ) : messages.length === 0 && !streaming ? (
              /* Welcome Empty State */
              <div className="py-6 sm:py-10 space-y-8">
                <div className="text-center space-y-3">
                  <MemoAiMark size={64} className="mx-auto shadow-lg rounded-2xl" idPrefix="mai-hero" />
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#20254A]">
                    أهلاً يا {ctx?.user.name} 👋
                  </h2>
                  <p className="text-sm sm:text-base text-[#55607A] max-w-xl mx-auto leading-relaxed">
                    أنا <span className="font-bold text-[#3346D3]">Memo AI</span> — متصل ببيانات حسابك الحقيقية في
                    MemoStore Affiliate لمساعدتك في التحليل والتسويق واتخاذ القرارات بالعامية المصرية أو الفصحى أو الإنجليزية.
                  </p>
                  {ctx && !ctx.serviceConfigured && (
                    <div className="max-w-lg mx-auto p-3.5 rounded-xl bg-[#FEF6E7] border border-[#F59E0B]/35 text-xs font-semibold text-[#B45309] space-y-2">
                      <p>
                        تنبيه للإدارة: مفتاح <span dir="ltr" className="font-mono font-bold">GEMINI_API_KEY</span> غير مهيأ بعد في متغيرات البيئة على الخادم (Vercel Environment Variables / Secrets). لن تعمل الردود حتى تتم إضافته وإعادة النشر.
                      </p>
                      <button
                        type="button"
                        onClick={loadContextAndConversations}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#F59E0B]/40 text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                      >
                        إعادة فحص الحالة
                      </button>
                    </div>
                  )}
                </div>

                {/* Role-Specific Smart Prompt Shortcuts */}
                {ctx && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {ctx.shortcuts.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        onClick={() => handleSend(s.prompt)}
                        className="text-start p-4 rounded-2xl bg-white border border-[#E7EAF3] hover:border-[#3346D3]/45 hover:shadow-[0_10px_24px_rgba(51,70,211,0.08)] transition-all cursor-pointer group"
                      >
                        <p className="text-sm font-extrabold text-[#20254A] group-hover:text-[#3346D3] flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#7657E8] shrink-0" />
                          <span>{s.title}</span>
                        </p>
                        <p className="text-xs text-[#55607A] mt-1.5 leading-relaxed line-clamp-2">{s.prompt}</p>
                      </button>
                    ))}
                  </div>
                )}

                <p className="text-center text-[11px] text-[#7B849A]">
                  خصوصية البيانات: يقرأ Memo AI فقط بيانات دورك المسموح بها ولا يطلب أبداً كلمات مرور أو بيانات دفع سرية.
                </p>
              </div>
            ) : (
              /* Messages List */
              <div className="space-y-5">
                {messages.map((msg, idx) => {
                  const isUser = msg.sender === 'user';
                  const isLastAssistant = !isUser && idx === messages.length - 1;
                  return (
                    <div key={msg.id} className={`flex items-start gap-3 ${isUser ? 'justify-start' : 'justify-start'}`}>
                      {isUser ? (
                        <div className="w-8 h-8 rounded-xl bg-[#20254A] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {(ctx?.user.name || 'أ').charAt(0)}
                        </div>
                      ) : (
                        <MemoAiMark size={32} className="mt-0.5" idPrefix={`mai-m-${idx}`} />
                      )}

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#7B849A] mb-1">
                          {isUser ? ctx?.user.name || 'أنت' : 'Memo AI'}
                        </p>
                        <div
                          className={`rounded-2xl px-4 py-3.5 ${
                            isUser
                              ? 'bg-[#EEF0FD] border border-[#3346D3]/15 text-[#20254A]'
                              : 'bg-white border border-[#E7EAF3] shadow-[0_2px_10px_rgba(32,37,74,0.04)]'
                          }`}
                        >
                          {isUser ? (
                            <p className="text-[14px] leading-[1.75] whitespace-pre-wrap break-words">{msg.content}</p>
                          ) : (
                            <FormattedMessageText text={msg.content} />
                          )}
                        </div>
                        {!isUser && (
                          <div className="flex items-center gap-3 mt-1.5 px-1">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7B849A] hover:text-[#3346D3] cursor-pointer"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-[#16A36A]" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedId === msg.id ? 'تم النسخ' : 'نسخ'}</span>
                            </button>
                            {isLastAssistant && (
                              <button
                                type="button"
                                disabled={streaming}
                                onClick={handleRegenerateLast}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7B849A] hover:text-[#3346D3] cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>إعادة التوليد</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {streaming && (
                  <div className="flex items-start gap-3">
                    <MemoAiMark size={32} className="mt-0.5 animate-pulse" idPrefix="mai-str" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#3346D3] mb-1">Memo AI يكتب الآن...</p>
                      <div className="rounded-2xl px-4 py-3.5 bg-white border border-[#3346D3]/20 shadow-sm">
                        {streamingText ? (
                          <FormattedMessageText text={streamingText} />
                        ) : (
                          <div className="flex items-center gap-1.5 py-1">
                            <span className="w-2 h-2 rounded-full bg-[#3346D3] animate-bounce" />
                            <span className="w-2 h-2 rounded-full bg-[#7657E8] animate-bounce [animation-delay:120ms]" />
                            <span className="w-2 h-2 rounded-full bg-[#27C6DA] animate-bounce [animation-delay:240ms]" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {chatError && (
              <div className="p-4 rounded-2xl bg-[#FDECEC] border border-[#E5484D]/30 text-sm font-semibold text-[#B42318] flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{chatError}</span>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        {/* Composer */}
        {ctx && ctx.enabled && ctx.enabledForRole && (
          <div className="border-t border-[#E7EAF3] bg-white px-4 sm:px-6 py-3 shrink-0">
            <div className="max-w-3xl mx-auto space-y-2">
              {attachment && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EEF0FD] border border-[#3346D3]/20 text-xs font-semibold text-[#3346D3]">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span className="truncate max-w-[200px]">{attachment.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="hover:text-[#E5484D] cursor-pointer"
                    aria-label="إزالة المرفق"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2 bg-[#F7F8FF] border border-[#D8DDF0] focus-within:border-[#3346D3] focus-within:ring-2 focus-within:ring-[#3346D3]/15 rounded-2xl p-2 transition-all">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="إرفاق صورة منتج أو إعلان (حتى 2MB)"
                  className="p-2.5 rounded-xl text-[#55607A] hover:text-[#3346D3] hover:bg-white transition-colors cursor-pointer shrink-0"
                  aria-label="إرفاق صورة"
                >
                  <ImagePlus className="w-5 h-5" />
                </button>

                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  maxLength={4000}
                  placeholder="اسأل Memo AI عن مبيعاتك أو منتجاتك أو خطة تسويق..."
                  className="flex-1 bg-transparent resize-none outline-none text-sm text-[#20254A] placeholder:text-[#8F9AC4] py-2 max-h-36 leading-relaxed"
                />

                {streaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="p-2.5 rounded-xl bg-[#E5484D] text-white hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                    aria-label="إيقاف الرد"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!input.trim()}
                    onClick={() => handleSend()}
                    className="p-2.5 rounded-xl ds-gradient-brand text-white shadow-sm hover:opacity-95 disabled:opacity-40 transition-opacity cursor-pointer shrink-0"
                    aria-label="إرسال الرسالة"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#7B849A] px-1">
                <span>Memo AI يعتمد على بيانات حسابك الفعلية ولا يخترع أرقاماً.</span>
                <span className="tabular-nums">باقة: {ctx.plan.nameAr}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Delete Conversation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#20254A]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-white rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-[#20254A]">تأكيد حذف المحادثة</h3>
            <p className="text-sm text-[#55607A]">
              هل أنت متأكد من حذف محادثة <span className="font-bold text-[#20254A]">"{deleteTarget.title}"</span> نهائياً؟
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-bold text-[#55607A] hover:bg-[#F7F8FF] rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-[#E5484D] hover:opacity-90 rounded-xl cursor-pointer"
              >
                حذف نهائي
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plans Modal */}
      {plansOpen && ctx && (
        <div className="fixed inset-0 z-50 bg-[#20254A]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-3xl w-full bg-white rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-extrabold text-[#20254A]">باقات Memo AI</h3>
                <p className="text-xs text-[#55607A] mt-1">
                  باقتك الحالية: <strong className="text-[#3346D3]">{ctx.plan.nameAr}</strong> · للترقية تواصل مع الإدارة لتفعيل باقتك فوراً.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlansOpen(false)}
                className="p-1.5 text-[#7B849A] hover:text-[#20254A] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {ctx.plans.map((p: MemoAiPlanConfig) => {
                const isCurrent = p.id === ctx.plan.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl p-5 border flex flex-col gap-3 ${
                      isCurrent ? 'border-[#3346D3] bg-[#F7F8FF]' : 'border-[#E7EAF3] bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-extrabold text-[#20254A] text-sm">{p.nameAr}</h4>
                      {isCurrent && <span className="text-[11px] font-bold text-[#16A36A]">باقتك الحالية</span>}
                    </div>
                    <p className="text-2xl font-extrabold text-[#3346D3] font-mono-num tabular-nums">
                      {p.priceEgp === 0 ? 'مجاناً' : `${p.priceEgp} ج.م`}
                      {p.priceEgp > 0 && <span className="text-xs font-semibold text-[#7B849A]"> / شهرياً</span>}
                    </p>
                    <div className="text-xs font-semibold text-[#55607A] space-y-1 border-y border-[#E7EAF3] py-2.5">
                      <p>الحد اليومي: <strong className="text-[#20254A] tabular-nums">{p.dailyLimit} رسالة</strong></p>
                      <p>الحد الشهري: <strong className="text-[#20254A] tabular-nums">{p.monthlyLimit} رسالة</strong></p>
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#26324B] flex-1">
                      {p.featuresAr.map((f) => (
                        <li key={f} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#16A36A] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    {!isCurrent && (p.id === 'pro' || p.id === 'premium') && p.priceEgp > 0 && (
                      <div className="pt-2 space-y-2 border-t border-[#E7EAF3]">
                        <button
                          type="button"
                          disabled={Boolean(checkoutBusy) || !payStatus?.cardReady}
                          onClick={() => handlePaymobCheckout(p.id as 'pro' | 'premium', 'card')}
                          className="w-full py-2 px-3 rounded-xl ds-btn-primary text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{checkoutBusy === `${p.id}:card` ? 'جارٍ التجهيز...' : 'الدفع ببطاقة / ميزة'}</span>
                        </button>
                        {walletPlanId === p.id ? (
                          <div className="space-y-1.5">
                            <input
                              type="tel"
                              dir="ltr"
                              value={walletPhone}
                              onChange={(e) => setWalletPhone(e.target.value)}
                              placeholder="01XXXXXXXXX"
                              className="w-full px-3 py-1.5 text-xs ds-input"
                            />
                            <button
                              type="button"
                              disabled={Boolean(checkoutBusy) || !payStatus?.walletReady}
                              onClick={() => handlePaymobCheckout(p.id as 'pro' | 'premium', 'wallet')}
                              className="w-full py-1.5 rounded-xl bg-[#20254A] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                            >
                              {checkoutBusy === `${p.id}:wallet` ? 'جارٍ الإرسال...' : 'تأكيد الدفع بالمحفظة'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!payStatus?.walletReady}
                            onClick={() => setWalletPlanId(p.id as 'pro' | 'premium')}
                            className="w-full py-2 px-3 rounded-xl border border-[#D8DDF0] text-[#20254A] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#F7F8FF] disabled:opacity-50 cursor-pointer"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>محفظة إلكترونية</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {payStatus && !payStatus.configured && (
              <div className="p-3.5 rounded-xl bg-[#FEF6E7] border border-[#F59E0B]/30 text-xs text-[#92400E]">
                {payStatus.noteAr}
              </div>
            )}

            {checkoutMsg && (
              <div
                className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                  checkoutMsg.type === 'ok'
                    ? 'bg-[#E8F7F0] border-[#16A36A]/30 text-[#127A50]'
                    : 'bg-[#FDECEC] border-[#E5484D]/30 text-[#B42318]'
                }`}
              >
                <p className="font-bold">{checkoutMsg.text}</p>
                {checkoutMsg.url && /^https:\/\/(accept|egypt)\.paymob\.com\//.test(checkoutMsg.url) && (
                  <a
                    href={checkoutMsg.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#3346D3] text-white font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>الانتقال لصفحة الدفع الآمنة (Paymob)</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
