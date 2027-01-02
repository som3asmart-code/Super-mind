import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  MessageCircle,
  Mic,
  RefreshCw,
  Send,
  Square,
  Trash2,
  User,
} from 'lucide-react';
import { AuthSessionUser } from '../types/exams';
import {
  ChatMessage,
  ChatThreadSummary,
  HERO_THEME_META,
  SiteConfig,
} from '../types/platform';
import { api } from '../utils/api';

interface MessagesViewProps {
  sessionUser: AuthSessionUser | null;
  siteConfig: SiteConfig;
  compact?: boolean;
  onUnreadChange?: (count: number) => void;
}

function formatMsgTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function MessagesView({
  sessionUser,
  siteConfig,
  compact = false,
  onUnreadChange,
}: MessagesViewProps) {
  const isOwner = sessionUser?.role === 'owner';
  const theme = HERO_THEME_META[siteConfig.heroTheme] || HERO_THEME_META.navy;

  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [studentNameTitle, setStudentNameTitle] = useState<string>(
    sessionUser?.role === 'student' ? sessionUser.displayName : ''
  );
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [mobileShowThreadList, setMobileShowThreadList] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micNotice, setMicNotice] = useState('');

  const endRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const cancelRecordingRef = useRef(false);

  const stopStreamAndTimer = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
  }, []);

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopStreamAndTimer();
    };
  }, [stopStreamAndTimer]);

  const syncUnread = useCallback(async () => {
    try {
      const res = await api.getUnreadMessagesCount();
      onUnreadChange?.(res.unread);
    } catch {
      // ignore transient error
    }
  }, [onUnreadChange]);

  const loadThreads = useCallback(async () => {
    if (!isOwner) return;
    try {
      const res = await api.getMessageThreads();
      setThreads(res.threads);
      if (!selectedStudentId && res.threads[0]) {
        setSelectedStudentId(res.threads[0].studentId);
        setStudentNameTitle(res.threads[0].studentName);
      }
      const totalUnread = res.threads.reduce((sum, t) => sum + t.unreadCount, 0);
      onUnreadChange?.(totalUnread);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المحادثات.');
    }
  }, [isOwner, selectedStudentId, onUnreadChange]);

  const loadMessages = useCallback(
    async (studentIdOverride?: string, showSpinner = false) => {
      if (!sessionUser) return;
      if (isOwner && !(studentIdOverride || selectedStudentId)) {
        setLoading(false);
        return;
      }
      if (showSpinner) setLoading(true);
      try {
        const res = await api.getMessages(isOwner ? studentIdOverride || selectedStudentId : undefined);
        setMessages(res.messages);
        if (res.studentName) setStudentNameTitle(res.studentName);
        setError('');
        void syncUnread();
        if (isOwner) {
          setThreads((prev) =>
            prev.map((t) =>
              t.studentId === res.studentId ? { ...t, unreadCount: 0 } : t
            )
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تحميل الرسائل.');
      } finally {
        setLoading(false);
      }
    },
    [sessionUser, isOwner, selectedStudentId, syncUnread]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      if (isOwner) {
        await loadThreads();
      } else if (sessionUser?.role === 'student') {
        await loadMessages(undefined, true);
      }
      if (active) setLoading(false);
    };
    void init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, sessionUser?.id]);

  useEffect(() => {
    if (isOwner && selectedStudentId) {
      void loadMessages(selectedStudentId, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, selectedStudentId]);

  // Lightweight polling every 15 seconds while chat is visible
  useEffect(() => {
    if (!sessionUser) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (isOwner) {
        void loadThreads();
        if (selectedStudentId) {
          void loadMessages(selectedStudentId, false);
        }
      } else {
        void loadMessages(undefined, false);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [sessionUser, isOwner, selectedStudentId, loadThreads, loadMessages]);

  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    if (isOwner && !selectedStudentId) return;

    setSending(true);
    setError('');
    setMicNotice('');
    try {
      const res = await api.sendMessage({
        text,
        ...(isOwner ? { studentId: selectedStudentId } : {}),
      });
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      if (isOwner) {
        void loadThreads();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  const sendVoiceBlob = useCallback(
    async (blob: Blob, durationSec: number) => {
      if (isOwner && !selectedStudentId) return;
      if (blob.size === 0) return;
      if (blob.size > 900_000) {
        setError('التسجيل الصوتي طويل جداً. حاول تسجيل رسالة أقصر (أقل من دقيقة).');
        return;
      }
      setSending(true);
      setError('');
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('تعذر قراءة التسجيل الصوتي.'));
          };
          reader.onerror = () => reject(new Error('تعذر قراءة التسجيل الصوتي.'));
          reader.readAsDataURL(blob);
        });
        const res = await api.sendMessage({
          text: 'رسالة صوتية',
          audioDataUrl: dataUrl,
          audioDurationSec: Math.max(1, durationSec),
          ...(isOwner ? { studentId: selectedStudentId } : {}),
        });
        setMessages((prev) => [...prev, res.message]);
        if (isOwner) {
          void loadThreads();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة الصوتية.');
      } finally {
        setSending(false);
      }
    },
    [isOwner, loadThreads, selectedStudentId]
  );

  const handleStartRecording = async () => {
    if (isRecording || sending || (isOwner && !selectedStudentId)) return;
    setError('');
    setMicNotice('');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('هذا المتصفح لا يدعم تسجيل الرسائل الصوتية. يمكنك الكتابة النصية.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      recordChunksRef.current = [];
      cancelRecordingRef.current = false;
      recordStartRef.current = Date.now();
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const shouldCancel = cancelRecordingRef.current;
        const duration = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(recordChunksRef.current, { type: finalMime });
        stopStreamAndTimer();
        if (!shouldCancel && blob.size > 0) {
          void sendVoiceBlob(blob, duration);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      setMicNotice('تم تفعيل الميكروفون — جاري التسجيل...');

      recordTimerRef.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - recordStartRef.current) / 1000);
        setRecordSeconds(sec);
        if (sec >= 60 && mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 500);
    } catch (err) {
      stopStreamAndTimer();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('يرجى السماح بإذن الميكروفون من إعدادات الهاتف أو المتصفح لإرسال الرسائل الصوتية.');
      } else if (name === 'NotFoundError') {
        setError('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else {
        setError('تعذر تشغيل الميكروفون الآن. تأكد من منح الإذن ثم أعد المحاولة.');
      }
    }
  };

  const handleStopAndSendRecording = () => {
    setMicNotice('');
    cancelRecordingRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      stopStreamAndTimer();
    }
  };

  const handleCancelRecording = () => {
    setMicNotice('');
    cancelRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      stopStreamAndTimer();
    }
  };

  if (!sessionUser) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <MessageCircle className="mx-auto mb-3 h-10 w-10 text-slate-400" aria-hidden="true" />
          <p className="text-base font-extrabold text-slate-800">
            يرجى تسجيل الدخول لفتح المحادثة مع المعلمة.
          </p>
        </div>
      </div>
    );
  }

  const activeThread = threads.find((t) => t.studentId === selectedStudentId) || null;
  const chatTitle = isOwner
    ? activeThread
      ? `محادثة ${activeThread.studentName}`
      : 'رسائل الطلاب وأولياء الأمور'
    : `محادثة ${studentNameTitle || sessionUser.displayName}`;

  const containerHeight = compact ? 'h-[540px]' : 'min-h-[500px] h-[calc(100dvh-210px)] max-h-[680px]';

  return (
    <section className={compact ? '' : 'mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-7'}>
      {!compact && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{chatTitle}</h1>
            <p className="text-xs font-semibold text-slate-500">
              {isOwner
                ? 'تواصل مباشر ومحفوظ مع كل طالب وولي أمره باسم الطالب.'
                : `رسائل محفوظة مباشرة بينك وبين ${siteConfig.teacherName}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isOwner) void loadThreads();
              void loadMessages(isOwner ? selectedStudentId : undefined, false);
            }}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            تحديث
          </button>
        </div>
      )}

      {error && (
        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <div
        className={`grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm ${containerHeight} ${
          isOwner ? 'md:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {/* Owner Sidebar: Threads named after each student */}
        {isOwner && (
          <aside
            className={`flex flex-col border-slate-200 bg-slate-50/60 md:col-span-4 md:border-l ${
              mobileShowThreadList ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                محادثات الطلاب ({threads.length})
              </h2>
              <button
                type="button"
                onClick={() => void loadThreads()}
                aria-label="تحديث القائمة"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {threads.length === 0 ? (
                <div className="px-3 py-10 text-center text-xs font-semibold text-slate-500">
                  أضف حسابات الطلاب من تبويب «المستخدمون» لتظهر محادثة لكل طالب تلقائياً.
                </div>
              ) : (
                threads.map((t) => {
                  const selected = t.studentId === selectedStudentId;
                  return (
                    <button
                      key={t.studentId}
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(t.studentId);
                        setStudentNameTitle(t.studentName);
                        setMobileShowThreadList(false);
                      }}
                      className={`flex w-full cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-right transition-colors ${
                        selected
                          ? `${theme.softBg} ${theme.border} ${theme.softText}`
                          : 'border-transparent bg-white hover:border-slate-200 hover:bg-slate-100/70'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                          selected
                            ? `${theme.primaryBg} text-white`
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        <User className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-extrabold text-slate-900">
                            {t.studentName}
                          </span>
                          {t.unreadCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 px-1.5 font-mono text-[10px] font-bold text-white">
                              {t.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                          عمر {t.age} {t.age <= 10 ? 'سنوات' : 'سنة'} ·{' '}
                          <span dir="ltr" className="font-mono">
                            @{t.username}
                          </span>
                        </p>
                        {t.lastMessage ? (
                          <p className="mt-1 truncate text-xs text-slate-600">
                            {t.lastSenderRole === 'owner' ? 'أنت: ' : ''}
                            {t.lastMessage}
                          </p>
                        ) : (
                          <p className="mt-1 text-[11px] italic text-slate-400">
                            لا توجد رسائل بعد
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* Active Chat Panel */}
        <div
          className={`flex min-h-0 flex-col ${
            isOwner
              ? `md:col-span-8 ${mobileShowThreadList ? 'hidden md:flex' : 'flex'}`
              : 'flex'
          }`}
        >
          {/* Chat Header */}
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setMobileShowThreadList(true)}
                  aria-label="العودة إلى قائمة الطلاب"
                  className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${theme.primaryBg}`}
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-slate-900">
                  {chatTitle}
                </h3>
                <p className="truncate text-[11px] font-semibold text-slate-500">
                  {isOwner
                    ? activeThread
                      ? `عمر ${activeThread.age} ${activeThread.age <= 10 ? 'سنوات' : 'سنة'} · @${activeThread.username}`
                      : 'اختر طالباً لبدء المحادثة'
                    : `مع ${siteConfig.teacherName} · سجل الرسائل محفوظ تلقائياً`}
                </p>
              </div>
            </div>
          </div>

          {/* Messages List */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
            {loading ? (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-500">
                جاري تحميل المحادثة...
              </div>
            ) : isOwner && !selectedStudentId ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm font-semibold text-slate-500">
                <MessageCircle className="h-8 w-8 text-slate-300" aria-hidden="true" />
                <span>اختر اسم الطالب من القائمة لعرض أو إرسال الرسائل.</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <MessageCircle className="h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="text-sm font-bold text-slate-600">
                  ابدأ أول رسالة في «{chatTitle}»
                </p>
                <p className="text-xs text-slate-400">
                  جميع الرسائل محفوظة بشكل دائم لمتابعة مستوى الطالب.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = isOwner
                  ? msg.senderRole === 'owner'
                  : msg.senderRole === 'student';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isMine ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 shadow-sm sm:max-w-[70%] ${
                        isMine
                          ? `${theme.primaryBg} text-white rounded-tr-sm`
                          : 'border border-slate-200 bg-white text-slate-900 rounded-tl-sm'
                      }`}
                    >
                      <div
                        className={`mb-1 flex items-center gap-2 text-[10px] font-bold ${
                          isMine ? 'text-white/75' : 'text-slate-500'
                        }`}
                      >
                        <span>{msg.senderName}</span>
                        <span>·</span>
                        <span>{formatMsgTime(msg.createdAt)}</span>
                      </div>
                      {msg.audioDataUrl ? (
                        <div className="space-y-1.5">
                          <audio
                            controls
                            preload="metadata"
                            src={msg.audioDataUrl}
                            className="h-9 w-56 max-w-full"
                          />
                          <p
                            className={`text-[11px] font-bold ${
                              isMine ? 'text-white/80' : 'text-slate-500'
                            }`}
                          >
                            رسالة صوتية
                            {msg.audioDurationSec ? ` · ${msg.audioDurationSec} ث` : ''}
                          </p>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {msg.text}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {micNotice && (
            <div className="border-t border-rose-200 bg-rose-50 px-4 py-1.5 text-center text-[11px] font-bold text-rose-700">
              {micNotice}
            </div>
          )}

          {/* Composer */}
          {isRecording ? (
            <div className="flex items-center justify-between gap-2 border-t border-rose-200 bg-rose-50/80 p-3">
              <div className="flex items-center gap-2 text-rose-700">
                <span className="h-3 w-3 animate-pulse rounded-full bg-rose-600" />
                <span className="text-xs font-extrabold sm:text-sm">جاري التسجيل</span>
                <span className="font-mono text-xs font-bold tabular-nums" dir="ltr">
                  {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                  {String(recordSeconds % 60).padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelRecording}
                  aria-label="إلغاء التسجيل"
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  <Trash2 className="h-4 w-4 text-rose-600" aria-hidden="true" />
                  <span>إلغاء</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopAndSendRecording}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold text-white hover:bg-rose-700"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>إرسال</span>
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
            >
              <button
                type="button"
                disabled={sending || (isOwner && !selectedStudentId)}
                onClick={() => void handleStartRecording()}
                aria-label="تسجيل رسالة صوتية بالميكروفون"
                title="تسجيل رسالة صوتية (يطلب إذن الميكروفون)"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 transition-colors hover:border-blue-600 hover:bg-blue-50 hover:text-blue-900 disabled:opacity-50"
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
              </button>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={1000}
                disabled={sending || (isOwner && !selectedStudentId)}
                placeholder={
                  isOwner
                    ? activeThread
                      ? `اكتب رسالة إلى ${activeThread.studentName}...`
                      : 'اختر طالباً أولاً...'
                    : `اكتب رسالتك إلى ${siteConfig.teacherName}...`
                }
                className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending || (isOwner && !selectedStudentId)}
                className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-bold text-white transition-colors disabled:opacity-50 ${theme.primaryBg} ${theme.primaryHover}`}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">إرسال</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
