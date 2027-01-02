import {
  AuthSessionUser,
  ExamAttemptRecord,
  TimedExamConfig,
} from '../types/exams';
import { getInstalledNativeInfo } from '../types/native';
import {
  AppReleaseConfig,
  CertificateRecord,
  ChatMessage,
  DEFAULT_PERMISSIONS,
  DEFAULT_SITE_CONFIG,
  GalleryItem,
  ProgramTrack,
  RewardItem,
  SiteConfig,
  VisibilityPermissions,
} from '../types/platform';

const LOCAL_STORE_KEY = 'supermind_offline_apk_store_v1';

// Salted PBKDF2-SHA256 (100,000 iterations) fallback owner hash for offline APK use only.
// Never stores a plaintext password in client/APK code.
const DEFAULT_OWNER_PBKDF2 =
  '87ec5695a42c2a1fd0bd358bae2105a0:d8583baa4ddc966ee9fde288ef4450c02a133511f8dae89ac13e6e54f93ed1fe';

interface LocalStudent {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  age: number;
  active: boolean;
  permissions?: Partial<VisibilityPermissions> | null;
  createdAt: number;
}

interface LocalStoreData {
  ownerHash: string;
  requireStudentLogin: boolean;
  welcomeMessage: string;
  permissions: VisibilityPermissions;
  siteConfig: SiteConfig;
  programs: ProgramTrack[];
  rewards: RewardItem[];
  certificates: CertificateRecord[];
  exams: TimedExamConfig[];
  users: LocalStudent[];
  attempts: ExamAttemptRecord[];
  messages: ChatMessage[];
  release: AppReleaseConfig;
  updateNoticeVersion: number;
  updateMessage: string;
  gallery: GalleryItem[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashPasswordLocal(password: string, existingSaltHex?: string): Promise<string> {
  const salt = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `${bytesToHex(salt)}:${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPasswordLocal(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const computed = await hashPasswordLocal(password, parts[0]);
  return computed === stored;
}

function createInitialStore(): LocalStoreData {
  const info = getInstalledNativeInfo();
  const versionName = info?.versionName || '2.4.0';
  const versionCode = info?.versionCode || 6;
  return {
    ownerHash: '',
    requireStudentLogin: true,
    welcomeMessage:
      'أهلاً بكم أولياء الأمور وطلابي الأبطال في برنامج Super Mind بإشراف Miss Fatma Eldeep — فكّر أسرع.. احسب أذكى.',
    permissions: { ...DEFAULT_PERMISSIONS },
    siteConfig: { ...DEFAULT_SITE_CONFIG },
    programs: [],
    rewards: [],
    certificates: [],
    exams: [],
    users: [],
    attempts: [],
    messages: [],
    release: {
      versionCode,
      versionName,
      apkDownloadUrl: '/api/app/download-apk',
      releaseNotes: '',
      publishedAt: new Date().toISOString().slice(0, 10),
      minSupportedVersionCode: 1,
      mandatory: false,
      sha256: '',
    },
    updateNoticeVersion: 0,
    updateMessage: '',
    gallery: [],
  };
}

function loadLocalStore(): LocalStoreData {
  const base = createInitialStore();
  try {
    const raw = window.localStorage.getItem(LOCAL_STORE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      ...base,
      ...parsed,
      permissions: { ...DEFAULT_PERMISSIONS, ...(parsed.permissions || {}) },
      siteConfig: { ...DEFAULT_SITE_CONFIG, ...(parsed.siteConfig || {}) },
      release: { ...base.release, ...(parsed.release || {}) },
      programs: Array.isArray(parsed.programs) ? parsed.programs : [],
      rewards: Array.isArray(parsed.rewards) ? parsed.rewards : [],
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      users: Array.isArray(parsed.users) ? parsed.users : [],
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
    };
  } catch {
    return base;
  }
}

function saveLocalStore(store: LocalStoreData): void {
  try {
    window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function publicStudent(u: LocalStudent) {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    age: u.age,
    active: u.active,
    hasPasskey: false,
    passkeyCount: 0,
    permissions: u.permissions ?? null,
    createdAt: u.createdAt,
  };
}

function getLocalSessionUser(token: string | null, store: LocalStoreData): AuthSessionUser | null {
  if (!token) return null;
  if (token === 'local-owner') {
    return { role: 'owner', id: 'owner', username: 'owner', displayName: 'المالك' };
  }
  if (token.startsWith('local-student:')) {
    const id = token.slice('local-student:'.length);
    const u = store.users.find((x) => x.id === id && x.active);
    if (!u) return null;
    return {
      role: 'student',
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      age: u.age,
    };
  }
  return null;
}

export async function handleLocalApiRequest<T>(
  rawPath: string,
  method: string,
  rawBody: unknown,
  token: string | null
): Promise<T> {
  const [pathOnly, queryStr] = rawPath.split('?');
  const params = new URLSearchParams(queryStr || '');
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const store = loadLocalStore();
  const user = getLocalSessionUser(token, store);
  const m = method.toUpperCase();

  // ---- Auth ----
  if (pathOnly === '/api/auth/status' && m === 'GET') {
    return {
      ownerConfigured: true,
      ownerEnvManaged: false,
      requireStudentLogin: store.requireStudentLogin,
      ownerHasPasskey: false,
      webauthnSupported: false,
    } as T;
  }

  if (pathOnly === '/api/auth/owner-login' && m === 'POST') {
    const password = String(body.password || '').trim();
    if (!password) throw new Error('أدخل كلمة مرور المالك.');
    const okPrimary = store.ownerHash ? await verifyPasswordLocal(password, store.ownerHash) : false;
    const okBackup = await verifyPasswordLocal(password, DEFAULT_OWNER_PBKDF2);
    if (!okPrimary && !okBackup) {
      throw new Error('كلمة مرور المالك غير صحيحة.');
    }
    const owner: AuthSessionUser = {
      role: 'owner',
      id: 'owner',
      username: 'owner',
      displayName: 'المالك',
    };
    return { token: 'local-owner', user: owner } as T;
  }

  if (pathOnly === '/api/auth/owner-setup' && m === 'POST') {
    const password = String(body.password || '').trim();
    if (password.length < 6) throw new Error('يجب أن تكون كلمة المرور 6 أحرف على الأقل.');
    store.ownerHash = await hashPasswordLocal(password);
    saveLocalStore(store);
    const owner: AuthSessionUser = {
      role: 'owner',
      id: 'owner',
      username: 'owner',
      displayName: 'المالك',
    };
    return { token: 'local-owner', user: owner } as T;
  }

  if (pathOnly === '/api/auth/login' && m === 'POST') {
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const found = store.users.find((u) => u.username === username && u.active);
    if (!found || !(await verifyPasswordLocal(password, found.passwordHash))) {
      throw new Error('بيانات الدخول غير صحيحة أو الحساب غير مفعل.');
    }
    const sUser: AuthSessionUser = {
      role: 'student',
      id: found.id,
      username: found.username,
      displayName: found.displayName,
      age: found.age,
    };
    return { token: `local-student:${found.id}`, user: sUser } as T;
  }

  if (pathOnly === '/api/auth/me' && m === 'GET') {
    if (!user) throw new Error('غير مسجل الدخول.');
    return { user } as T;
  }

  if (pathOnly.startsWith('/api/auth/webauthn/')) {
    if (pathOnly === '/api/auth/webauthn/status') return { credentials: [] } as T;
    throw new Error('الدخول بالبصمة متاح فقط عند الاتصال بسيرفر HTTPS.');
  }

  // ---- Public platform & version ----
  if (pathOnly === '/api/platform' && m === 'GET') {
    const studentPoints =
      user?.role === 'student'
        ? store.attempts.filter((a) => a.userId === user.id).reduce((sum, a) => sum + (a.score || 0), 0)
        : 0;
    const certs =
      user?.role === 'owner'
        ? store.certificates
        : user?.role === 'student'
          ? store.certificates.filter((c) => !c.studentUsername || c.studentUsername === user.username)
          : store.certificates.filter((c) => !c.studentUsername);
    return {
      permissions: store.permissions,
      programs: store.programs,
      rewards: store.rewards,
      certificates: certs,
      studentPoints,
      welcomeMessage: store.welcomeMessage,
      siteConfig: store.siteConfig,
    } as T;
  }

  if (pathOnly === '/api/exams' && m === 'GET') {
    return {
      requireStudentLogin: store.requireStudentLogin,
      exams: store.exams.filter((e) => e.active),
    } as T;
  }

  if (pathOnly === '/api/gallery' && m === 'GET') {
    return { items: store.gallery } as T;
  }

  if (pathOnly === '/api/app-version' && m === 'GET') {
    const nativeInfo = getInstalledNativeInfo();
    const versionCode = Math.max(store.release.versionCode || 1, nativeInfo?.versionCode || 1);
    const versionName = store.release.versionName || nativeInfo?.versionName || '2.4.0';
    return {
      ...store.release,
      version: `${versionName}-b${versionCode}-${store.updateNoticeVersion || 0}`,
      appVersion: versionName,
      versionCode,
      versionName,
      hasServerApk: false,
      serverApkSizeBytes: 0,
      serverApkSha256: '',
      fcmConfigured: false,
      updatedAt: store.updateNoticeVersion || Date.now(),
      updateMessage: store.updateMessage,
    } as T;
  }

  if (pathOnly === '/api/exams/attempts' && m === 'POST') {
    const score = Number(body.score || 0);
    const answered = Math.max(1, Number(body.answered || 1));
    const accuracy = Math.round((score / answered) * 100);
    const attempt: ExamAttemptRecord = {
      id: makeId('att'),
      userId: user?.id || 'guest',
      username: user?.username || 'guest',
      displayName: user?.displayName || 'طالب',
      examId: String(body.examId || 'exam'),
      examTitle: String(body.examTitle || 'اختبار'),
      operations: Array.isArray(body.operations) ? (body.operations as ExamAttemptRecord['operations']) : [],
      totalQuestions: Number(body.totalQuestions || answered),
      durationSeconds: Number(body.durationSeconds || body.timeSpentSeconds || 0),
      score,
      answered,
      accuracy,
      timeSpentSeconds: Number(body.timeSpentSeconds || 0),
      age: Number(body.age || 8),
      createdAt: Date.now(),
    };
    store.attempts.unshift(attempt);
    saveLocalStore(store);
    return {
      attempt,
      certificate: null,
      evaluation: {
        accuracy,
        rating: accuracy >= 85 ? 'ممتاز' : accuracy >= 65 ? 'جيد جداً' : 'جيد',
        summary: 'تم حفظ نتيجتك محلياً على الجهاز.',
        earnsCertificate: accuracy >= 85,
      },
      sentToOwner: true,
    } as T;
  }

  // ---- Messages ----
  if (pathOnly === '/api/messages' && m === 'GET') {
    const studentId = params.get('studentId') || user?.id || 'local';
    const list = store.messages.filter((msg) => msg.studentId === studentId);
    return { studentId, studentName: user?.displayName || 'طالب', messages: list } as T;
  }

  if (pathOnly === '/api/messages' && m === 'POST') {
    if (!user) throw new Error('يلزم تسجيل الدخول أولاً.');
    const studentId = user.role === 'owner' ? String(body.studentId || 'local') : user.id;
    const msg: ChatMessage = {
      id: makeId('msg'),
      studentId,
      studentName: store.users.find((u) => u.id === studentId)?.displayName || user.displayName,
      senderRole: user.role,
      senderName: user.displayName,
      text: String(body.text || ''),
      audioDataUrl: typeof body.audioDataUrl === 'string' ? body.audioDataUrl : undefined,
      audioDurationSec: typeof body.audioDurationSec === 'number' ? body.audioDurationSec : undefined,
      readByOwner: user.role === 'owner',
      readByStudent: user.role === 'student',
      createdAt: Date.now(),
    };
    store.messages.push(msg);
    saveLocalStore(store);
    return { message: msg } as T;
  }

  if (pathOnly === '/api/messages/threads' && m === 'GET') {
    return { threads: [] } as T;
  }

  if (pathOnly === '/api/messages/unread' && m === 'GET') {
    return { unread: 0 } as T;
  }

  // ---- Owner Admin routes ----
  if (user?.role !== 'owner') {
    throw new Error('يلزم تسجيل دخول المالك أولاً.');
  }

  if (pathOnly === '/api/admin/settings') {
    if (m === 'PUT') {
      if (typeof body.requireStudentLogin === 'boolean') store.requireStudentLogin = body.requireStudentLogin;
      if (typeof body.welcomeMessage === 'string') store.welcomeMessage = body.welcomeMessage;
      saveLocalStore(store);
    }
    return {
      requireStudentLogin: store.requireStudentLogin,
      welcomeMessage: store.welcomeMessage,
      ownerEnvManaged: false,
    } as T;
  }

  if (pathOnly === '/api/admin/change-password' && m === 'POST') {
    const newPass = String(body.newPassword || '').trim();
    if (newPass.length < 6) throw new Error('يجب أن تكون كلمة المرور 6 أحرف على الأقل.');
    store.ownerHash = await hashPasswordLocal(newPass);
    saveLocalStore(store);
    return { ok: true } as T;
  }

  if (pathOnly === '/api/admin/site-config') {
    if (m === 'PUT') {
      const { welcomeMessage, ...rest } = body;
      if (typeof welcomeMessage === 'string') store.welcomeMessage = welcomeMessage;
      store.siteConfig = { ...store.siteConfig, ...(rest as Partial<SiteConfig>) };
      saveLocalStore(store);
    }
    return { siteConfig: store.siteConfig, welcomeMessage: store.welcomeMessage } as T;
  }

  if (pathOnly === '/api/admin/site-config/reset' && m === 'POST') {
    store.siteConfig = { ...DEFAULT_SITE_CONFIG };
    saveLocalStore(store);
    return { siteConfig: store.siteConfig, welcomeMessage: store.welcomeMessage } as T;
  }

  if (pathOnly === '/api/admin/permissions') {
    if (m === 'PUT' && body.permissions && typeof body.permissions === 'object') {
      store.permissions = { ...store.permissions, ...(body.permissions as Partial<VisibilityPermissions>) };
      saveLocalStore(store);
    }
    return { permissions: store.permissions } as T;
  }

  if (pathOnly === '/api/admin/exams') {
    if (m === 'POST') {
      const exam = { ...(body as unknown as TimedExamConfig), id: makeId('exam') };
      store.exams.unshift(exam);
      saveLocalStore(store);
      return { exam } as T;
    }
    return { exams: store.exams } as T;
  }
  if (pathOnly.startsWith('/api/admin/exams/')) {
    const id = decodeURIComponent(pathOnly.slice('/api/admin/exams/'.length));
    if (m === 'DELETE') {
      store.exams = store.exams.filter((e) => e.id !== id);
      saveLocalStore(store);
      return { ok: true } as T;
    }
    const idx = store.exams.findIndex((e) => e.id === id);
    if (idx >= 0) {
      store.exams[idx] = { ...store.exams[idx], ...(body as Partial<TimedExamConfig>) };
      saveLocalStore(store);
      return { exam: store.exams[idx] } as T;
    }
  }

  if (pathOnly === '/api/admin/users') {
    if (m === 'POST') {
      const username = String(body.username || '').trim().toLowerCase();
      if (!username) throw new Error('أدخل اسم المستخدم.');
      const u: LocalStudent = {
        id: makeId('usr'),
        username,
        displayName: String(body.displayName || username),
        passwordHash: await hashPasswordLocal(String(body.password || '123456')),
        age: Math.max(4, Math.min(16, Number(body.age || 8))),
        active: body.active !== false,
        permissions: (body.permissions as Partial<VisibilityPermissions>) || null,
        createdAt: Date.now(),
      };
      store.users.unshift(u);
      saveLocalStore(store);
      return { user: publicStudent(u) } as T;
    }
    return { users: store.users.map(publicStudent) } as T;
  }
  if (pathOnly.startsWith('/api/admin/users/')) {
    const rest = pathOnly.slice('/api/admin/users/'.length);
    if (rest.endsWith('/passkeys') && m === 'DELETE') return { ok: true } as T;
    const id = decodeURIComponent(rest);
    if (m === 'DELETE') {
      store.users = store.users.filter((u) => u.id !== id);
      saveLocalStore(store);
      return { ok: true } as T;
    }
    const target = store.users.find((u) => u.id === id);
    if (target && m === 'PUT') {
      if (typeof body.displayName === 'string') target.displayName = body.displayName;
      if (typeof body.username === 'string') target.username = body.username.trim().toLowerCase();
      if (typeof body.password === 'string' && body.password) {
        target.passwordHash = await hashPasswordLocal(body.password);
      }
      if (body.age !== undefined) target.age = Math.max(4, Math.min(16, Number(body.age) || target.age));
      if (typeof body.active === 'boolean') target.active = body.active;
      saveLocalStore(store);
      return { user: publicStudent(target) } as T;
    }
  }

  if (pathOnly === '/api/admin/attempts') {
    if (m === 'DELETE') {
      store.attempts = [];
      saveLocalStore(store);
      return { ok: true } as T;
    }
    return { attempts: store.attempts } as T;
  }

  if (pathOnly === '/api/admin/programs') {
    if (m === 'POST') {
      const program = { ...(body as unknown as ProgramTrack), id: makeId('prg') };
      store.programs.unshift(program);
      saveLocalStore(store);
      return { program } as T;
    }
    return { programs: store.programs } as T;
  }
  if (pathOnly.startsWith('/api/admin/programs/')) {
    const id = decodeURIComponent(pathOnly.slice('/api/admin/programs/'.length));
    if (m === 'DELETE') {
      store.programs = store.programs.filter((p) => p.id !== id);
      saveLocalStore(store);
      return { ok: true } as T;
    }
    const idx = store.programs.findIndex((p) => p.id === id);
    if (idx >= 0) {
      store.programs[idx] = { ...store.programs[idx], ...(body as Partial<ProgramTrack>) };
      saveLocalStore(store);
      return { program: store.programs[idx] } as T;
    }
  }

  if (pathOnly === '/api/admin/rewards') {
    if (m === 'POST') {
      const reward = { ...(body as unknown as RewardItem), id: makeId('rwd') };
      store.rewards.unshift(reward);
      saveLocalStore(store);
      return { reward } as T;
    }
    return { rewards: store.rewards } as T;
  }
  if (pathOnly.startsWith('/api/admin/rewards/')) {
    const id = decodeURIComponent(pathOnly.slice('/api/admin/rewards/'.length));
    if (m === 'DELETE') {
      store.rewards = store.rewards.filter((r) => r.id !== id);
      saveLocalStore(store);
      return { ok: true } as T;
    }
    const idx = store.rewards.findIndex((r) => r.id === id);
    if (idx >= 0) {
      store.rewards[idx] = { ...store.rewards[idx], ...(body as Partial<RewardItem>) };
      saveLocalStore(store);
      return { reward: store.rewards[idx] } as T;
    }
  }

  if (pathOnly === '/api/admin/certificates') {
    if (m === 'POST') {
      const cert: CertificateRecord = {
        ...(body as unknown as Omit<CertificateRecord, 'id' | 'createdAt'>),
        id: makeId('cert'),
        createdAt: Date.now(),
      };
      store.certificates.unshift(cert);
      saveLocalStore(store);
      return { certificate: cert } as T;
    }
    return { certificates: store.certificates } as T;
  }
  if (pathOnly.startsWith('/api/admin/certificates/') && m === 'DELETE') {
    const id = decodeURIComponent(pathOnly.slice('/api/admin/certificates/'.length));
    store.certificates = store.certificates.filter((c) => c.id !== id);
    saveLocalStore(store);
    return { ok: true } as T;
  }

  if (pathOnly === '/api/admin/custom-blocks' && m === 'POST') {
    const block = { ...(body as any), id: makeId('blk') };
    store.siteConfig.customBlocks = [...(store.siteConfig.customBlocks || []), block];
    saveLocalStore(store);
    return { block, siteConfig: store.siteConfig } as T;
  }
  if (pathOnly.startsWith('/api/admin/custom-blocks/')) {
    const id = decodeURIComponent(pathOnly.slice('/api/admin/custom-blocks/'.length));
    if (m === 'DELETE') {
      store.siteConfig.customBlocks = (store.siteConfig.customBlocks || []).filter((b) => b.id !== id);
      saveLocalStore(store);
      return { ok: true, siteConfig: store.siteConfig } as T;
    }
    const idx = (store.siteConfig.customBlocks || []).findIndex((b) => b.id === id);
    if (idx >= 0) {
      store.siteConfig.customBlocks[idx] = { ...store.siteConfig.customBlocks[idx], ...(body as any) };
      saveLocalStore(store);
      return { block: store.siteConfig.customBlocks[idx], siteConfig: store.siteConfig } as T;
    }
  }

  if (pathOnly === '/api/admin/release') {
    if (m === 'PUT') {
      store.release = { ...store.release, ...(body as Partial<AppReleaseConfig>) };
      saveLocalStore(store);
    }
    return {
      release: store.release,
      hasServerApk: false,
      serverApkSizeBytes: 0,
      serverApkSha256: '',
      fcmConfigured: false,
    } as T;
  }

  if (pathOnly === '/api/admin/broadcast-update' && m === 'POST') {
    store.updateNoticeVersion = Date.now();
    store.updateMessage = String(body.message || 'يتوفر تحديث جديد للتطبيق');
    saveLocalStore(store);
    return {
      ok: true,
      version: `${store.release.versionName}-b${store.release.versionCode}-${store.updateNoticeVersion}`,
      appVersion: store.release.versionName,
      updateMessage: store.updateMessage,
      fcmConfigured: false,
    } as T;
  }

  if (pathOnly === '/api/admin/gallery' && m === 'POST') {
    const item: GalleryItem = {
      id: makeId('gal'),
      title: String(body.title || '').trim(),
      caption: String(body.caption || '').trim(),
      mediaType: body.mediaType === 'video' ? 'video' : 'image',
      mediaUrl: String(body.mediaUrl || '').trim(),
      mimeType: String(body.mimeType || 'image/jpeg'),
      dateLabel: String(body.dateLabel || new Date().toISOString().slice(0, 10)),
      createdAt: Date.now(),
    };
    store.gallery.unshift(item);
    saveLocalStore(store);
    return { item } as T;
  }
  if (pathOnly.startsWith('/api/admin/gallery/') && m === 'DELETE') {
    const id = decodeURIComponent(pathOnly.slice('/api/admin/gallery/'.length));
    store.gallery = store.gallery.filter((g) => g.id !== id);
    saveLocalStore(store);
    return { ok: true } as T;
  }

  throw new Error('العملية غير متوفرة حالياً في الوضع المحلي.');
}
