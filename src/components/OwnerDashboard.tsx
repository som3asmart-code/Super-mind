import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Fingerprint,
  Gift,
  Images,
  KeyRound,
  LogOut,
  MessageCircle,
  Palette,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AGE_OPTIONS } from '../data/ageGroups';
import {
  ALL_OPERATIONS,
  AuthSessionUser,
  AuthStatusResponse,
  ExamAttemptRecord,
  ExamDifficulty,
  MathOperation,
  OPERATION_META,
  StudentUserPublic,
  TimedExamConfig,
} from '../types/exams';
import {
  CertificateRecord,
  DEFAULT_PERMISSIONS,
  DEFAULT_SITE_CONFIG,
  PERMISSION_LABELS,
  ProgramTrack,
  RewardItem,
  SiteConfig,
  VisibilityPermissions,
} from '../types/platform';
import { api, setAuthToken } from '../utils/api';
import { formatTimerMMSS } from '../utils/examGenerator';
import { formatPasskeyError, loginWithPasskey } from '../utils/passkey';
import { MessagesView } from './MessagesView';
import { NumericKeypad } from './NumericKeypad';
import { OwnerGalleryPanel } from './OwnerGalleryPanel';
import { OwnerInterfaceTab } from './OwnerInterfaceTab';
import { OwnerReleasePanel } from './OwnerReleasePanel';
import { OwnerProgramsRewardsTab } from './OwnerProgramsRewardsTab';
import { PasskeyManagerPanel } from './PasskeyManagerPanel';

type OwnerTab = 'interface' | 'exams' | 'users' | 'permissions' | 'rewards' | 'gallery' | 'messages' | 'results';

interface OwnerDashboardProps {
  sessionUser: AuthSessionUser | null;
  externalSiteConfig?: SiteConfig;
  unreadMessages?: number;
  onUnreadChange?: (count: number) => void;
  onSessionChange: (user: AuthSessionUser | null) => void;
  onPublicDataChanged: () => void;
  onOpenTeacherModal: () => void;
}

const DIFF_LABELS: Record<ExamDifficulty, string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'متقدم',
};

function formatDate(ts: number): string {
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

export function OwnerDashboard({
  sessionUser,
  externalSiteConfig,
  unreadMessages = 0,
  onUnreadChange,
  onSessionChange,
  onPublicDataChanged,
  onOpenTeacherModal,
}: OwnerDashboardProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [activeAuthField, setActiveAuthField] = useState<'password' | 'confirm'>('password');
  const [showAuthPass, setShowAuthPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<OwnerTab>('interface');
  const [requireStudentLogin, setRequireStudentLogin] = useState(false);
  const [welcomeMessageInput, setWelcomeMessageInput] = useState('');
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [ownerEnvManaged, setOwnerEnvManaged] = useState(false);

  const [exams, setExams] = useState<TimedExamConfig[]>([]);
  const [users, setUsers] = useState<StudentUserPublic[]>([]);
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>([]);
  const [permissions, setPermissions] = useState<VisibilityPermissions>(DEFAULT_PERMISSIONS);
  const [programs, setPrograms] = useState<ProgramTrack[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Exam form state
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState('');
  const [examMinutes, setExamMinutes] = useState(1);
  const [examSeconds, setExamSeconds] = useState(0);
  const [examCount, setExamCount] = useState(15);
  const [examDifficulty, setExamDifficulty] = useState<ExamDifficulty>('medium');
  const [examOps, setExamOps] = useState<MathOperation[]>(['add', 'sub']);
  const [examActive, setExamActive] = useState(true);
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);

  // User form state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [uDisplayName, setUDisplayName] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uAge, setUAge] = useState(8);
  const [uActive, setUActive] = useState(true);
  const [uUseCustomPerms, setUUseCustomPerms] = useState(false);
  const [uPerms, setUPerms] = useState<VisibilityPermissions>(DEFAULT_PERMISSIONS);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Owner password change
  const [showPassChange, setShowPassChange] = useState(false);
  const [newOwnerPass, setNewOwnerPass] = useState('');
  const [confirmClearAttempts, setConfirmClearAttempts] = useState(false);

  const isOwner = sessionUser?.role === 'owner';

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const s = await api.authStatus();
      setAuthStatus(s);
    } catch {
      setAuthError('تعذر الاتصال بالخادم.');
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    try {
      // Load in gentle groups of 3 to avoid burst rate limits on preview proxies
      const [settingsRes, examsRes, usersRes] = await Promise.all([
        api.adminGetSettings(),
        api.adminGetExams(),
        api.adminGetUsers(),
      ]);
      const [attemptsRes, permsRes, progsRes] = await Promise.all([
        api.adminGetAttempts(),
        api.adminGetPermissions(),
        api.adminGetPrograms(),
      ]);
      const [rewsRes, certsRes, siteRes] = await Promise.all([
        api.adminGetRewards(),
        api.adminGetCertificates(),
        api.adminGetSiteConfig(),
      ]);
      setRequireStudentLogin(settingsRes.requireStudentLogin);
      setWelcomeMessageInput(siteRes.welcomeMessage || settingsRes.welcomeMessage);
      setSiteConfig(siteRes.siteConfig);
      setOwnerEnvManaged(settingsRes.ownerEnvManaged);
      setExams(examsRes.exams);
      setUsers(usersRes.users);
      setAttempts(attemptsRes.attempts);
      setPermissions(permsRes.permissions);
      setPrograms(progsRes.programs);
      setRewards(rewsRes.rewards);
      setCertificates(certsRes.certificates);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة المالك.',
      });
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (isOwner) {
      void loadAdminData();
    }
  }, [isOwner, loadAdminData]);

  useEffect(() => {
    if (isOwner) return;
    const needsSetup = Boolean(authStatus && !authStatus.ownerConfigured);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || authSubmitting) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        setAuthError('');
        if (needsSetup && activeAuthField === 'confirm') {
          setConfirmPasswordInput((prev) => (prev.length >= 12 ? prev : prev + e.key));
        } else {
          setPasswordInput((prev) => (prev.length >= 12 ? prev : prev + e.key));
        }
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setAuthError('');
        if (needsSetup && activeAuthField === 'confirm') {
          setConfirmPasswordInput((prev) => prev.slice(0, -1));
        } else {
          setPasswordInput((prev) => prev.slice(0, -1));
        }
      } else if (e.key === 'Delete') {
        e.preventDefault();
        setAuthError('');
        if (needsSetup && activeAuthField === 'confirm') {
          setConfirmPasswordInput('');
        } else {
          setPasswordInput('');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAuthField, authStatus, authSubmitting, isOwner]);

  useEffect(() => {
    if (externalSiteConfig) {
      setSiteConfig(externalSiteConfig);
    }
  }, [externalSiteConfig]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleOwnerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!authStatus) return;

    if (!passwordInput) {
      setAuthError('أدخل الرقم السري للمالك.');
      return;
    }

    if (!authStatus.ownerConfigured && passwordInput.length < 6) {
      setAuthError('الرقم السري يجب أن يكون 6 أرقام على الأقل.');
      return;
    }

    if (!authStatus.ownerConfigured && passwordInput !== confirmPasswordInput) {
      setAuthError('كلمتا المرور غير متطابقتين.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = authStatus.ownerConfigured
        ? await api.ownerLogin(passwordInput)
        : await api.ownerSetup(passwordInput);
      setAuthToken(res.token);
      onSessionChange(res.user);
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAuthStatus((prev) => (prev ? { ...prev, ownerConfigured: true } : prev));
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'فشل تسجيل الدخول.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleToggleRequireLogin = async () => {
    const next = !requireStudentLogin;
    try {
      const res = await api.adminUpdateSettings({ requireStudentLogin: next });
      setRequireStudentLogin(res.requireStudentLogin);
      onPublicDataChanged();
      showToast('ok', next ? 'تم تفعيل إلزام دخول الطالب.' : 'تم إتاحة التصفح بدون دخول.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر تحديث الإعداد.');
    }
  };

  const handleSaveWelcomeMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.adminUpdateSettings({ welcomeMessage: welcomeMessageInput });
      setWelcomeMessageInput(res.welcomeMessage);
      onPublicDataChanged();
      showToast('ok', 'تم حفظ رسالة الترحيب في واجهة الدخول.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر حفظ الرسالة.');
    }
  };

  const handleClearStudentPasskeys = async (userId: string) => {
    try {
      await api.adminClearUserPasskeys(userId);
      await loadAdminData();
      showToast('ok', 'تم إلغاء بصمات هذا الطالب.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر إلغاء البصمة.');
    }
  };

  const handleOwnerFingerprintLogin = async () => {
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const user = await loginWithPasskey('owner');
      onSessionChange(user);
    } catch (err) {
      setAuthError(formatPasskeyError(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleToggleGlobalPermission = async (key: keyof VisibilityPermissions) => {
    const nextVal = !permissions[key];
    const optimistic = { ...permissions, [key]: nextVal };
    setPermissions(optimistic);
    try {
      const res = await api.adminUpdatePermissions({ [key]: nextVal });
      setPermissions(res.permissions);
      onPublicDataChanged();
      showToast('ok', 'تم تحديث صلاحيات الظهور.');
    } catch (err) {
      setPermissions(permissions);
      showToast('err', err instanceof Error ? err.message : 'تعذر تحديث الصلاحيات.');
    }
  };

  // ---- Exam helpers ----
  const resetExamForm = () => {
    setEditingExamId(null);
    setExamTitle('');
    setExamMinutes(1);
    setExamSeconds(0);
    setExamCount(15);
    setExamDifficulty('medium');
    setExamOps(['add', 'sub']);
    setExamActive(true);
  };

  const startEditExam = (exam: TimedExamConfig) => {
    setEditingExamId(exam.id);
    setExamTitle(exam.title);
    setExamMinutes(Math.floor(exam.durationSeconds / 60));
    setExamSeconds(exam.durationSeconds % 60);
    setExamCount(exam.questionCount);
    setExamDifficulty(exam.difficulty);
    setExamOps(exam.operations);
    setExamActive(exam.active);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleExamOp = (op: MathOperation) => {
    setExamOps((prev) =>
      prev.includes(op) ? prev.filter((item) => item !== op) : [...prev, op]
    );
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalDuration = Math.max(10, Math.min(3600, examMinutes * 60 + examSeconds));
    if (!examTitle.trim()) {
      showToast('err', 'أدخل اسم الاختبار.');
      return;
    }
    if (examOps.length === 0) {
      showToast('err', 'اختر نوعاً واحداً على الأقل.');
      return;
    }

    const payload = {
      title: examTitle.trim(),
      durationSeconds: totalDuration,
      questionCount: Math.max(0, Math.min(200, examCount)),
      operations: examOps,
      difficulty: examDifficulty,
      active: examActive,
    };

    try {
      if (editingExamId) {
        await api.adminUpdateExam(editingExamId, payload);
        showToast('ok', 'تم تحديث الاختبار.');
      } else {
        await api.adminCreateExam(payload);
        showToast('ok', 'تم إضافة الاختبار.');
      }
      resetExamForm();
      await loadAdminData();
      onPublicDataChanged();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر حفظ الاختبار.');
    }
  };

  const handleDeleteExam = async (id: string) => {
    try {
      await api.adminDeleteExam(id);
      setConfirmDeleteExamId(null);
      if (editingExamId === id) resetExamForm();
      await loadAdminData();
      onPublicDataChanged();
      showToast('ok', 'تم حذف الاختبار.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر الحذف.');
    }
  };

  // ---- User helpers ----
  const resetUserForm = () => {
    setEditingUserId(null);
    setUDisplayName('');
    setUUsername('');
    setUPassword('');
    setUAge(8);
    setUActive(true);
    setUUseCustomPerms(false);
    setUPerms(permissions);
  };

  const startEditUser = (u: StudentUserPublic) => {
    setEditingUserId(u.id);
    setUDisplayName(u.displayName);
    setUUsername(u.username);
    setUPassword('');
    setUAge(u.age);
    setUActive(u.active);
    const hasCustom = Boolean(u.permissions && Object.keys(u.permissions).length > 0);
    setUUseCustomPerms(hasCustom);
    setUPerms({ ...permissions, ...(u.permissions || {}) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUserId) {
        await api.adminUpdateUser(editingUserId, {
          displayName: uDisplayName,
          username: uUsername,
          age: uAge,
          active: uActive,
          permissions: uUseCustomPerms ? uPerms : null,
          ...(uPassword.trim() ? { password: uPassword } : {}),
        });
        showToast('ok', 'تم تعديل بيانات المستخدم.');
      } else {
        await api.adminCreateUser({
          displayName: uDisplayName,
          username: uUsername,
          password: uPassword,
          age: uAge,
          active: uActive,
          ...(uUseCustomPerms ? { permissions: uPerms } : {}),
        });
        showToast('ok', 'تم إضافة المستخدم.');
      }
      resetUserForm();
      await loadAdminData();
      onPublicDataChanged();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر حفظ المستخدم.');
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await api.adminDeleteUser(id);
      setConfirmDeleteUserId(null);
      if (editingUserId === id) resetUserForm();
      await loadAdminData();
      showToast('ok', 'تم حذف المستخدم.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر الحذف.');
    }
  };

  const handleChangeOwnerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.adminChangeOwnerPassword(newOwnerPass);
      setNewOwnerPass('');
      setShowPassChange(false);
      showToast('ok', 'تم تغيير كلمة مرور المالك.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر تغيير كلمة المرور.');
    }
  };

  const handleClearAttempts = async () => {
    try {
      await api.adminClearAttempts();
      setAttempts([]);
      setConfirmClearAttempts(false);
      showToast('ok', 'تم مسح سجل النتائج.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر مسح النتائج.');
    }
  };

  if (loadingStatus) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-16 text-center text-sm font-bold text-slate-600">
        جاري التحقق من حالة لوحة المالك...
      </section>
    );
  }

  // First-run setup OR login screen for Owner
  if (!isOwner) {
    const needsSetup = Boolean(authStatus && !authStatus.ownerConfigured);
    const hasPasskey = Boolean(authStatus?.ownerHasPasskey);
    const maxLen = 12;

    const appendAuthDigit = (d: string) => {
      if (authSubmitting) return;
      setAuthError('');
      if (needsSetup && activeAuthField === 'confirm') {
        setConfirmPasswordInput((prev) => (prev.length >= maxLen ? prev : prev + d));
      } else {
        setPasswordInput((prev) => (prev.length >= maxLen ? prev : prev + d));
      }
    };
    const backspaceAuthDigit = () => {
      if (authSubmitting) return;
      setAuthError('');
      if (needsSetup && activeAuthField === 'confirm') {
        setConfirmPasswordInput((prev) => prev.slice(0, -1));
      } else {
        setPasswordInput((prev) => prev.slice(0, -1));
      }
    };
    const clearAuthDigits = () => {
      if (authSubmitting) return;
      setAuthError('');
      if (needsSetup && activeAuthField === 'confirm') {
        setConfirmPasswordInput('');
      } else {
        setPasswordInput('');
      }
    };

    const renderPinBox = (value: string, field: 'password' | 'confirm', placeholder: string) => (
      <div
        role="status"
        aria-live="polite"
        onClick={() => setActiveAuthField(field)}
        dir="ltr"
        className={`flex min-h-12 w-full cursor-pointer select-none items-center justify-center rounded-2xl border-2 px-4 transition-colors ${
          activeAuthField === field
            ? 'border-blue-800 bg-blue-50/50 ring-2 ring-blue-100'
            : 'border-slate-200 bg-slate-50'
        }`}
      >
        {value.length === 0 ? (
          <span className="font-sans text-xs font-semibold text-slate-400" dir="rtl">
            {placeholder}
          </span>
        ) : showAuthPass ? (
          <span className="font-mono text-2xl font-extrabold tracking-[0.28em] text-slate-900">
            {value}
          </span>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {value.split('').map((_, idx) => (
              <span
                key={idx}
                className="h-3.5 w-3.5 rounded-full bg-blue-950 shadow-xs"
                aria-hidden="true"
              />
            ))}
          </div>
        )}
      </div>
    );

    return (
      <section className="mx-auto max-w-[380px] px-4 py-8 sm:py-12">
        <form
          onSubmit={handleOwnerAuth}
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="mb-4 text-center">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-900 text-white">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {needsSetup ? 'إعداد كلمة مرور المالك' : 'دخول مدير النظام'}
            </h1>
            {needsSetup && (
              <p className="mt-1 text-xs text-slate-600">
                قم بإنشاء الرقم السري للمالك لإدارة الاختبارات والمستخدمين.
              </p>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  الرقم السري {passwordInput.length > 0 ? `(${passwordInput.length})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAuthPass((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                >
                  {showAuthPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showAuthPass ? 'إخفاء' : 'إظهار'}</span>
                </button>
              </div>
              {renderPinBox(passwordInput, 'password', 'اضغط الأرقام بالأسفل')}
            </div>

            {needsSetup && (
              <div>
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  تأكيد الرقم السري
                </span>
                {renderPinBox(confirmPasswordInput, 'confirm', 'أعد إدخال نفس الأرقام')}
              </div>
            )}

            <NumericKeypad
              disabled={authSubmitting}
              onDigit={appendAuthDigit}
              onBackspace={backspaceAuthDigit}
              onClear={clearAuthDigits}
            />

            {authError && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-bold text-rose-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting || !passwordInput}
              className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-blue-900 px-4 text-sm font-extrabold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {authSubmitting
                ? 'جاري التحقق...'
                : needsSetup
                  ? 'حفظ ودخول المالك'
                  : 'دخول لوحة المالك'}
            </button>

            {!needsSetup && hasPasskey && (
              <button
                type="button"
                disabled={authSubmitting}
                onClick={() => void handleOwnerFingerprintLogin()}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-60"
              >
                <Fingerprint className="h-5 w-5 text-amber-700" aria-hidden="true" />
                الدخول ببصمة المالك
              </button>
            )}
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-3 py-8 sm:px-6 sm:py-10">
      {/* Top Admin Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-900 text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">لوحة المالك</h1>
            <p className="text-xs font-semibold text-slate-500">
              الاختبارات · المستخدمون · صلاحيات الظهور · البرامج والهدايا والشهادات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenTeacherModal}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            بيانات المعلمة
          </button>

          {!ownerEnvManaged && (
            <button
              type="button"
              onClick={() => setShowPassChange((v) => !v)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              كلمة المرور
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setAuthToken(null);
              onSessionChange(null);
            }}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            خروج
          </button>
        </div>
      </div>

      {/* Inline owner password change */}
      {showPassChange && !ownerEnvManaged && (
        <form
          onSubmit={handleChangeOwnerPassword}
          className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="new-owner-pass" className="mb-1 block text-xs font-bold text-slate-700">
              كلمة مرور المالك الجديدة
            </label>
            <input
              id="new-owner-pass"
              type="password"
              value={newOwnerPass}
              onChange={(e) => setNewOwnerPass(e.target.value)}
              minLength={6}
              required
              dir="ltr"
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm"
            />
          </div>
          <button
            type="submit"
            className="min-h-10 cursor-pointer rounded-xl bg-blue-900 px-5 text-xs font-bold text-white hover:bg-blue-800"
          >
            حفظ
          </button>
          <button
            type="button"
            onClick={() => setShowPassChange(false)}
            className="min-h-10 cursor-pointer rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-600"
          >
            إلغاء
          </button>
        </form>
      )}

      {/* Toast message */}
      {feedback && (
        <div
          className={`mb-5 rounded-xl border px-4 py-3 text-sm font-bold ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Quick banner if Owner fingerprint is not activated yet */}
      {authStatus && !authStatus.ownerHasPasskey && activeTab !== 'permissions' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950">
          <div className="flex items-center gap-2">
            <Fingerprint className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              بصمة المالك غير مفعّلة بعد على هذا الجهاز. فعّلها الآن من قسم «صلاحيات الظهور».
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('permissions')}
            className="min-h-8 shrink-0 cursor-pointer rounded-xl bg-amber-500 px-3.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            تفعيل البصمة الآن
          </button>
        </div>
      )}

      <OwnerReleasePanel onToast={showToast} />

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
          {(
            [
              { id: 'interface', label: 'الواجهة والمحتوى', icon: Palette },
              { id: 'exams', label: 'الاختبارات والوقت', icon: Clock },
              { id: 'users', label: `المستخدمون (${users.length})`, icon: Users },
              { id: 'permissions', label: 'صلاحيات الظهور', icon: Eye },
              { id: 'rewards', label: 'البرامج والهدايا', icon: Gift },
              { id: 'gallery', label: 'مجلة الطلاب', icon: Images },
              {
                id: 'messages',
                label: unreadMessages > 0 ? `رسائل الطلاب (${unreadMessages})` : 'رسائل الطلاب',
                icon: MessageCircle,
              },
              { id: 'results', label: `النتائج (${attempts.length})`, icon: CheckCircle2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition-colors sm:text-sm ${
                  active ? 'bg-white text-blue-950 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Toggle require student login */}
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 sm:text-sm">
          <input
            type="checkbox"
            checked={requireStudentLogin}
            onChange={() => void handleToggleRequireLogin()}
            className="h-4 w-4 accent-blue-900"
          />
          <span>إلزام دخول الطالب (يوزر وباسورد)</span>
        </label>
      </div>

      {/* TAB 0: FULL INTERFACE & CONTENT EDITOR */}
      {activeTab === 'interface' && (
        <OwnerInterfaceTab
          siteConfig={siteConfig}
          welcomeMessage={welcomeMessageInput}
          onUpdated={(nextConfig, nextWelcome) => {
            setSiteConfig(nextConfig);
            setWelcomeMessageInput(nextWelcome);
            onPublicDataChanged();
          }}
          onFeedback={showToast}
        />
      )}

      {/* TAB 1: EXAMS & TIME */}
      {activeTab === 'exams' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveExam}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingExamId ? 'تعديل اختبار' : 'إضافة اختبار جديد'}
              </h2>
              {editingExamId && (
                <button
                  type="button"
                  onClick={resetExamForm}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                  إلغاء
                </button>
              )}
            </div>

            <div>
              <label htmlFor="exam-title" className="mb-1 block text-xs font-bold text-slate-700">
                اسم الاختبار
              </label>
              <input
                id="exam-title"
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                required
                placeholder="مثال: اختبار ضرب وجذور"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500">وقت سريع:</span>
              {[
                { label: '30ث', m: 0, s: 30 },
                { label: '1د', m: 1, s: 0 },
                { label: '2د', m: 2, s: 0 },
                { label: '3د', m: 3, s: 0 },
                { label: '5د', m: 5, s: 0 },
              ].map((preset) => {
                const isSelected = examMinutes === preset.m && examSeconds === preset.s;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setExamMinutes(preset.m);
                      setExamSeconds(preset.s);
                    }}
                    className={`min-h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                      isSelected
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="exam-min" className="mb-1 block text-xs font-bold text-slate-700">
                  دقائق
                </label>
                <input
                  id="exam-min"
                  type="number"
                  min={0}
                  max={60}
                  value={examMinutes}
                  onChange={(e) => setExamMinutes(Math.max(0, Number(e.target.value) || 0))}
                  dir="ltr"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-center font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="exam-sec" className="mb-1 block text-xs font-bold text-slate-700">
                  ثوانٍ
                </label>
                <input
                  id="exam-sec"
                  type="number"
                  min={0}
                  max={59}
                  value={examSeconds}
                  onChange={(e) =>
                    setExamSeconds(Math.max(0, Math.min(59, Number(e.target.value) || 0)))
                  }
                  dir="ltr"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-center font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="exam-count" className="mb-1 block text-xs font-bold text-slate-700">
                  عدد الأسئلة
                </label>
                <input
                  id="exam-count"
                  type="number"
                  min={0}
                  max={200}
                  value={examCount}
                  onChange={(e) => setExamCount(Math.max(0, Number(e.target.value) || 0))}
                  dir="ltr"
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-center font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-bold text-slate-700">أنواع الأسئلة</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ALL_OPERATIONS.map((op) => {
                  const selected = examOps.includes(op);
                  return (
                    <button
                      key={op}
                      type="button"
                      onClick={() => toggleExamOp(op)}
                      className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-colors ${
                        selected
                          ? 'border-blue-900 bg-blue-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="font-mono text-sm">{OPERATION_META[op].symbol}</span>
                      <span>{OPERATION_META[op].label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exam-diff" className="mb-1 block text-xs font-bold text-slate-700">
                  المستوى
                </label>
                <select
                  id="exam-diff"
                  value={examDifficulty}
                  onChange={(e) => setExamDifficulty(e.target.value as ExamDifficulty)}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
                >
                  <option value="easy">سهل</option>
                  <option value="medium">متوسط</option>
                  <option value="hard">متقدم</option>
                </select>
              </div>
              <label className="mt-5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={examActive}
                  onChange={(e) => setExamActive(e.target.checked)}
                  className="h-4 w-4 accent-blue-900"
                />
                مفعل للطلاب
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-bold text-white hover:bg-blue-800"
            >
              {editingExamId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editingExamId ? 'حفظ التعديلات' : 'إضافة الاختبار'}
            </button>
          </form>

          {/* Existing exams list */}
          <div className="space-y-3 lg:col-span-7">
            {exams.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-bold text-slate-500">
                لا توجد اختبارات مضافة بعد.
              </div>
            ) : (
              exams.map((exam) => (
                <div
                  key={exam.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">{exam.title}</h3>
                      {!exam.active && (
                        <span className="text-xs font-bold text-rose-600">موقوف</span>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                      <span dir="ltr" className="font-mono text-blue-900 tabular-nums">
                        {formatTimerMMSS(exam.durationSeconds)}
                      </span>
                      <span>·</span>
                      <span>{exam.questionCount > 0 ? `${exam.questionCount} سؤال` : 'مفتوح'}</span>
                      <span>·</span>
                      <span>{DIFF_LABELS[exam.difficulty]}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-800">
                        {exam.operations.map((op) => OPERATION_META[op].symbol).join(' ')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditExam(exam)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </button>

                    {confirmDeleteExamId === exam.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDeleteExam(exam.id)}
                          className="min-h-9 cursor-pointer rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteExamId(null)}
                          className="min-h-9 cursor-pointer rounded-xl px-2 text-xs font-semibold text-slate-500"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteExamId(exam.id)}
                        aria-label={`حذف ${exam.title}`}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-slate-200 px-2.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: USERS CRUD */}
      {activeTab === 'users' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveUser}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                {editingUserId ? 'تعديل مستخدم' : 'إضافة مستخدم جديد'}
              </h2>
              {editingUserId && (
                <button
                  type="button"
                  onClick={resetUserForm}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                  إلغاء
                </button>
              )}
            </div>

            <div>
              <label htmlFor="u-name" className="mb-1 block text-xs font-bold text-slate-700">
                اسم الطالب
              </label>
              <input
                id="u-name"
                type="text"
                value={uDisplayName}
                onChange={(e) => setUDisplayName(e.target.value)}
                required
                placeholder="مثال: أحمد علي"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="u-username" className="mb-1 block text-xs font-bold text-slate-700">
                اسم المستخدم (User)
              </label>
              <input
                id="u-username"
                type="text"
                value={uUsername}
                onChange={(e) => setUUsername(e.target.value)}
                required
                dir="ltr"
                placeholder="ahmed2026"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm"
              />
            </div>

            <div>
              <label htmlFor="u-pass" className="mb-1 block text-xs font-bold text-slate-700">
                {editingUserId ? 'كلمة مرور جديدة (اتركها فارغة للإبقاء)' : 'كلمة المرور (Password)'}
              </label>
              <input
                id="u-pass"
                type="password"
                value={uPassword}
                onChange={(e) => setUPassword(e.target.value)}
                required={!editingUserId}
                dir="ltr"
                placeholder="••••••"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="u-age" className="mb-1 block text-xs font-bold text-slate-700">
                  العمر
                </label>
                <select
                  id="u-age"
                  value={uAge}
                  onChange={(e) => setUAge(Number(e.target.value))}
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold"
                >
                  {AGE_OPTIONS.map((age) => (
                    <option key={age} value={age}>
                      {age} {age <= 10 ? 'سنوات' : 'سنة'}
                    </option>
                  ))}
                </select>
              </div>
              <label className="mt-5 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={uActive}
                  onChange={(e) => setUActive(e.target.checked)}
                  className="h-4 w-4 accent-blue-900"
                />
                حساب مفعل
              </label>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-[11px] font-semibold leading-relaxed text-blue-900">
                تتضبط صلاحيات الطفل تلقائياً حسب عمره عند تسجيل الدخول (4–5 سنوات يركّز على المعداد والفلاش بدون اختبارات وقت ثقيلة).
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={uUseCustomPerms}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUUseCustomPerms(checked);
                    if (checked) setUPerms({ ...permissions });
                  }}
                  className="h-4 w-4 accent-blue-900"
                />
                تعديل يدوي إضافي لصلاحيات هذا الطالب
              </label>
              {uUseCustomPerms && (
                <div className="mt-3 space-y-2 border-t border-slate-200 pt-2.5">
                  {PERMISSION_LABELS.map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-slate-700"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={uPerms[item.key]}
                        onChange={(e) =>
                          setUPerms((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="h-4 w-4 accent-blue-900"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 text-sm font-bold text-white hover:bg-blue-800"
            >
              {editingUserId ? <Save className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              {editingUserId ? 'حفظ التعديلات' : 'إضافة المستخدم'}
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {users.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm font-bold text-slate-500">
                لا يوجد مستخدمون مسجلون بعد.
              </div>
            ) : (
              users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">{u.displayName}</h3>
                      {!u.active && (
                        <span className="text-xs font-bold text-rose-600">موقوف</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                      <span dir="ltr" className="font-mono text-blue-900">
                        {u.username}
                      </span>
                      <span>·</span>
                      <span>{u.age} سنة</span>
                      {u.passkeyCount && u.passkeyCount > 0 ? (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <Fingerprint className="h-3.5 w-3.5" aria-hidden="true" />
                            بصمة مفعلة ({u.passkeyCount})
                          </span>
                        </>
                      ) : null}
                      {u.permissions && Object.keys(u.permissions).length > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-amber-700">صلاحيات مخصصة</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {u.passkeyCount && u.passkeyCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => void handleClearStudentPasskeys(u.id)}
                        className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                      >
                        <Fingerprint className="h-3.5 w-3.5" />
                        مسح البصمة
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => startEditUser(u)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </button>

                    {confirmDeleteUserId === u.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDeleteUser(u.id)}
                          className="min-h-9 cursor-pointer rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
                        >
                          تأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(null)}
                          className="min-h-9 cursor-pointer rounded-xl px-2 text-xs font-semibold text-slate-500"
                        >
                          إلغاء
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUserId(u.id)}
                        aria-label={`حذف ${u.displayName}`}
                        className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-slate-200 px-2.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: VISIBILITY PERMISSIONS, WELCOME MESSAGE & OWNER FINGERPRINT */}
      {activeTab === 'permissions' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <h2 className="text-lg font-extrabold text-slate-900">صلاحيات الظهور في صفحات المستخدمين</h2>
              <p className="mt-1 text-xs text-slate-600">
                تحكم مباشرة فيما يظهر أو يختفي للطلاب والزوار. كما يمكنك تخصيص صلاحيات حساب طالب
                بعينه من تبويب «المستخدمون».
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {PERMISSION_LABELS.map((item) => {
                const enabled = permissions[item.key];
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                      enabled
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">{item.label}</div>
                      <div
                        className={`mt-0.5 text-xs font-bold ${
                          enabled ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {enabled ? 'ظاهر للمستخدمين' : 'مخفي عن المستخدمين'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => void handleToggleGlobalPermission(item.key)}
                      className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors ${
                        enabled ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                          enabled ? '-translate-x-6' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleSaveWelcomeMessage}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="text-base font-extrabold text-slate-900">
                رسالة الترحيب في واجهة تسجيل الدخول
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                تظهر هذه الرسالة أسفل شعار Miss Fatma عند فتح البرنامج.
              </p>
              <textarea
                rows={3}
                maxLength={260}
                value={welcomeMessageInput}
                onChange={(e) => setWelcomeMessageInput(e.target.value)}
                className="mt-3 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm leading-relaxed"
              />
              <button
                type="submit"
                className="mt-3 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-900 px-5 text-xs font-bold text-white hover:bg-blue-800"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                حفظ الرسالة
              </button>
            </form>

            <PasskeyManagerPanel
              title="بصمة المالك (Owner Fingerprint)"
              subtitle="فعّل بصمتك للدخول السريع عند الضغط 5 مرات على شعار Miss Fatma."
              onChanged={() => void loadStatus()}
            />
          </div>
        </div>
      )}

      {/* TAB 4: PROGRAMS, REWARDS & CERTIFICATES */}
      {activeTab === 'rewards' && (
        <OwnerProgramsRewardsTab
          programs={programs}
          rewards={rewards}
          certificates={certificates}
          users={users}
          onReload={loadAdminData}
          onPublicDataChanged={onPublicDataChanged}
          showToast={showToast}
        />
      )}

      {/* TAB: MAGAZINE GALLERY */}
      {activeTab === 'gallery' && (
        <OwnerGalleryPanel onToast={showToast} onChanged={onPublicDataChanged} />
      )}

      {/* TAB: MESSAGES */}
      {activeTab === 'messages' && (
        <MessagesView
          sessionUser={sessionUser}
          siteConfig={siteConfig}
          compact
          onUnreadChange={onUnreadChange}
        />
      )}

      {/* TAB 5: STUDENT RESULTS */}
      {activeTab === 'results' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-slate-900">نتائج الاختبارات المحددة بوقت</h2>
            {attempts.length > 0 && (
              <div>
                {confirmClearAttempts ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleClearAttempts()}
                      className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      تأكيد المسح
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAttempts(false)}
                      className="cursor-pointer rounded-xl px-2 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAttempts(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    مسح السجل
                  </button>
                )}
              </div>
            )}
          </div>

          {attempts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-sm font-bold text-slate-500">
              لا توجد نتائج مسجلة بعد.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                    <th className="py-2.5 pl-3">الطالب</th>
                    <th className="py-2.5 px-3">الاختبار</th>
                    <th className="py-2.5 px-3">الدرجة</th>
                    <th className="py-2.5 px-3">الدقة</th>
                    <th className="py-2.5 px-3">الوقت</th>
                    <th className="py-2.5 pr-3">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pl-3">
                        <div className="font-bold text-slate-900">{a.displayName}</div>
                        <div className="font-mono text-xs text-slate-500" dir="ltr">
                          {a.username}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-semibold">{a.examTitle}</div>
                        <div className="font-mono text-xs text-slate-500">
                          {a.operations.map((op) => OPERATION_META[op].symbol).join(' ')}
                        </div>
                      </td>
                      <td
                        dir="ltr"
                        className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums"
                      >
                        {a.score} / {a.answered}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-emerald-700 tabular-nums">
                        {a.accuracy}%
                      </td>
                      <td
                        dir="ltr"
                        className="py-3 px-3 text-right font-mono text-xs text-slate-600 tabular-nums"
                      >
                        {formatTimerMMSS(a.timeSpentSeconds)}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(a.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
