import {
  AuthSessionUser,
  AuthStatusResponse,
  ExamAttemptRecord,
  ExamDifficulty,
  MathOperation,
  PasskeyCredentialMeta,
  StudentUserPublic,
  TimedExamConfig,
} from '../types/exams';
import {
  AppReleaseConfig,
  AppVersionResponse,
  CertificateRecord,
  ChatMessage,
  ChatThreadSummary,
  CustomHomeBlock,
  GalleryItem,
  ProgramTrack,
  PublicPlatformData,
  RewardIconType,
  RewardItem,
  SiteConfig,
  VisibilityPermissions,
} from '../types/platform';

import { getInstalledNativeInfo } from '../types/native';
import { handleLocalApiRequest } from './localStore';

let memoryToken: string | null = null;
const API_BASE_STORAGE_KEY = 'supermind_api_base_url_v1';

export function getApiBaseUrl(): string {
  try {
    const saved = window.localStorage.getItem(API_BASE_STORAGE_KEY)?.trim() || '';
    if (saved && /^https:\/\/[^\s/]+/i.test(saved)) {
      return saved.replace(/\/+$/, '');
    }
  } catch {
    // ignore storage errors
  }
  const envBase = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim() || '';
  if (envBase && /^https:\/\/[^\s/]+/i.test(envBase)) {
    return envBase.replace(/\/+$/, '');
  }
  return '';
}

export function setApiBaseUrl(raw: string): string {
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) {
    try {
      window.localStorage.removeItem(API_BASE_STORAGE_KEY);
    } catch {
      // ignore
    }
    return '';
  }
  if (!/^https:\/\/[^\s/]+/i.test(cleaned)) {
    throw new Error('رابط السيرفر يجب أن يبدأ بـ https://');
  }
  try {
    window.localStorage.setItem(API_BASE_STORAGE_KEY, cleaned);
  } catch {
    // ignore
  }
  return cleaned;
}

export function resolveApiUrl(path: string): string {
  if (/^https:\/\//i.test(path)) return path;
  const base = getApiBaseUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

const inFlightGet = new Map<string, Promise<unknown>>();
const getResponseCache = new Map<string, { expiresAt: number; data: unknown }>();

const GET_CACHE_TTL_MS: Record<string, number> = {
  '/api/app-version': 60_000,
  '/api/auth/status': 15_000,
  '/api/exams': 10_000,
  '/api/platform': 10_000,
  '/api/gallery': 15_000,
};

export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    getResponseCache.clear();
    return;
  }
  for (const key of getResponseCache.keys()) {
    if (key.includes(prefix)) {
      getResponseCache.delete(key);
    }
  }
}

export function setAuthToken(token: string | null): void {
  memoryToken = token;
  invalidateApiCache();
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  bypassCache = false
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isStandaloneApk = Boolean(
    typeof window !== 'undefined' && getInstalledNativeInfo() && !getApiBaseUrl()
  );
  if (isStandaloneApk) {
    let parsedBody: unknown = undefined;
    if (typeof options.body === 'string') {
      try {
        parsedBody = JSON.parse(options.body);
      } catch {
        parsedBody = undefined;
      }
    }
    return handleLocalApiRequest<T>(path, method, parsedBody, memoryToken);
  }

  const cacheKey = `${getApiBaseUrl() || 'same-origin'}:${memoryToken ? 'auth' : 'anon'}:${path}`;
  const ttlMs = method === 'GET' ? GET_CACHE_TTL_MS[path] : undefined;

  if (method === 'GET' && !bypassCache) {
    if (ttlMs) {
      const cached = getResponseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data as T;
      }
    }
    const existing = inFlightGet.get(cacheKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const runFetch = async (): Promise<T> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (memoryToken) {
      headers.Authorization = `Bearer ${memoryToken}`;
    }

    let res: Response;
    try {
      res = await fetch(resolveApiUrl(path), {
        ...options,
        method,
        headers,
      });
    } catch {
      throw new Error('تعذر الاتصال بالسيرفر. تحقق من الإنترنت.');
    }

    if (res.status === 429) {
      let msg = 'تم تجاوز عدد الطلبات المسموح به مؤقتاً. انتظر قليلاً ثم أعد المحاولة.';
      const ct429 = res.headers.get('content-type') || '';
      if (ct429.toLowerCase().includes('application/json')) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        if (errBody.error) msg = errBody.error;
      }
      throw new Error(msg);
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      if (typeof window !== 'undefined' && getInstalledNativeInfo()) {
        let parsedBody: unknown = undefined;
        if (typeof options.body === 'string') {
          try {
            parsedBody = JSON.parse(options.body);
          } catch {
            parsedBody = undefined;
          }
        }
        return handleLocalApiRequest<T>(path, method, parsedBody, memoryToken);
      }
      throw new Error('تعذر استلام بيانات صالحة من السيرفر.');
    }

    let data: { error?: string } & T;
    try {
      data = (await res.json()) as { error?: string } & T;
    } catch {
      throw new Error('استجابة السيرفر غير صالحة.');
    }

    if (!res.ok) {
      throw new Error(data.error || 'حدث خطأ أثناء الاتصال بالخادم.');
    }

    if (method === 'GET' && ttlMs) {
      getResponseCache.set(cacheKey, { expiresAt: Date.now() + ttlMs, data });
    } else if (method !== 'GET') {
      invalidateApiCache();
    }
    return data;
  };

  if (method === 'GET' && !bypassCache) {
    const promise = runFetch().finally(() => {
      inFlightGet.delete(cacheKey);
    });
    inFlightGet.set(cacheKey, promise);
    return promise;
  }

  return runFetch();
}

function assertAuthResponse(
  res: { token?: string; user?: AuthSessionUser }
): { token: string; user: AuthSessionUser } {
  if (!res || typeof res.token !== 'string' || !res.token || !res.user || !res.user.role) {
    throw new Error('تعذر استلام بيانات الحساب من السيرفر. تأكد من اتصال التطبيق بسيرفر HTTPS صالح.');
  }
  return { token: res.token, user: res.user };
}

export const api = {
  authStatus: () => apiRequest<AuthStatusResponse>('/api/auth/status'),
  ownerSetup: async (password: string) =>
    assertAuthResponse(
      await apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/owner-setup', {
        method: 'POST',
        body: JSON.stringify({ password }),
      })
    ),
  ownerLogin: async (password: string) =>
    assertAuthResponse(
      await apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/owner-login', {
        method: 'POST',
        body: JSON.stringify({ password }),
      })
    ),
  studentLogin: async (username: string, password: string) =>
    assertAuthResponse(
      await apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      })
    ),
  me: () => apiRequest<{ user: AuthSessionUser }>('/api/auth/me'),

  getPublicExams: () =>
    apiRequest<{ requireStudentLogin: boolean; exams: TimedExamConfig[] }>('/api/exams'),
  submitAttempt: (payload: {
    examId: string;
    examTitle?: string;
    operations?: MathOperation[];
    totalQuestions?: number;
    maxLevelReached?: number;
    score: number;
    answered: number;
    timeSpentSeconds: number;
    age: number;
  }) =>
    apiRequest<{
      attempt: ExamAttemptRecord;
      certificate: CertificateRecord | null;
      evaluation: {
        accuracy: number;
        rating: string;
        summary: string;
        earnsCertificate: boolean;
      };
      sentToOwner: boolean;
    }>('/api/exams/attempts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin
  adminGetSettings: () =>
    apiRequest<{
      requireStudentLogin: boolean;
      welcomeMessage: string;
      ownerEnvManaged: boolean;
    }>('/api/admin/settings'),
  adminUpdateSettings: (payload: { requireStudentLogin?: boolean; welcomeMessage?: string }) =>
    apiRequest<{ requireStudentLogin: boolean; welcomeMessage: string }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminChangeOwnerPassword: (newPassword: string) =>
    apiRequest<{ ok: boolean }>('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),

  adminGetExams: () => apiRequest<{ exams: TimedExamConfig[] }>('/api/admin/exams'),
  adminCreateExam: (payload: {
    title: string;
    durationSeconds: number;
    questionCount: number;
    operations: MathOperation[];
    difficulty: ExamDifficulty;
    active: boolean;
  }) =>
    apiRequest<{ exam: TimedExamConfig }>('/api/admin/exams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateExam: (
    id: string,
    payload: Partial<{
      title: string;
      durationSeconds: number;
      questionCount: number;
      operations: MathOperation[];
      difficulty: ExamDifficulty;
      active: boolean;
    }>
  ) =>
    apiRequest<{ exam: TimedExamConfig }>(`/api/admin/exams/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteExam: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/exams/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminGetUsers: () => apiRequest<{ users: StudentUserPublic[] }>('/api/admin/users'),
  adminCreateUser: (payload: {
    username: string;
    displayName: string;
    password: string;
    age: number;
    active: boolean;
    permissions?: Partial<VisibilityPermissions>;
  }) =>
    apiRequest<{ user: StudentUserPublic }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateUser: (
    id: string,
    payload: Partial<{
      username: string;
      displayName: string;
      password: string;
      age: number;
      active: boolean;
      permissions: Partial<VisibilityPermissions> | null;
    }>
  ) =>
    apiRequest<{ user: StudentUserPublic }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteUser: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminGetAttempts: () => apiRequest<{ attempts: ExamAttemptRecord[] }>('/api/admin/attempts'),
  adminClearAttempts: () =>
    apiRequest<{ ok: boolean }>('/api/admin/attempts', { method: 'DELETE' }),

  // Platform public data
  getPlatformData: () => apiRequest<PublicPlatformData>('/api/platform'),

  // Admin permissions
  adminGetPermissions: () =>
    apiRequest<{ permissions: VisibilityPermissions }>('/api/admin/permissions'),
  adminUpdatePermissions: (permissions: Partial<VisibilityPermissions>) =>
    apiRequest<{ permissions: VisibilityPermissions }>('/api/admin/permissions', {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    }),

  // Admin programs CRUD
  adminGetPrograms: () => apiRequest<{ programs: ProgramTrack[] }>('/api/admin/programs'),
  adminCreateProgram: (payload: {
    title: string;
    ageRange: string;
    levelCount: string;
    summary: string;
    active: boolean;
  }) =>
    apiRequest<{ program: ProgramTrack }>('/api/admin/programs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateProgram: (
    id: string,
    payload: Partial<Omit<ProgramTrack, 'id'>>
  ) =>
    apiRequest<{ program: ProgramTrack }>(`/api/admin/programs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteProgram: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/programs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin rewards CRUD
  adminGetRewards: () => apiRequest<{ rewards: RewardItem[] }>('/api/admin/rewards'),
  adminCreateReward: (payload: {
    title: string;
    requiredPoints: number;
    iconType: RewardIconType;
    note: string;
    active: boolean;
  }) =>
    apiRequest<{ reward: RewardItem }>('/api/admin/rewards', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateReward: (
    id: string,
    payload: Partial<Omit<RewardItem, 'id'>>
  ) =>
    apiRequest<{ reward: RewardItem }>(`/api/admin/rewards/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteReward: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/rewards/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Admin certificates CRUD
  adminGetCertificates: () =>
    apiRequest<{ certificates: CertificateRecord[] }>('/api/admin/certificates'),
  adminCreateCertificate: (payload: {
    studentUsername: string;
    studentName: string;
    programTitle: string;
    achievement: string;
    scoreText: string;
    issuedDate: string;
    issuedBy: string;
  }) =>
    apiRequest<{ certificate: CertificateRecord }>('/api/admin/certificates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeleteCertificate: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/certificates/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  adminClearUserPasskeys: (userId: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(userId)}/passkeys`, {
      method: 'DELETE',
    }),

  // Admin interface / site configuration & custom home blocks CRUD
  adminGetSiteConfig: () =>
    apiRequest<{ siteConfig: SiteConfig; welcomeMessage: string }>('/api/admin/site-config'),
  adminUpdateSiteConfig: (payload: Partial<SiteConfig> & { welcomeMessage?: string }) =>
    apiRequest<{ siteConfig: SiteConfig; welcomeMessage: string }>('/api/admin/site-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminResetSiteConfig: () =>
    apiRequest<{ siteConfig: SiteConfig; welcomeMessage: string }>('/api/admin/site-config/reset', {
      method: 'POST',
    }),
  adminCreateCustomBlock: (payload: Omit<CustomHomeBlock, 'id'>) =>
    apiRequest<{ block: CustomHomeBlock; siteConfig: SiteConfig }>('/api/admin/custom-blocks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateCustomBlock: (
    id: string,
    payload: Partial<Omit<CustomHomeBlock, 'id'>>
  ) =>
    apiRequest<{ block: CustomHomeBlock; siteConfig: SiteConfig }>(
      `/api/admin/custom-blocks/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  adminDeleteCustomBlock: (id: string) =>
    apiRequest<{ ok: boolean; siteConfig: SiteConfig }>(
      `/api/admin/custom-blocks/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),

  // WebAuthn / Fingerprint Passkeys
  webauthnStatus: () =>
    apiRequest<{ credentials: PasskeyCredentialMeta[] }>('/api/auth/webauthn/status'),
  webauthnRegisterOptions: () =>
    apiRequest<{ options: unknown; challengeKey: string }>(
      '/api/auth/webauthn/register/options',
      { method: 'POST' }
    ),
  webauthnRegisterVerify: (payload: {
    challengeKey: string;
    response: unknown;
    label?: string;
  }) =>
    apiRequest<{ credential: PasskeyCredentialMeta }>('/api/auth/webauthn/register/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  webauthnLoginOptions: (payload: { role: 'owner' | 'student'; username?: string }) =>
    apiRequest<{ options: unknown; challengeKey: string }>('/api/auth/webauthn/login/options', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  webauthnLoginVerify: async (payload: { challengeKey: string; response: unknown }) =>
    assertAuthResponse(
      await apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/webauthn/login/verify', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    ),
  webauthnDeleteCredential: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/auth/webauthn/credentials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Persistent Student/Parent <-> Teacher Chat
  getMessages: (studentId?: string) =>
    apiRequest<{ studentId: string; studentName: string; messages: ChatMessage[] }>(
      studentId ? `/api/messages?studentId=${encodeURIComponent(studentId)}` : '/api/messages'
    ),
  sendMessage: (payload: {
    text?: string;
    studentId?: string;
    audioDataUrl?: string;
    audioDurationSec?: number;
  }) =>
    apiRequest<{ message: ChatMessage }>('/api/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMessageThreads: () =>
    apiRequest<{ threads: ChatThreadSummary[] }>('/api/messages/threads'),
  getUnreadMessagesCount: () =>
    apiRequest<{ unread: number }>('/api/messages/unread'),

  // App version & centralized release management
  getAppVersion: (forceRefresh = false) =>
    apiRequest<AppVersionResponse>('/api/app-version', {}, forceRefresh),
  adminGetRelease: () =>
    apiRequest<{
      release: AppReleaseConfig;
      hasServerApk: boolean;
      serverApkSizeBytes: number;
      serverApkSha256: string;
      fcmConfigured: boolean;
    }>('/api/admin/release'),
  adminUpdateRelease: (payload: Partial<AppReleaseConfig>) =>
    apiRequest<{
      release: AppReleaseConfig;
      hasServerApk: boolean;
      serverApkSizeBytes: number;
      serverApkSha256: string;
      fcmConfigured: boolean;
    }>('/api/admin/release', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminBroadcastUpdate: (message?: string) =>
    apiRequest<{
      ok: boolean;
      version: string;
      appVersion: string;
      updateMessage: string;
      fcmConfigured: boolean;
    }>('/api/admin/broadcast-update', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Magazine Gallery (Student Attendance Photos & Videos)
  getGallery: () => apiRequest<{ items: GalleryItem[] }>('/api/gallery'),
  adminUploadGalleryFile: async (
    file: File
  ): Promise<{ mediaUrl: string; mediaType: 'image' | 'video'; mimeType: string }> => {
    const isStandaloneApk = Boolean(
      typeof window !== 'undefined' && getInstalledNativeInfo() && !getApiBaseUrl()
    );
    if (isStandaloneApk) {
      if (file.type.startsWith('video/')) {
        throw new Error('رفع ملفات الفيديو مباشرة يتطلب سيرفر متصل؛ داخل التطبيق بدون سيرفر يمكنك إضافة رابط فيديو https://.');
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
        reader.readAsDataURL(file);
      });
      return { mediaUrl: dataUrl, mediaType: 'image', mimeType: file.type || 'image/jpeg' };
    }
    const headers: Record<string, string> = {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Mime-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    };
    if (memoryToken) {
      headers.Authorization = `Bearer ${memoryToken}`;
    }
    const res = await fetch(resolveApiUrl('/api/admin/gallery/upload'), {
      method: 'POST',
      headers,
      body: file,
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      mediaUrl?: string;
      mediaType?: 'image' | 'video';
      mimeType?: string;
    };
    if (!res.ok || !data.mediaUrl) {
      throw new Error(data.error || 'تعذر رفع الملف.');
    }
    return {
      mediaUrl: data.mediaUrl,
      mediaType: data.mediaType === 'video' ? 'video' : 'image',
      mimeType: data.mimeType || file.type || 'image/jpeg',
    };
  },
  adminCreateGalleryItem: (payload: {
    title: string;
    caption: string;
    mediaType: 'image' | 'video';
    mediaUrl: string;
    mimeType: string;
    dateLabel: string;
  }) =>
    apiRequest<{ item: GalleryItem }>('/api/admin/gallery', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeleteGalleryItem: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/gallery/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
