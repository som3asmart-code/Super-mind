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
  ProgramTrack,
  PublicPlatformData,
  RewardIconType,
  RewardItem,
  SiteConfig,
  VisibilityPermissions,
} from '../types/platform';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || 'حدث خطأ أثناء الاتصال بالخادم.');
  }
  return data;
}

export const api = {
  authStatus: () => apiRequest<AuthStatusResponse>('/api/auth/status'),
  ownerSetup: (password: string) =>
    apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/owner-setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  ownerLogin: (password: string) =>
    apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/owner-login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  studentLogin: (username: string, password: string) =>
    apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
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
  webauthnLoginVerify: (payload: { challengeKey: string; response: unknown }) =>
    apiRequest<{ token: string; user: AuthSessionUser }>('/api/auth/webauthn/login/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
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
  getAppVersion: () => apiRequest<AppVersionResponse>('/api/app-version'),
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
};
