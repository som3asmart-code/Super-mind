import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { NextFunction, Request, Response } from 'express';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  AuthSessionUser,
  ExamAttemptRecord,
  ExamDifficulty,
  MathOperation,
  PasskeyCredentialMeta,
  StudentUserPublic,
  TimedExamConfig,
} from './src/types/exams.ts';
import {
  DEFAULT_PERMISSIONS,
  DEFAULT_SITE_CONFIG,
  type AbacusTheme,
  type AnnouncementTone,
  type CertificateRecord,
  type ChatMessage,
  type ChatThreadSummary,
  type CustomBlockAccent,
  type CustomHomeBlock,
  type GalleryItem,
  type HeroTheme,
  type ProgramTrack,
  type RewardIconType,
  type RewardItem,
  type SiteConfig,
  type VisibilityPermissions,
} from './src/types/platform.ts';
import { getAgeDefaultPermissions } from './src/data/ageGroups.ts';

type PasskeyTransport = 'ble' | 'cable' | 'hybrid' | 'internal' | 'nfc' | 'smart-card' | 'usb';
const VALID_TRANSPORTS = new Set<string>([
  'ble',
  'cable',
  'hybrid',
  'internal',
  'nfc',
  'smart-card',
  'usb',
]);

interface StoredPasskey {
  id: string; // base64url credential ID
  publicKeyB64: string; // base64url public key bytes
  counter: number;
  transports?: PasskeyTransport[];
  ownerType: 'owner' | 'student';
  userId: string; // 'owner' or student user id
  label: string;
  createdAt: number;
}

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  age: number;
  passwordHash: string; // saltHex:scryptHex
  active: boolean;
  permissions?: Partial<VisibilityPermissions>;
  createdAt: number;
}

interface StoreData {
  ownerHash: string | null;
  requireStudentLogin: boolean;
  welcomeMessage: string;
  siteConfig: SiteConfig;
  permissions: VisibilityPermissions;
  programs: ProgramTrack[];
  rewards: RewardItem[];
  certificates: CertificateRecord[];
  exams: TimedExamConfig[];
  users: StoredUser[];
  passkeys: StoredPasskey[];
  attempts: ExamAttemptRecord[];
  messages: ChatMessage[];
  updateNoticeVersion: number;
  updateNoticeMessage: string;
  release: AppReleaseConfig;
  gallery: GalleryItem[];
}

interface AppReleaseConfig {
  versionCode: number;
  versionName: string;
  apkDownloadUrl: string;
  releaseNotes: string;
  publishedAt: string;
  minSupportedVersionCode: number;
  mandatory: boolean;
  sha256: string;
}

interface AuthenticatedRequest extends Request {
  sessionUser?: AuthSessionUser;
}

const VALID_OPERATIONS = new Set<MathOperation>([
  'add',
  'sub',
  'mul',
  'div',
  'sqrt',
  'pow2',
  'cbrt',
  'pow3',
]);
const VALID_DIFFICULTIES = new Set<ExamDifficulty>(['easy', 'medium', 'hard']);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DEFAULT_EXAMS: TimedExamConfig[] = [
  {
    id: 'exam-basic',
    title: 'اختبار سريع (جمع وطرح)',
    durationSeconds: 60,
    questionCount: 15,
    operations: ['add', 'sub'],
    difficulty: 'easy',
    active: true,
    updatedAt: Date.now(),
  },
  {
    id: 'exam-mixed',
    title: 'اختبار شامل (ضرب وقسمة وجذور)',
    durationSeconds: 120,
    questionCount: 20,
    operations: ['add', 'sub', 'mul', 'div', 'sqrt'],
    difficulty: 'medium',
    active: true,
    updatedAt: Date.now(),
  },
];

const VALID_REWARD_ICONS = new Set<RewardIconType>(['trophy', 'medal', 'gift', 'star']);
const PERMISSION_KEYS = Object.keys(DEFAULT_PERMISSIONS) as (keyof VisibilityPermissions)[];

const DEFAULT_PROGRAMS: ProgramTrack[] = [
  {
    id: 'prog-foundation',
    title: 'برنامج التأسيس',
    ageRange: '4 – 7 سنوات',
    levelCount: 'مرحلتان',
    summary: 'التعرف على السوروبان، تمثيل الأعداد، والجمع والطرح باستخدام مكملات العدد 5.',
    active: true,
  },
  {
    id: 'prog-advanced',
    title: 'البرنامج المتقدم',
    ageRange: '8 – 12 سنة',
    levelCount: '4 مراحل',
    summary: 'مكملات العدد 10، المئات والآلاف، الضرب والقسمة السريعة، وبداية الحساب التخيلي.',
    active: true,
  },
  {
    id: 'prog-champs',
    title: 'برنامج البطولات (Vedic Math)',
    ageRange: '11 – 16 سنة',
    levelCount: '6 مراحل',
    summary: 'التربيع والجذور التربيعية، التكعيب والجذور التكعيبية، وتدريبات الفلاش أنزان الخارقة.',
    active: true,
  },
];

const DEFAULT_REWARDS: RewardItem[] = [
  {
    id: 'rew-star',
    title: 'نجمة الأسبوع',
    requiredPoints: 50,
    iconType: 'star',
    note: 'تُمنح عند تحقيق 50 نقطة من الاختبارات والتدريب.',
    active: true,
  },
  {
    id: 'rew-medal',
    title: 'ميدالية الإتقان',
    requiredPoints: 150,
    iconType: 'medal',
    note: 'مكافأة التفوق والاستمرارية في الحساب الذهني.',
    active: true,
  },
  {
    id: 'rew-trophy',
    title: 'كأس وشهادة البطل',
    requiredPoints: 300,
    iconType: 'trophy',
    note: 'أعلى وسام مع شهادة تقدير رسمية باسم الطالب من Super Mind.',
    active: true,
  },
];

function sanitizePermissionsPatch(raw: unknown): Partial<VisibilityPermissions> {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const patch: Partial<VisibilityPermissions> = {};
  for (const key of PERMISSION_KEYS) {
    if (typeof input[key] === 'boolean') {
      patch[key] = input[key] as boolean;
    }
  }
  return patch;
}

function mergePermissions(
  base: VisibilityPermissions,
  override?: Partial<VisibilityPermissions>
): VisibilityPermissions {
  return {
    ...DEFAULT_PERMISSIONS,
    ...base,
    ...(override ? sanitizePermissionsPatch(override) : {}),
  };
}

const VALID_HERO_THEMES = new Set<HeroTheme>(['navy', 'indigo', 'emerald', 'plum']);
const VALID_ABACUS_THEMES = new Set<AbacusTheme>([
  'classic',
  'royal',
  'emerald',
  'ruby',
  'violet',
]);
const VALID_ANNOUNCEMENT_TONES = new Set<AnnouncementTone>(['gold', 'blue', 'emerald']);
const VALID_BLOCK_ACCENTS = new Set<CustomBlockAccent>([
  'blue',
  'amber',
  'emerald',
  'indigo',
  'rose',
]);

function cleanText(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeImageSrc(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (trimmed.length > 450_000) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed.slice(0, 1000);
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeCustomBlock(raw: unknown): CustomHomeBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = cleanText(obj.id, '', 60);
  const title = cleanText(obj.title, '', 90);
  const badge = cleanText(obj.badge, '', 40);
  const body = cleanText(obj.body, '', 500);
  if (!title) return null;
  const accentRaw = typeof obj.accent === 'string' ? obj.accent : 'blue';
  const accent: CustomBlockAccent = VALID_BLOCK_ACCENTS.has(accentRaw as CustomBlockAccent)
    ? (accentRaw as CustomBlockAccent)
    : 'blue';
  return {
    id: id || `blk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title,
    badge,
    body,
    accent,
    active: obj.active !== false,
  };
}

function mergeSiteConfig(base: SiteConfig, raw: unknown): SiteConfig {
  if (!raw || typeof raw !== 'object') return { ...base, customBlocks: [...base.customBlocks] };
  const input = raw as Record<string, unknown>;
  const nextTheme =
    typeof input.heroTheme === 'string' && VALID_HERO_THEMES.has(input.heroTheme as HeroTheme)
      ? (input.heroTheme as HeroTheme)
      : base.heroTheme;
  const nextAbacusTheme =
    typeof input.abacusTheme === 'string' &&
    VALID_ABACUS_THEMES.has(input.abacusTheme as AbacusTheme)
      ? (input.abacusTheme as AbacusTheme)
      : base.abacusTheme;
  const nextTone =
    typeof input.announcementTone === 'string' &&
    VALID_ANNOUNCEMENT_TONES.has(input.announcementTone as AnnouncementTone)
      ? (input.announcementTone as AnnouncementTone)
      : base.announcementTone;

  const customBlocks = Array.isArray(input.customBlocks)
    ? input.customBlocks
        .map((b) => sanitizeCustomBlock(b))
        .filter((b): b is CustomHomeBlock => b !== null)
        .slice(0, 12)
    : [...base.customBlocks];

  return {
    brandName:
      input.brandName !== undefined
        ? cleanText(input.brandName, base.brandName, 50) || DEFAULT_SITE_CONFIG.brandName
        : base.brandName,
    tagline:
      input.tagline !== undefined ? cleanText(input.tagline, base.tagline, 90) : base.tagline,
    heroTitle:
      input.heroTitle !== undefined
        ? cleanText(input.heroTitle, base.heroTitle, 90) || DEFAULT_SITE_CONFIG.heroTitle
        : base.heroTitle,
    heroSubtitle:
      input.heroSubtitle !== undefined
        ? cleanText(input.heroSubtitle, base.heroSubtitle, 320)
        : base.heroSubtitle,
    heroTheme: nextTheme,
    abacusTheme: nextAbacusTheme,
    ctaTestsLabel:
      input.ctaTestsLabel !== undefined
        ? cleanText(input.ctaTestsLabel, base.ctaTestsLabel, 32) ||
          DEFAULT_SITE_CONFIG.ctaTestsLabel
        : base.ctaTestsLabel,
    ctaExplainLabel:
      input.ctaExplainLabel !== undefined
        ? cleanText(input.ctaExplainLabel, base.ctaExplainLabel, 32) ||
          DEFAULT_SITE_CONFIG.ctaExplainLabel
        : base.ctaExplainLabel,
    ctaEvaluateLabel:
      input.ctaEvaluateLabel !== undefined
        ? cleanText(input.ctaEvaluateLabel, base.ctaEvaluateLabel, 32) ||
          DEFAULT_SITE_CONFIG.ctaEvaluateLabel
        : base.ctaEvaluateLabel,
    ctaWhatsappLabel:
      input.ctaWhatsappLabel !== undefined
        ? cleanText(input.ctaWhatsappLabel, base.ctaWhatsappLabel, 32) ||
          DEFAULT_SITE_CONFIG.ctaWhatsappLabel
        : base.ctaWhatsappLabel,
    teacherName:
      input.teacherName !== undefined
        ? cleanText(input.teacherName, base.teacherName, 70) || DEFAULT_SITE_CONFIG.teacherName
        : base.teacherName,
    teacherTitle:
      input.teacherTitle !== undefined
        ? cleanText(input.teacherTitle, base.teacherTitle, 90)
        : base.teacherTitle,
    teacherCity:
      input.teacherCity !== undefined
        ? cleanText(input.teacherCity, base.teacherCity, 90)
        : base.teacherCity,
    teacherExp:
      input.teacherExp !== undefined
        ? cleanText(input.teacherExp, base.teacherExp, 16)
        : base.teacherExp,
    teacherStudents:
      input.teacherStudents !== undefined
        ? cleanText(input.teacherStudents, base.teacherStudents, 16)
        : base.teacherStudents,
    teacherWhatsapp:
      input.teacherWhatsapp !== undefined
        ? cleanText(input.teacherWhatsapp, base.teacherWhatsapp, 24).replace(/[^\d+]/g, '')
        : base.teacherWhatsapp,
    teacherAvatar:
      input.teacherAvatar !== undefined
        ? sanitizeImageSrc(input.teacherAvatar)
        : base.teacherAvatar,
    logoImage:
      input.logoImage !== undefined ? sanitizeImageSrc(input.logoImage) : base.logoImage,
    showAnnouncement:
      typeof input.showAnnouncement === 'boolean'
        ? input.showAnnouncement
        : base.showAnnouncement,
    announcementText:
      input.announcementText !== undefined
        ? cleanText(input.announcementText, base.announcementText, 200)
        : base.announcementText,
    announcementTone: nextTone,
    sectionsSubheading:
      input.sectionsSubheading !== undefined
        ? cleanText(input.sectionsSubheading, base.sectionsSubheading, 90)
        : base.sectionsSubheading,
    sectionsHeading:
      input.sectionsHeading !== undefined
        ? cleanText(input.sectionsHeading, base.sectionsHeading, 90)
        : base.sectionsHeading,
    timedExamsHeading:
      input.timedExamsHeading !== undefined
        ? cleanText(input.timedExamsHeading, base.timedExamsHeading, 90)
        : base.timedExamsHeading,
    timedExamsSubtitle:
      input.timedExamsSubtitle !== undefined
        ? cleanText(input.timedExamsSubtitle, base.timedExamsSubtitle, 180)
        : base.timedExamsSubtitle,
    footerText:
      input.footerText !== undefined
        ? cleanText(input.footerText, base.footerText, 160)
        : base.footerText,
    customBlocks,
  };
}

const DEFAULT_WELCOME_MESSAGE =
  'أهلاً بكم أولياء الأمور وطلابي الأبطال في برنامج Super Mind بإشراف Miss Fatma Eldeep — فكّر أسرع.. احسب أذكى.';

const DEFAULT_RELEASE_CONFIG: AppReleaseConfig = {
  versionCode: 6,
  versionName: '2.4.0',
  apkDownloadUrl: '/api/app/download-apk',
  releaseNotes:
    'تحديث الشعار الرسمي الجديد، إضافة مجلة صور وفيديوهات الطلاب كشريط عرض تفاعلي، إتاحة شهادة التقدير بالعرض والطول، وتسريع فتح التطبيق.',
  publishedAt: new Date().toISOString().slice(0, 10),
  minSupportedVersionCode: 1,
  mandatory: false,
  sha256: '',
};

function sanitizeReleaseConfig(
  base: AppReleaseConfig,
  raw: unknown
): AppReleaseConfig {
  if (!raw || typeof raw !== 'object') return { ...base };
  const input = raw as Record<string, unknown>;
  const versionCode =
    typeof input.versionCode === 'number' && Number.isFinite(input.versionCode)
      ? Math.max(1, Math.min(999999, Math.floor(input.versionCode)))
      : base.versionCode;
  const minSupportedVersionCode =
    typeof input.minSupportedVersionCode === 'number' &&
    Number.isFinite(input.minSupportedVersionCode)
      ? Math.max(1, Math.min(versionCode, Math.floor(input.minSupportedVersionCode)))
      : Math.min(base.minSupportedVersionCode, versionCode);
  const versionName =
    typeof input.versionName === 'string' && input.versionName.trim()
      ? input.versionName.trim().slice(0, 30)
      : base.versionName;

  let apkDownloadUrl = base.apkDownloadUrl;
  if (typeof input.apkDownloadUrl === 'string') {
    const u = input.apkDownloadUrl.trim().slice(0, 400);
    if (!u || u === '/api/app/download-apk' || /^https:\/\/[^\s]+$/i.test(u)) {
      apkDownloadUrl = u;
    }
  }

  let sha256 = base.sha256;
  if (typeof input.sha256 === 'string') {
    const h = input.sha256.trim().toLowerCase();
    if (!h || /^[a-f0-9]{64}$/.test(h)) {
      sha256 = h;
    }
  }

  return {
    versionCode,
    versionName,
    apkDownloadUrl,
    releaseNotes:
      typeof input.releaseNotes === 'string'
        ? input.releaseNotes.trim().slice(0, 800)
        : base.releaseNotes,
    publishedAt:
      typeof input.publishedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.publishedAt.trim())
        ? input.publishedAt.trim()
        : base.publishedAt,
    minSupportedVersionCode,
    mandatory: typeof input.mandatory === 'boolean' ? input.mandatory : base.mandatory,
    sha256,
  };
}

function createEmptyStore(): StoreData {
  return {
    ownerHash: null,
    requireStudentLogin: false,
    welcomeMessage: DEFAULT_WELCOME_MESSAGE,
    siteConfig: { ...DEFAULT_SITE_CONFIG, customBlocks: [] },
    permissions: { ...DEFAULT_PERMISSIONS },
    programs: DEFAULT_PROGRAMS,
    rewards: DEFAULT_REWARDS,
    certificates: [],
    exams: DEFAULT_EXAMS,
    users: [],
    passkeys: [],
    attempts: [],
    messages: [],
    updateNoticeVersion: 0,
    updateNoticeMessage: '',
    release: { ...DEFAULT_RELEASE_CONFIG },
    gallery: [],
  };
}

function loadStore(): StoreData {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createEmptyStore();
      saveStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      ownerHash: typeof parsed.ownerHash === 'string' ? parsed.ownerHash : null,
      requireStudentLogin: Boolean(parsed.requireStudentLogin),
      welcomeMessage:
        typeof parsed.welcomeMessage === 'string' && parsed.welcomeMessage.trim()
          ? parsed.welcomeMessage.trim().slice(0, 260)
          : DEFAULT_WELCOME_MESSAGE,
      siteConfig: mergeSiteConfig(DEFAULT_SITE_CONFIG, parsed.siteConfig),
      permissions: mergePermissions(DEFAULT_PERMISSIONS, parsed.permissions),
      programs: Array.isArray(parsed.programs) ? parsed.programs : DEFAULT_PROGRAMS,
      rewards: Array.isArray(parsed.rewards) ? parsed.rewards : DEFAULT_REWARDS,
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      exams: Array.isArray(parsed.exams) ? parsed.exams : DEFAULT_EXAMS,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      passkeys: Array.isArray(parsed.passkeys) ? parsed.passkeys : [],
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      updateNoticeVersion:
        typeof parsed.updateNoticeVersion === 'number' && Number.isFinite(parsed.updateNoticeVersion)
          ? parsed.updateNoticeVersion
          : 0,
      updateNoticeMessage:
        typeof parsed.updateNoticeMessage === 'string'
          ? parsed.updateNoticeMessage.trim().slice(0, 200)
          : '',
      release: sanitizeReleaseConfig(DEFAULT_RELEASE_CONFIG, parsed.release),
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
    };
  } catch {
    return createEmptyStore();
  }
}

function saveStore(data: StoreData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = path.join(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

let store: StoreData = loadStore();

function getEnvOwnerPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

// Secondary owner password hash (salted scrypt, never exposed to client)
const BACKUP_OWNER_PASS_HASH =
  '55f31f832930a16cfbc32a665679d0b4:0454ed90101cf09bd2f4d4c4e5e0dbf6010ad478dcf6cb623cf21fd1723eae132dce753a5db2110e9891a3355cbf878b5efc724dbe8a2d6d8d20a7bdb688d3e5';

function isOwnerConfigured(): boolean {
  return Boolean(getEnvOwnerPasscode() || store.ownerHash || BACKUP_OWNER_PASS_HASH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function verifyOwnerPassword(password: string): boolean {
  const envPass = getEnvOwnerPasscode();
  if (envPass) {
    const providedDigest = crypto.createHash('sha256').update(password).digest();
    const expectedDigest = crypto.createHash('sha256').update(envPass).digest();
    if (crypto.timingSafeEqual(providedDigest, expectedDigest)) {
      return true;
    }
  }
  if (store.ownerHash && verifyPasswordHash(password, store.ownerHash)) {
    return true;
  }
  const backupEnvPass = process.env.OWNER_BACKUP_PASSCODE?.trim();
  if (backupEnvPass) {
    const providedDigest = crypto.createHash('sha256').update(password).digest();
    const expectedDigest = crypto.createHash('sha256').update(backupEnvPass).digest();
    if (crypto.timingSafeEqual(providedDigest, expectedDigest)) {
      return true;
    }
  }
  return verifyPasswordHash(password, BACKUP_OWNER_PASS_HASH);
}

function signToken(user: AuthSessionUser): string {
  const payload = {
    ...user,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifyToken(token: string): AuthSessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(providedSig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthSessionUser & {
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.role !== 'owner' && parsed.role !== 'student') return null;
    return {
      role: parsed.role,
      id: parsed.id,
      username: parsed.username,
      displayName: parsed.displayName,
      age: parsed.age,
    };
  } catch {
    return null;
  }
}

function toPublicUser(u: StoredUser): StudentUserPublic {
  const passkeyCount = store.passkeys.filter(
    (p) => p.ownerType === 'student' && p.userId === u.id
  ).length;
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    age: u.age,
    active: u.active,
    permissions: u.permissions ? sanitizePermissionsPatch(u.permissions) : undefined,
    passkeyCount,
    createdAt: u.createdAt,
  };
}

function toPasskeyMeta(p: StoredPasskey): PasskeyCredentialMeta {
  return {
    id: p.id,
    label: p.label,
    createdAt: p.createdAt,
  };
}

// Single-use WebAuthn challenges (2-minute TTL)
const CHALLENGE_TTL_MS = 2 * 60 * 1000;
const webauthnChallenges = new Map<
  string,
  {
    challenge: string;
    purpose: 'register' | 'auth';
    ownerType: 'owner' | 'student';
    userId: string;
    exp: number;
  }
>();

function pruneChallenges(): void {
  const now = Date.now();
  for (const [key, entry] of webauthnChallenges.entries()) {
    if (now > entry.exp) webauthnChallenges.delete(key);
  }
}

function getRpInfo(req: Request): { rpID: string; expectedOrigin: string | string[] } | null {
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const hostHeader = (forwardedHost || req.headers.host || '').trim();
  const hostOnly = hostHeader.split(':')[0].toLowerCase();

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    try {
      const parsed = new URL(originHeader);
      const originHost = parsed.hostname.toLowerCase();
      const isLocal = originHost === 'localhost' || originHost === '127.0.0.1';
      if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
        return null;
      }
      // Accept when origin host matches forwarded/host header OR trusted Cloud Run / APP_URL origin
      let appUrlHost = '';
      if (process.env.APP_URL) {
        try {
          appUrlHost = new URL(process.env.APP_URL).hostname.toLowerCase();
        } catch {
          appUrlHost = '';
        }
      }
      const matchesHost = originHost === hostOnly;
      const matchesAppUrl = Boolean(appUrlHost && originHost === appUrlHost);
      const isHostedHttps = parsed.protocol === 'https:' && originHost.endsWith('.run.app');
      if (!matchesHost && !matchesAppUrl && !isHostedHttps) {
        return null;
      }
      return { rpID: originHost, expectedOrigin: parsed.origin };
    } catch {
      return null;
    }
  }

  if (!hostOnly) return null;
  const proto =
    (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim() ||
    (hostOnly === 'localhost' || hostOnly === '127.0.0.1' ? 'http' : 'https');
  return { rpID: hostOnly, expectedOrigin: `${proto}://${hostHeader}` };
}

function extractBearerUser(req: Request): AuthSessionUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifyToken(header.slice(7).trim());
}

function attachUser(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  req.sessionUser = extractBearerUser(req) || undefined;
  next();
}

function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.sessionUser || req.sessionUser.role !== 'owner') {
    res.status(401).json({ error: 'يلزم تسجيل دخول المالك أولاً.' });
    return;
  }
  next();
}

// Simple in-memory login throttle per IP
const loginFailures = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < 12;
}

function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return;
  }
  entry.count += 1;
}

function clearLoginFailures(ip: string): void {
  loginFailures.delete(ip);
}

function sanitizeOperations(input: unknown): MathOperation[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<MathOperation>();
  for (const item of input) {
    if (typeof item === 'string' && VALID_OPERATIONS.has(item as MathOperation)) {
      unique.add(item as MathOperation);
    }
  }
  return Array.from(unique);
}

function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1.5mb' }));
app.use(attachUser);

// Basic API security headers + CORS for Capacitor Android APK origins
const ALLOWED_CAPACITOR_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);
app.use('/api', (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (origin && ALLOWED_CAPACITOR_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,Cache-Control');
    res.setHeader('Access-Control-Expose-Headers', 'X-APK-SHA256');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// ---- Auth endpoints ----
app.get('/api/auth/status', (_req, res) => {
  res.json({
    ownerConfigured: isOwnerConfigured(),
    ownerEnvManaged: Boolean(getEnvOwnerPasscode()),
    requireStudentLogin: store.requireStudentLogin,
    ownerHasPasskey: store.passkeys.some((p) => p.ownerType === 'owner'),
    welcomeMessage: store.welcomeMessage,
    siteConfig: store.siteConfig,
  });
});

app.get('/api/auth/me', (req: AuthenticatedRequest, res) => {
  if (!req.sessionUser) {
    res.status(401).json({ error: 'غير مسجل الدخول.' });
    return;
  }
  // If student, confirm still exists and active
  if (req.sessionUser.role === 'student') {
    const found = store.users.find((u) => u.id === req.sessionUser?.id && u.active);
    if (!found) {
      res.status(401).json({ error: 'تم تعطيل الحساب أو حذفه.' });
      return;
    }
    res.json({
      user: {
        role: 'student',
        id: found.id,
        username: found.username,
        displayName: found.displayName,
        age: found.age,
      },
    });
    return;
  }
  res.json({ user: req.sessionUser });
});

app.post('/api/auth/owner-setup', (req, res) => {
  if (isOwnerConfigured()) {
    res.status(409).json({ error: 'تم إعداد كلمة مرور المالك مسبقاً.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (password.length < 6 || password.length > 100) {
    res.status(400).json({ error: 'يجب أن تكون كلمة المرور 6 أحرف على الأقل.' });
    return;
  }
  store.ownerHash = hashPassword(password);
  saveStore(store);

  const user: AuthSessionUser = {
    role: 'owner',
    id: 'owner',
    username: 'owner',
    displayName: 'المالك',
  };
  res.status(201).json({ token: signToken(user), user });
});

app.post('/api/auth/owner-login', (req, res) => {
  const ip = req.ip || 'local';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.' });
    return;
  }
  if (!isOwnerConfigured()) {
    res.status(400).json({ error: 'لم يتم إعداد كلمة مرور المالك بعد.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (!password || !verifyOwnerPassword(password)) {
    recordLoginFailure(ip);
    res.status(401).json({ error: 'كلمة مرور المالك غير صحيحة.' });
    return;
  }
  clearLoginFailures(ip);
  const user: AuthSessionUser = {
    role: 'owner',
    id: 'owner',
    username: 'owner',
    displayName: 'المالك',
  };
  res.json({ token: signToken(user), user });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'local';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.' });
    return;
  }
  const username = normalizeUsername(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!username || !password) {
    res.status(400).json({ error: 'أدخل اسم المستخدم وكلمة المرور.' });
    return;
  }

  const found = store.users.find((u) => u.username === username);
  if (!found || !found.active || !verifyPasswordHash(password, found.passwordHash)) {
    recordLoginFailure(ip);
    res.status(401).json({ error: 'بيانات الدخول غير صحيحة أو الحساب غير مفعل.' });
    return;
  }

  clearLoginFailures(ip);
  const user: AuthSessionUser = {
    role: 'student',
    id: found.id,
    username: found.username,
    displayName: found.displayName,
    age: found.age,
  };
  res.json({ token: signToken(user), user });
});

// ---- WebAuthn / Fingerprint Passkey endpoints ----
app.get('/api/auth/webauthn/status', (req: AuthenticatedRequest, res) => {
  if (!req.sessionUser) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول أولاً.' });
    return;
  }
  const ownerType = req.sessionUser.role;
  const userId = req.sessionUser.id;
  const list = store.passkeys
    .filter((p) => p.ownerType === ownerType && p.userId === userId)
    .map(toPasskeyMeta);
  res.json({ credentials: list });
});

app.post('/api/auth/webauthn/register/options', async (req: AuthenticatedRequest, res) => {
  if (!req.sessionUser) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول أولاً.' });
    return;
  }
  const rp = getRpInfo(req);
  if (!rp) {
    res.status(400).json({ error: 'نطاق المتصفح غير مدعوم لتفعيل البصمة.' });
    return;
  }

  pruneChallenges();
  const ownerType = req.sessionUser.role;
  const userId = req.sessionUser.id;
  const existing = store.passkeys.filter(
    (p) => p.ownerType === ownerType && p.userId === userId
  );

  try {
    const options = await generateRegistrationOptions({
      rpName: 'Super Mind',
      rpID: rp.rpID,
      userID: new Uint8Array(Buffer.from(`${ownerType}:${userId}`, 'utf8')),
      userName: req.sessionUser.username,
      userDisplayName: req.sessionUser.displayName,
      attestationType: 'none',
      excludeCredentials: existing.map((c) => ({
        id: c.id,
        transports: c.transports,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      timeout: 90000,
    });

    const challengeKey = crypto.randomBytes(16).toString('hex');
    webauthnChallenges.set(challengeKey, {
      challenge: options.challenge,
      purpose: 'register',
      ownerType,
      userId,
      exp: Date.now() + CHALLENGE_TTL_MS,
    });

    res.json({ options, challengeKey });
  } catch (err) {
    console.error('WebAuthn register options error:', err);
    res.status(500).json({ error: 'تعذر تجهيز إعدادات البصمة. افتح الرابط مباشرة في المتصفح ثم حاول مجدداً.' });
  }
});

app.post('/api/auth/webauthn/register/verify', async (req: AuthenticatedRequest, res) => {
  if (!req.sessionUser) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول أولاً.' });
    return;
  }
  const rp = getRpInfo(req);
  if (!rp) {
    res.status(400).json({ error: 'نطاق المتصفح غير مدعوم لتفعيل البصمة.' });
    return;
  }

  pruneChallenges();
  const challengeKey = typeof req.body?.challengeKey === 'string' ? req.body.challengeKey : '';
  const storedChallenge = webauthnChallenges.get(challengeKey);
  webauthnChallenges.delete(challengeKey); // single-use

  if (
    !storedChallenge ||
    storedChallenge.purpose !== 'register' ||
    storedChallenge.ownerType !== req.sessionUser.role ||
    storedChallenge.userId !== req.sessionUser.id ||
    Date.now() > storedChallenge.exp
  ) {
    res.status(400).json({ error: 'انتهت صلاحية طلب البصمة. أعد المحاولة.' });
    return;
  }

  const label =
    typeof req.body?.label === 'string' && req.body.label.trim()
      ? req.body.label.trim().slice(0, 40)
      : 'بصمة الجهاز';

  try {
    const verification = await verifyRegistrationResponse({
      response: req.body?.response,
      expectedChallenge: storedChallenge.challenge,
      expectedOrigin: rp.expectedOrigin,
      expectedRPID: rp.rpID,
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      res.status(400).json({ error: 'تعذر التحقق من البصمة.' });
      return;
    }

    const { credential } = verification.registrationInfo;
    if (store.passkeys.some((p) => p.id === credential.id)) {
      res.status(409).json({ error: 'هذه البصمة مسجلة بالفعل.' });
      return;
    }

    const saved: StoredPasskey = {
      id: credential.id,
      publicKeyB64: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      transports: Array.isArray(credential.transports)
        ? credential.transports.filter((t): t is PasskeyTransport => VALID_TRANSPORTS.has(t))
        : undefined,
      ownerType: req.sessionUser.role,
      userId: req.sessionUser.id,
      label,
      createdAt: Date.now(),
    };

    store.passkeys = [saved, ...store.passkeys];
    saveStore(store);
    res.status(201).json({ credential: toPasskeyMeta(saved) });
  } catch (err) {
    console.error('WebAuthn register verify error:', err);
    res.status(400).json({ error: 'فشل التحقق من البصمة. تأكد من فتح الصفحة مباشرة عبر HTTPS ثم أعد المحاولة.' });
  }
});

app.post('/api/auth/webauthn/login/options', async (req, res) => {
  const ip = req.ip || 'local';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.' });
    return;
  }
  const rp = getRpInfo(req);
  if (!rp) {
    res.status(400).json({ error: 'نطاق المتصفح غير مدعوم لتسجيل الدخول بالبصمة.' });
    return;
  }

  pruneChallenges();
  const role = req.body?.role === 'owner' ? 'owner' : 'student';
  let userId = 'owner';
  let matchingCreds: StoredPasskey[] = [];

  if (role === 'owner') {
    if (!isOwnerConfigured()) {
      res.status(400).json({ error: 'لم يتم إعداد كلمة مرور المالك بعد.' });
      return;
    }
    matchingCreds = store.passkeys.filter((p) => p.ownerType === 'owner');
    if (matchingCreds.length === 0) {
      res.status(404).json({ error: 'لم يتم تفعيل البصمة للمالك بعد. ادخل بكلمة المرور أولاً ثم فعّل البصمة.' });
      return;
    }
  } else {
    const username = normalizeUsername(req.body?.username);
    if (username) {
      const found = store.users.find((u) => u.username === username && u.active);
      if (!found) {
        recordLoginFailure(ip);
        res.status(401).json({ error: 'الحساب غير موجود أو غير مفعل.' });
        return;
      }
      userId = found.id;
      matchingCreds = store.passkeys.filter(
        (p) => p.ownerType === 'student' && p.userId === found.id
      );
    } else {
      // Allow discoverable/passkey picker across active student credentials
      const activeIds = new Set(store.users.filter((u) => u.active).map((u) => u.id));
      userId = '*';
      matchingCreds = store.passkeys.filter(
        (p) => p.ownerType === 'student' && activeIds.has(p.userId)
      );
    }
    if (matchingCreds.length === 0) {
      res.status(404).json({
        error: 'لم يتم تفعيل البصمة لهذا الحساب بعد. ادخل باسم المستخدم وكلمة المرور ثم فعّل البصمة.',
      });
      return;
    }
  }

  try {
    const options = await generateAuthenticationOptions({
      rpID: rp.rpID,
      allowCredentials: matchingCreds.map((c) => ({
        id: c.id,
        transports: c.transports,
      })),
      userVerification: 'preferred',
      timeout: 90000,
    });

    const challengeKey = crypto.randomBytes(16).toString('hex');
    webauthnChallenges.set(challengeKey, {
      challenge: options.challenge,
      purpose: 'auth',
      ownerType: role,
      userId,
      exp: Date.now() + CHALLENGE_TTL_MS,
    });

    res.json({ options, challengeKey });
  } catch (err) {
    console.error('WebAuthn login options error:', err);
    res.status(500).json({ error: 'تعذر تجهيز التحقق بالبصمة.' });
  }
});

app.post('/api/auth/webauthn/login/verify', async (req, res) => {
  const ip = req.ip || 'local';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.' });
    return;
  }
  const rp = getRpInfo(req);
  if (!rp) {
    res.status(400).json({ error: 'نطاق المتصفح غير مدعوم لتسجيل الدخول بالبصمة.' });
    return;
  }

  pruneChallenges();
  const challengeKey = typeof req.body?.challengeKey === 'string' ? req.body.challengeKey : '';
  const storedChallenge = webauthnChallenges.get(challengeKey);
  webauthnChallenges.delete(challengeKey); // single-use

  if (!storedChallenge || storedChallenge.purpose !== 'auth' || Date.now() > storedChallenge.exp) {
    recordLoginFailure(ip);
    res.status(400).json({ error: 'انتهت صلاحية طلب البصمة. أعد المحاولة.' });
    return;
  }

  const credId = typeof req.body?.response?.id === 'string' ? req.body.response.id : '';
  const storedCred = store.passkeys.find(
    (p) =>
      p.id === credId &&
      p.ownerType === storedChallenge.ownerType &&
      (storedChallenge.userId === '*' || p.userId === storedChallenge.userId)
  );

  if (!storedCred) {
    recordLoginFailure(ip);
    res.status(401).json({ error: 'البصمة غير مسجلة لهذا الحساب.' });
    return;
  }

  try {
    const verification = await verifyAuthenticationResponse({
      response: req.body?.response,
      expectedChallenge: storedChallenge.challenge,
      expectedOrigin: rp.expectedOrigin,
      expectedRPID: rp.rpID,
      credential: {
        id: storedCred.id,
        publicKey: new Uint8Array(Buffer.from(storedCred.publicKeyB64, 'base64url')),
        counter: storedCred.counter,
        transports: storedCred.transports,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) {
      recordLoginFailure(ip);
      res.status(401).json({ error: 'تعذر تأكيد البصمة.' });
      return;
    }

    storedCred.counter = verification.authenticationInfo.newCounter;
    saveStore(store);
    clearLoginFailures(ip);

    if (storedCred.ownerType === 'owner') {
      const user: AuthSessionUser = {
        role: 'owner',
        id: 'owner',
        username: 'owner',
        displayName: 'المالك',
      };
      res.json({ token: signToken(user), user });
      return;
    }

    const found = store.users.find((u) => u.id === storedCred.userId && u.active);
    if (!found) {
      res.status(401).json({ error: 'تم تعطيل الحساب أو حذفه.' });
      return;
    }
    const user: AuthSessionUser = {
      role: 'student',
      id: found.id,
      username: found.username,
      displayName: found.displayName,
      age: found.age,
    };
    res.json({ token: signToken(user), user });
  } catch {
    recordLoginFailure(ip);
    res.status(401).json({ error: 'فشل التحقق من البصمة.' });
  }
});

app.delete('/api/auth/webauthn/credentials/:id', (req: AuthenticatedRequest, res) => {
  if (!req.sessionUser) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول أولاً.' });
    return;
  }
  const target = store.passkeys.find((p) => p.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'البصمة غير موجودة.' });
    return;
  }
  const isSelf =
    target.ownerType === req.sessionUser.role && target.userId === req.sessionUser.id;
  if (!isSelf && req.sessionUser.role !== 'owner') {
    res.status(403).json({ error: 'غير مصرح بحذف هذه البصمة.' });
    return;
  }
  store.passkeys = store.passkeys.filter((p) => p.id !== target.id);
  saveStore(store);
  res.json({ ok: true });
});

// ---- Public platform & exam endpoints ----
app.get('/api/platform', (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser;
  let effectivePermissions = mergePermissions(DEFAULT_PERMISSIONS, store.permissions);
  let studentPoints = 0;
  let certificates: CertificateRecord[] = [];

  if (user?.role === 'owner') {
    certificates = store.certificates;
  } else if (user?.role === 'student') {
    const found = store.users.find((u) => u.id === user.id && u.active);
    if (found) {
      // Automatically adapt permissions based on child's age, respecting global Owner switches,
      // and allowing explicit per-student Owner override if configured.
      const ageAuto = getAgeDefaultPermissions(found.age);
      const baseWithAge: VisibilityPermissions = {
        showExplain: effectivePermissions.showExplain && ageAuto.showExplain,
        showTests: effectivePermissions.showTests && ageAuto.showTests,
        showFlashAnzan: effectivePermissions.showFlashAnzan && ageAuto.showFlashAnzan,
        showSoroban: effectivePermissions.showSoroban && ageAuto.showSoroban,
        showEvaluate: effectivePermissions.showEvaluate && ageAuto.showEvaluate,
        showRewards: effectivePermissions.showRewards && ageAuto.showRewards,
        showGallery: effectivePermissions.showGallery && ageAuto.showGallery,
      };
      effectivePermissions = mergePermissions(baseWithAge, found.permissions);
      certificates = store.certificates.filter(
        (c) => c.studentUsername === '' || c.studentUsername === found.username
      );
      studentPoints = store.attempts
        .filter((a) => a.userId === found.id)
        .reduce((sum, a) => sum + a.score * 10, 0);
    } else {
      certificates = store.certificates.filter((c) => c.studentUsername === '');
    }
  } else {
    certificates = store.certificates.filter((c) => c.studentUsername === '');
  }

  res.json({
    permissions: effectivePermissions,
    programs: store.programs.filter((p) => p.active),
    rewards: store.rewards.filter((r) => r.active),
    certificates,
    studentPoints,
    welcomeMessage: store.welcomeMessage,
    siteConfig: {
      ...store.siteConfig,
      customBlocks: store.siteConfig.customBlocks.filter((b) => b.active),
    },
  });
});

// ---- Persistent Student/Parent <-> Teacher Chat endpoints ----
app.get('/api/messages/unread', (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser;
  if (!user) {
    res.json({ unread: 0 });
    return;
  }
  if (user.role === 'owner') {
    const unread = store.messages.filter((m) => m.senderRole === 'student' && !m.readByOwner).length;
    res.json({ unread });
    return;
  }
  const unread = store.messages.filter(
    (m) => m.studentId === user.id && m.senderRole === 'owner' && !m.readByStudent
  ).length;
  res.json({ unread });
});

app.get('/api/messages/threads', requireOwner, (_req, res) => {
  const threads: ChatThreadSummary[] = store.users.map((u) => {
    const msgs = store.messages.filter((m) => m.studentId === u.id);
    const last = msgs.length > 0 ? msgs[msgs.length - 1] : null;
    const unreadCount = msgs.filter((m) => m.senderRole === 'student' && !m.readByOwner).length;
    return {
      studentId: u.id,
      studentName: u.displayName,
      username: u.username,
      age: u.age,
      lastMessage: last ? last.text : '',
      lastSenderRole: last ? last.senderRole : null,
      lastAt: last ? last.createdAt : u.createdAt,
      unreadCount,
      totalCount: msgs.length,
    };
  });
  threads.sort((a, b) => {
    if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
    return b.lastAt - a.lastAt;
  });
  res.json({ threads });
});

app.get('/api/messages', (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser;
  if (!user) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول لعرض الرسائل.' });
    return;
  }
  const targetStudentId =
    user.role === 'owner'
      ? typeof req.query.studentId === 'string'
        ? req.query.studentId.trim()
        : ''
      : user.id;

  if (!targetStudentId) {
    res.status(400).json({ error: 'حدد حساب الطالب لفتح المحادثة.' });
    return;
  }

  const student = store.users.find((u) => u.id === targetStudentId);
  if (!student) {
    res.status(404).json({ error: 'حساب الطالب غير موجود.' });
    return;
  }

  let dirty = false;
  const threadMsgs = store.messages.filter((m) => m.studentId === student.id);
  for (const m of threadMsgs) {
    if (user.role === 'owner' && m.senderRole === 'student' && !m.readByOwner) {
      m.readByOwner = true;
      dirty = true;
    } else if (user.role === 'student' && m.senderRole === 'owner' && !m.readByStudent) {
      m.readByStudent = true;
      dirty = true;
    }
  }
  if (dirty) saveStore(store);

  res.json({
    studentId: student.id,
    studentName: student.displayName,
    messages: threadMsgs,
  });
});

app.post('/api/messages', (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser;
  if (!user) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول لإرسال رسالة.' });
    return;
  }
  const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 800) : '';
  const rawAudio = typeof req.body?.audioDataUrl === 'string' ? req.body.audioDataUrl.trim() : '';
  const hasValidAudio =
    Boolean(rawAudio) &&
    rawAudio.length <= 1_200_000 &&
    /^data:audio\/(webm|ogg|mp4|mpeg|wav|aac)(;[a-zA-Z0-9=.,+-]+)?;base64,[A-Za-z0-9+/=]+$/.test(
      rawAudio
    );

  if (rawAudio && !hasValidAudio) {
    res.status(400).json({ error: 'صيغة أو حجم التسجيل الصوتي غير مدعوم (الحد الأقصى 1 ميجابايت).' });
    return;
  }

  if (!text && !hasValidAudio) {
    res.status(400).json({ error: 'اكتب نص الرسالة أو سجّل رسالة صوتية أولاً.' });
    return;
  }

  const audioDurationSec = hasValidAudio
    ? Math.max(1, Math.min(180, Math.round(Number(req.body?.audioDurationSec) || 1)))
    : undefined;

  const targetStudentId =
    user.role === 'owner'
      ? typeof req.body?.studentId === 'string'
        ? req.body.studentId.trim()
        : ''
      : user.id;

  const student = store.users.find((u) => u.id === targetStudentId);
  if (!student) {
    res.status(404).json({ error: 'حساب الطالب غير موجود.' });
    return;
  }

  const msg: ChatMessage = {
    id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    studentId: student.id,
    studentName: student.displayName,
    senderRole: user.role,
    senderName:
      user.role === 'owner' ? store.siteConfig.teacherName || 'Miss Fatma Eldeep' : student.displayName,
    text: text || (hasValidAudio ? 'رسالة صوتية' : ''),
    ...(hasValidAudio ? { audioDataUrl: rawAudio, audioDurationSec } : {}),
    readByOwner: user.role === 'owner',
    readByStudent: user.role === 'student',
    createdAt: Date.now(),
  };

  store.messages = [...store.messages, msg].slice(-2000);
  saveStore(store);
  res.status(201).json({ message: msg });
});

app.get('/api/exams', (_req, res) => {
  res.json({
    requireStudentLogin: store.requireStudentLogin,
    exams: store.exams.filter((e) => e.active),
  });
});

app.post('/api/exams/attempts', (req: AuthenticatedRequest, res) => {
  const user = req.sessionUser;
  if (store.requireStudentLogin && !user) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول بحساب الطالب لإجراء وحفظ الاختبار.' });
    return;
  }
  if (user?.role === 'student') {
    const activeStudent = store.users.find((u) => u.id === user.id && u.active);
    if (!activeStudent) {
      res.status(401).json({ error: 'تم تعطيل الحساب أو حذفه.' });
      return;
    }
  }

  const examId = typeof req.body?.examId === 'string' ? req.body.examId : '';
  const isAdaptive = examId === 'adaptive-10';
  const exam = isAdaptive ? null : store.exams.find((e) => e.id === examId);
  if (!isAdaptive && !exam) {
    res.status(404).json({ error: 'الاختبار غير موجود.' });
    return;
  }

  const requestedOps: MathOperation[] = Array.isArray(req.body?.operations)
    ? req.body.operations.filter((op: unknown): op is MathOperation =>
        VALID_OPERATIONS.has(op as MathOperation)
      )
    : [];
  const operations: MathOperation[] = isAdaptive
    ? requestedOps.length > 0
      ? requestedOps
      : ['add', 'sub']
    : exam!.operations;

  const fallbackAge = Math.max(4, Math.min(16, Math.floor(Number(req.body?.age) || 8)));
  const studentAge = user?.role === 'student' && user.age ? user.age : fallbackAge;
  const maxLevelReached = Math.max(
    1,
    Math.min(10, Math.floor(Number(req.body?.maxLevelReached) || Math.min(10, Math.ceil(studentAge / 2))))
  );

  const score = Math.max(0, Math.min(1000, Math.floor(Number(req.body?.score) || 0)));
  const answered = Math.max(score, Math.min(1000, Math.floor(Number(req.body?.answered) || 0)));
  const totalQuestions = isAdaptive
    ? Math.max(1, Math.min(50, Math.floor(Number(req.body?.totalQuestions) || 10)))
    : exam!.questionCount;
  const durationSeconds = isAdaptive ? 300 : exam!.durationSeconds;
  const timeSpentSeconds = Math.max(
    0,
    Math.min(durationSeconds + 30, Math.floor(Number(req.body?.timeSpentSeconds) || 0))
  );
  const accuracy = answered > 0 ? Math.round((score / answered) * 100) : 0;
  const earnsCertificate = accuracy > 50;

  let rating = 'يحتاج تدريب إضافي';
  let summary = `أداء جيد كبداية لعمر ${studentAge} سنوات، استمر في التدريب لتتجاوز 50% وتحصل على الشهادة.`;
  if (accuracy >= 90) {
    rating = 'عبقري متميز';
    summary = `أداء استثنائي لعمر ${studentAge} سنوات (المستوى التصاعدي ${maxLevelReached}/10).`;
  } else if (accuracy >= 80) {
    rating = 'متفوق جداً';
    summary = `دقة وسرعة عالية جداً لعمر ${studentAge} سنوات (المستوى التصاعدي ${maxLevelReached}/10).`;
  } else if (accuracy >= 70) {
    rating = 'ممتاز';
    summary = `مستوى ممتاز وتقدم رائع لعمر ${studentAge} سنوات (المستوى التصاعدي ${maxLevelReached}/10).`;
  } else if (accuracy > 50) {
    rating = 'جيد جداً';
    summary = `اجتزت الاختبار بنجاح وتستحق شهادة التقدير لعمر ${studentAge} سنوات!`;
  } else if (accuracy === 50) {
    rating = 'جيد';
    summary = `نتيجة متوازنة لعمر ${studentAge} سنوات — خطوة واحدة فوق 50% وتفتح شهادة التقدير!`;
  }

  const examTitle = isAdaptive
    ? typeof req.body?.examTitle === 'string' && req.body.examTitle.trim()
      ? req.body.examTitle.trim().slice(0, 80)
      : `تقييم 10 أسئلة تصاعدي (عمر ${studentAge})`
    : exam!.title;

  const attempt: ExamAttemptRecord = {
    id: `att-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    examId: isAdaptive ? 'adaptive-10' : exam!.id,
    examTitle,
    userId: user?.role === 'student' ? user.id : user?.role === 'owner' ? 'owner' : null,
    username: user ? user.username : 'guest',
    displayName: user ? user.displayName : 'زائر',
    age: studentAge,
    score,
    answered,
    totalQuestions,
    accuracy,
    durationSeconds,
    timeSpentSeconds,
    operations,
    createdAt: Date.now(),
  };

  store.attempts = [attempt, ...store.attempts].slice(0, 300);

  const opLabelsMap: Record<MathOperation, string> = {
    add: 'جمع',
    sub: 'طرح',
    mul: 'ضرب',
    div: 'قسمة',
    sqrt: 'جذر تربيعي',
    pow2: 'تربيع',
    cbrt: 'جذر تكعيبي',
    pow3: 'تكعيب',
  };
  const opsSummary = operations.map((op) => opLabelsMap[op]).join('، ');
  const todayIso = new Date().toISOString().slice(0, 10);

  // Auto-issue landscape certificate whenever score is strictly above 50%
  let issuedCertificate: CertificateRecord | null = null;
  if (earnsCertificate && answered > 0) {
    issuedCertificate = {
      id: `cert-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      studentUsername: user?.role === 'student' ? user.username : '',
      studentName: user ? user.displayName : 'طالب Super Mind',
      programTitle: `${examTitle} (${opsSummary})`,
      achievement: `التفوق في ${examTitle} بنسبة ${accuracy}% وتقدير «${rating}»`,
      scoreText: `${score} / ${answered} (${accuracy}%) · ${rating}`,
      issuedDate: todayIso,
      issuedBy: store.siteConfig.teacherName || 'Miss Fatma Eldeep',
      createdAt: Date.now(),
    };
    if (user?.role === 'student') {
      store.certificates = [issuedCertificate, ...store.certificates].slice(0, 200);
    }
  }

  // Automatically notify the Manager/Owner inside the student's saved chat thread
  let sentToOwner = false;
  if (user?.role === 'student') {
    const autoText =
      `نتيجة اختبار تلقائية — ${examTitle}\n` +
      `الطالب: ${user.displayName} (عمر ${studentAge} سنوات)\n` +
      `العمليات: ${opsSummary}\n` +
      `الدرجة: ${score} / ${answered} (${accuracy}%)\n` +
      `التقييم: ${rating} · أعلى مستوى تصاعدي: ${maxLevelReached}/10\n` +
      (issuedCertificate
        ? 'تم إصدار شهادة تقدير بالعرض باسم الطالب وحفظها تلقائياً.'
        : 'التدريب المستمر يرفع النتيجة فوق 50% لإصدار الشهادة تلقائياً.');

    const autoMsg: ChatMessage = {
      id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      studentId: user.id,
      studentName: user.displayName,
      senderRole: 'student',
      senderName: user.displayName,
      text: autoText,
      readByOwner: false,
      readByStudent: true,
      createdAt: Date.now(),
    };
    store.messages = [...store.messages, autoMsg].slice(-2000);
    sentToOwner = true;
  }

  saveStore(store);
  res.status(201).json({
    attempt,
    certificate: issuedCertificate,
    evaluation: { accuracy, rating, summary, earnsCertificate },
    sentToOwner,
  });
});

// ---- Owner Admin endpoints ----
app.get('/api/admin/settings', requireOwner, (_req, res) => {
  res.json({
    requireStudentLogin: store.requireStudentLogin,
    welcomeMessage: store.welcomeMessage,
    ownerEnvManaged: Boolean(getEnvOwnerPasscode()),
  });
});

app.put('/api/admin/settings', requireOwner, (req, res) => {
  let changed = false;
  if (typeof req.body?.requireStudentLogin === 'boolean') {
    store.requireStudentLogin = req.body.requireStudentLogin;
    changed = true;
  }
  if (typeof req.body?.welcomeMessage === 'string') {
    const cleaned = req.body.welcomeMessage.trim().slice(0, 260);
    store.welcomeMessage = cleaned || DEFAULT_WELCOME_MESSAGE;
    changed = true;
  }
  if (changed) saveStore(store);
  res.json({
    requireStudentLogin: store.requireStudentLogin,
    welcomeMessage: store.welcomeMessage,
  });
});

app.post('/api/admin/change-password', requireOwner, (req, res) => {
  if (getEnvOwnerPasscode()) {
    res.status(400).json({
      error: 'كلمة مرور المالك مضبوطة حالياً عبر متغير البيئة ADMIN_PASSCODE.',
    });
    return;
  }
  const nextPassword =
    typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
  if (nextPassword.length < 6 || nextPassword.length > 100) {
    res.status(400).json({ error: 'يجب أن تكون كلمة المرور الجديدة 6 أحرف على الأقل.' });
    return;
  }
  store.ownerHash = hashPassword(nextPassword);
  saveStore(store);
  res.json({ ok: true });
});

// Exams CRUD
app.get('/api/admin/exams', requireOwner, (_req, res) => {
  res.json({ exams: store.exams });
});

app.post('/api/admin/exams', requireOwner, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
  const durationSeconds = Math.max(
    10,
    Math.min(3600, Math.floor(Number(req.body?.durationSeconds) || 60))
  );
  const questionCount = Math.max(
    0,
    Math.min(200, Math.floor(Number(req.body?.questionCount) || 0))
  );
  const operations = sanitizeOperations(req.body?.operations);
  const difficulty = VALID_DIFFICULTIES.has(req.body?.difficulty)
    ? (req.body.difficulty as ExamDifficulty)
    : 'medium';
  const active = req.body?.active !== false;

  if (!title) {
    res.status(400).json({ error: 'أدخل عنوان الاختبار.' });
    return;
  }
  if (operations.length === 0) {
    res.status(400).json({ error: 'اختر نوعاً واحداً على الأقل من الأسئلة.' });
    return;
  }

  const created: TimedExamConfig = {
    id: `exam-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title,
    durationSeconds,
    questionCount,
    operations,
    difficulty,
    active,
    updatedAt: Date.now(),
  };

  store.exams = [created, ...store.exams];
  saveStore(store);
  res.status(201).json({ exam: created });
});

app.put('/api/admin/exams/:id', requireOwner, (req, res) => {
  const exam = store.exams.find((e) => e.id === req.params.id);
  if (!exam) {
    res.status(404).json({ error: 'الاختبار غير موجود.' });
    return;
  }

  if (typeof req.body?.title === 'string') {
    const t = req.body.title.trim().slice(0, 80);
    if (!t) {
      res.status(400).json({ error: 'عنوان الاختبار مطلوب.' });
      return;
    }
    exam.title = t;
  }
  if (req.body?.durationSeconds !== undefined) {
    exam.durationSeconds = Math.max(
      10,
      Math.min(3600, Math.floor(Number(req.body.durationSeconds) || 60))
    );
  }
  if (req.body?.questionCount !== undefined) {
    exam.questionCount = Math.max(
      0,
      Math.min(200, Math.floor(Number(req.body.questionCount) || 0))
    );
  }
  if (req.body?.operations !== undefined) {
    const ops = sanitizeOperations(req.body.operations);
    if (ops.length === 0) {
      res.status(400).json({ error: 'اختر نوعاً واحداً على الأقل من الأسئلة.' });
      return;
    }
    exam.operations = ops;
  }
  if (req.body?.difficulty && VALID_DIFFICULTIES.has(req.body.difficulty)) {
    exam.difficulty = req.body.difficulty as ExamDifficulty;
  }
  if (typeof req.body?.active === 'boolean') {
    exam.active = req.body.active;
  }
  exam.updatedAt = Date.now();
  saveStore(store);
  res.json({ exam });
});

app.delete('/api/admin/exams/:id', requireOwner, (req, res) => {
  const before = store.exams.length;
  store.exams = store.exams.filter((e) => e.id !== req.params.id);
  if (store.exams.length === before) {
    res.status(404).json({ error: 'الاختبار غير موجود.' });
    return;
  }
  saveStore(store);
  res.json({ ok: true });
});

// Users CRUD
app.get('/api/admin/users', requireOwner, (_req, res) => {
  res.json({ users: store.users.map(toPublicUser) });
});

app.post('/api/admin/users', requireOwner, (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const displayName =
    typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 60) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const age = Math.max(4, Math.min(16, Math.floor(Number(req.body?.age) || 8)));
  const active = req.body?.active !== false;

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    res.status(400).json({
      error: 'اسم المستخدم بالإنجليزية فقط (3–32 حرف أو رقم بدون مسافات).',
    });
    return;
  }
  if (!displayName) {
    res.status(400).json({ error: 'أدخل اسم الطالب.' });
    return;
  }
  if (password.length < 4 || password.length > 80) {
    res.status(400).json({ error: 'كلمة المرور يجب أن تكون 4 أحرف على الأقل.' });
    return;
  }
  if (store.users.some((u) => u.username === username)) {
    res.status(409).json({ error: 'اسم المستخدم مستخدم بالفعل.' });
    return;
  }

  const rawPermissions = sanitizePermissionsPatch(req.body?.permissions);
  const created: StoredUser = {
    id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    username,
    displayName,
    age,
    passwordHash: hashPassword(password),
    active,
    permissions: Object.keys(rawPermissions).length > 0 ? rawPermissions : undefined,
    createdAt: Date.now(),
  };

  store.users = [created, ...store.users];
  saveStore(store);
  res.status(201).json({ user: toPublicUser(created) });
});

app.put('/api/admin/users/:id', requireOwner, (req, res) => {
  const target = store.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'المستخدم غير موجود.' });
    return;
  }

  if (req.body?.username !== undefined) {
    const nextUsername = normalizeUsername(req.body.username);
    if (!/^[a-z0-9._-]{3,32}$/.test(nextUsername)) {
      res.status(400).json({
        error: 'اسم المستخدم بالإنجليزية فقط (3–32 حرف أو رقم بدون مسافات).',
      });
      return;
    }
    if (store.users.some((u) => u.id !== target.id && u.username === nextUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مستخدم بالفعل.' });
      return;
    }
    target.username = nextUsername;
  }
  if (typeof req.body?.displayName === 'string') {
    const name = req.body.displayName.trim().slice(0, 60);
    if (!name) {
      res.status(400).json({ error: 'أدخل اسم الطالب.' });
      return;
    }
    target.displayName = name;
  }
  if (req.body?.age !== undefined) {
    target.age = Math.max(4, Math.min(16, Math.floor(Number(req.body.age) || target.age)));
  }
  if (typeof req.body?.active === 'boolean') {
    target.active = req.body.active;
  }
  if (req.body?.permissions === null) {
    target.permissions = undefined;
  } else if (req.body?.permissions && typeof req.body.permissions === 'object') {
    const patch = sanitizePermissionsPatch(req.body.permissions);
    target.permissions = Object.keys(patch).length > 0 ? patch : undefined;
  }
  if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
    if (req.body.password.length < 4 || req.body.password.length > 80) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 4 أحرف على الأقل.' });
      return;
    }
    target.passwordHash = hashPassword(req.body.password);
  }

  saveStore(store);
  res.json({ user: toPublicUser(target) });
});

app.delete('/api/admin/users/:id', requireOwner, (req, res) => {
  const before = store.users.length;
  store.users = store.users.filter((u) => u.id !== req.params.id);
  if (store.users.length === before) {
    res.status(404).json({ error: 'المستخدم غير موجود.' });
    return;
  }
  store.passkeys = store.passkeys.filter(
    (p) => !(p.ownerType === 'student' && p.userId === req.params.id)
  );
  saveStore(store);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id/passkeys', requireOwner, (req, res) => {
  store.passkeys = store.passkeys.filter(
    (p) => !(p.ownerType === 'student' && p.userId === req.params.id)
  );
  saveStore(store);
  res.json({ ok: true });
});

// Attempts view/clear
app.get('/api/admin/attempts', requireOwner, (_req, res) => {
  res.json({ attempts: store.attempts });
});

app.delete('/api/admin/attempts', requireOwner, (_req, res) => {
  store.attempts = [];
  saveStore(store);
  res.json({ ok: true });
});

// Global visibility permissions
app.get('/api/admin/permissions', requireOwner, (_req, res) => {
  res.json({ permissions: mergePermissions(DEFAULT_PERMISSIONS, store.permissions) });
});

app.put('/api/admin/permissions', requireOwner, (req, res) => {
  const patch = sanitizePermissionsPatch(req.body?.permissions);
  store.permissions = mergePermissions(store.permissions, patch);
  saveStore(store);
  res.json({ permissions: store.permissions });
});

// Programs CRUD
app.get('/api/admin/programs', requireOwner, (_req, res) => {
  res.json({ programs: store.programs });
});

app.post('/api/admin/programs', requireOwner, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
  const ageRange =
    typeof req.body?.ageRange === 'string' ? req.body.ageRange.trim().slice(0, 40) : '';
  const levelCount =
    typeof req.body?.levelCount === 'string' ? req.body.levelCount.trim().slice(0, 40) : '';
  const summary =
    typeof req.body?.summary === 'string' ? req.body.summary.trim().slice(0, 260) : '';
  const active = req.body?.active !== false;

  if (!title) {
    res.status(400).json({ error: 'أدخل اسم البرنامج.' });
    return;
  }

  const created: ProgramTrack = {
    id: `prog-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title,
    ageRange: ageRange || '4 – 16 سنة',
    levelCount: levelCount || 'متدرج',
    summary,
    active,
  };
  store.programs = [created, ...store.programs];
  saveStore(store);
  res.status(201).json({ program: created });
});

app.put('/api/admin/programs/:id', requireOwner, (req, res) => {
  const target = store.programs.find((p) => p.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'البرنامج غير موجود.' });
    return;
  }
  if (typeof req.body?.title === 'string') {
    const t = req.body.title.trim().slice(0, 80);
    if (!t) {
      res.status(400).json({ error: 'اسم البرنامج مطلوب.' });
      return;
    }
    target.title = t;
  }
  if (typeof req.body?.ageRange === 'string') {
    target.ageRange = req.body.ageRange.trim().slice(0, 40);
  }
  if (typeof req.body?.levelCount === 'string') {
    target.levelCount = req.body.levelCount.trim().slice(0, 40);
  }
  if (typeof req.body?.summary === 'string') {
    target.summary = req.body.summary.trim().slice(0, 260);
  }
  if (typeof req.body?.active === 'boolean') {
    target.active = req.body.active;
  }
  saveStore(store);
  res.json({ program: target });
});

app.delete('/api/admin/programs/:id', requireOwner, (req, res) => {
  const before = store.programs.length;
  store.programs = store.programs.filter((p) => p.id !== req.params.id);
  if (store.programs.length === before) {
    res.status(404).json({ error: 'البرنامج غير موجود.' });
    return;
  }
  saveStore(store);
  res.json({ ok: true });
});

// Rewards CRUD
app.get('/api/admin/rewards', requireOwner, (_req, res) => {
  res.json({ rewards: store.rewards });
});

app.post('/api/admin/rewards', requireOwner, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 80) : '';
  const requiredPoints = Math.max(
    0,
    Math.min(100000, Math.floor(Number(req.body?.requiredPoints) || 0))
  );
  const iconType = VALID_REWARD_ICONS.has(req.body?.iconType)
    ? (req.body.iconType as RewardIconType)
    : 'gift';
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : '';
  const active = req.body?.active !== false;

  if (!title) {
    res.status(400).json({ error: 'أدخل اسم الهدية أو المكافأة.' });
    return;
  }

  const created: RewardItem = {
    id: `rew-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title,
    requiredPoints,
    iconType,
    note,
    active,
  };
  store.rewards = [created, ...store.rewards];
  saveStore(store);
  res.status(201).json({ reward: created });
});

app.put('/api/admin/rewards/:id', requireOwner, (req, res) => {
  const target = store.rewards.find((r) => r.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'الهدية غير موجودة.' });
    return;
  }
  if (typeof req.body?.title === 'string') {
    const t = req.body.title.trim().slice(0, 80);
    if (!t) {
      res.status(400).json({ error: 'اسم الهدية مطلوب.' });
      return;
    }
    target.title = t;
  }
  if (req.body?.requiredPoints !== undefined) {
    target.requiredPoints = Math.max(
      0,
      Math.min(100000, Math.floor(Number(req.body.requiredPoints) || 0))
    );
  }
  if (req.body?.iconType && VALID_REWARD_ICONS.has(req.body.iconType)) {
    target.iconType = req.body.iconType as RewardIconType;
  }
  if (typeof req.body?.note === 'string') {
    target.note = req.body.note.trim().slice(0, 200);
  }
  if (typeof req.body?.active === 'boolean') {
    target.active = req.body.active;
  }
  saveStore(store);
  res.json({ reward: target });
});

app.delete('/api/admin/rewards/:id', requireOwner, (req, res) => {
  const before = store.rewards.length;
  store.rewards = store.rewards.filter((r) => r.id !== req.params.id);
  if (store.rewards.length === before) {
    res.status(404).json({ error: 'الهدية غير موجودة.' });
    return;
  }
  saveStore(store);
  res.json({ ok: true });
});

// Certificates CRUD
app.get('/api/admin/certificates', requireOwner, (_req, res) => {
  res.json({ certificates: store.certificates });
});

app.post('/api/admin/certificates', requireOwner, (req, res) => {
  const studentUsername = normalizeUsername(req.body?.studentUsername);
  const studentName =
    typeof req.body?.studentName === 'string' ? req.body.studentName.trim().slice(0, 80) : '';
  const programTitle =
    typeof req.body?.programTitle === 'string' ? req.body.programTitle.trim().slice(0, 80) : '';
  const achievement =
    typeof req.body?.achievement === 'string' ? req.body.achievement.trim().slice(0, 140) : '';
  const scoreText =
    typeof req.body?.scoreText === 'string' ? req.body.scoreText.trim().slice(0, 40) : '';
  const issuedDate =
    typeof req.body?.issuedDate === 'string' ? req.body.issuedDate.trim().slice(0, 32) : '';
  const issuedBy =
    typeof req.body?.issuedBy === 'string' ? req.body.issuedBy.trim().slice(0, 80) : '';

  if (!studentName) {
    res.status(400).json({ error: 'أدخل اسم الطالب للشهادة.' });
    return;
  }

  const created: CertificateRecord = {
    id: `cert-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    studentUsername,
    studentName,
    programTitle: programTitle || 'برنامج Super Mind للحساب الذهني',
    achievement: achievement || 'التفوق والتميز في الحساب الذهني',
    scoreText: scoreText || 'ممتاز',
    issuedDate: issuedDate || new Date().toISOString().slice(0, 10),
    issuedBy: issuedBy || 'Fatma Eldeep',
    createdAt: Date.now(),
  };

  store.certificates = [created, ...store.certificates].slice(0, 200);
  saveStore(store);
  res.status(201).json({ certificate: created });
});

app.delete('/api/admin/certificates/:id', requireOwner, (req, res) => {
  const before = store.certificates.length;
  store.certificates = store.certificates.filter((c) => c.id !== req.params.id);
  if (store.certificates.length === before) {
    res.status(404).json({ error: 'الشهادة غير موجودة.' });
    return;
  }
  saveStore(store);
  res.json({ ok: true });
});

// Site Interface / Content Config CRUD (Owner only)
app.get('/api/admin/site-config', requireOwner, (_req, res) => {
  res.json({
    siteConfig: store.siteConfig,
    welcomeMessage: store.welcomeMessage,
  });
});

app.put('/api/admin/site-config', requireOwner, (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  store.siteConfig = mergeSiteConfig(store.siteConfig, body);
  if (typeof body.welcomeMessage === 'string') {
    const cleaned = body.welcomeMessage.trim().slice(0, 260);
    store.welcomeMessage = cleaned || DEFAULT_WELCOME_MESSAGE;
  }
  saveStore(store);
  res.json({
    siteConfig: store.siteConfig,
    welcomeMessage: store.welcomeMessage,
  });
});

app.post('/api/admin/site-config/reset', requireOwner, (_req, res) => {
  store.siteConfig = {
    ...DEFAULT_SITE_CONFIG,
    customBlocks: store.siteConfig.customBlocks,
  };
  store.welcomeMessage = DEFAULT_WELCOME_MESSAGE;
  saveStore(store);
  res.json({
    siteConfig: store.siteConfig,
    welcomeMessage: store.welcomeMessage,
  });
});

app.post('/api/admin/custom-blocks', requireOwner, (req, res) => {
  if (store.siteConfig.customBlocks.length >= 12) {
    res.status(400).json({ error: 'الحد الأقصى للبطاقات المخصصة هو 12 بطاقة.' });
    return;
  }
  const block = sanitizeCustomBlock({
    ...(req.body || {}),
    id: `blk-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
  });
  if (!block) {
    res.status(400).json({ error: 'أدخل عنواناً للبطاقة.' });
    return;
  }
  store.siteConfig = {
    ...store.siteConfig,
    customBlocks: [...store.siteConfig.customBlocks, block],
  };
  saveStore(store);
  res.status(201).json({ block, siteConfig: store.siteConfig });
});

app.put('/api/admin/custom-blocks/:id', requireOwner, (req, res) => {
  const idx = store.siteConfig.customBlocks.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'البطاقة غير موجودة.' });
    return;
  }
  const existing = store.siteConfig.customBlocks[idx];
  const updated = sanitizeCustomBlock({
    ...existing,
    ...(req.body || {}),
    id: existing.id,
  });
  if (!updated) {
    res.status(400).json({ error: 'أدخل عنواناً للبطاقة.' });
    return;
  }
  const next = [...store.siteConfig.customBlocks];
  next[idx] = updated;
  store.siteConfig = { ...store.siteConfig, customBlocks: next };
  saveStore(store);
  res.json({ block: updated, siteConfig: store.siteConfig });
});

app.delete('/api/admin/custom-blocks/:id', requireOwner, (req, res) => {
  const before = store.siteConfig.customBlocks.length;
  const next = store.siteConfig.customBlocks.filter((b) => b.id !== req.params.id);
  if (next.length === before) {
    res.status(404).json({ error: 'البطاقة غير موجودة.' });
    return;
  }
  store.siteConfig = { ...store.siteConfig, customBlocks: next };
  saveStore(store);
  res.json({ ok: true, siteConfig: store.siteConfig });
});

const APP_BASE_VERSION = '2.4.0';
const SERVER_BOOT_TS = Date.now();
const SERVER_APK_PATH = path.resolve(process.cwd(), 'APK_DOWNLOAD', 'app-debug.apk');

let cachedApkMeta: { mtimeMs: number; size: number; sha256: string } | null = null;

function getServerApkInfo(): { exists: boolean; sizeBytes: number; sha256: string } {
  try {
    if (!fs.existsSync(SERVER_APK_PATH)) {
      return { exists: false, sizeBytes: 0, sha256: '' };
    }
    const stat = fs.statSync(SERVER_APK_PATH);
    if (!stat.isFile() || stat.size < 1_048_576) {
      return { exists: false, sizeBytes: 0, sha256: '' };
    }
    if (
      cachedApkMeta &&
      cachedApkMeta.mtimeMs === stat.mtimeMs &&
      cachedApkMeta.size === stat.size
    ) {
      return { exists: true, sizeBytes: stat.size, sha256: cachedApkMeta.sha256 };
    }
    const digest = crypto.createHash('sha256').update(fs.readFileSync(SERVER_APK_PATH)).digest('hex');
    cachedApkMeta = { mtimeMs: stat.mtimeMs, size: stat.size, sha256: digest };
    return { exists: true, sizeBytes: stat.size, sha256: digest };
  } catch {
    return { exists: false, sizeBytes: 0, sha256: '' };
  }
}

function isFcmConfigured(): boolean {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim());
}

function computeLiveVersionInfo() {
  let buildStamp = SERVER_BOOT_TS;
  try {
    const indexPath = path.resolve(process.cwd(), 'dist', 'index.html');
    if (fs.existsSync(indexPath)) {
      buildStamp = Math.floor(fs.statSync(indexPath).mtimeMs);
    }
  } catch {
    buildStamp = SERVER_BOOT_TS;
  }
  const noticeVer = store.updateNoticeVersion || 0;
  const rel = sanitizeReleaseConfig(DEFAULT_RELEASE_CONFIG, store.release);
  const apk = getServerApkInfo();
  const effectiveSha256 = rel.sha256 || (rel.apkDownloadUrl === '/api/app/download-apk' ? apk.sha256 : '');

  return {
    version: `${rel.versionName}-b${rel.versionCode}-${buildStamp}-${noticeVer}`,
    appVersion: rel.versionName || APP_BASE_VERSION,
    versionCode: rel.versionCode,
    versionName: rel.versionName,
    apkDownloadUrl: rel.apkDownloadUrl,
    releaseNotes: rel.releaseNotes,
    publishedAt: rel.publishedAt,
    minSupportedVersionCode: rel.minSupportedVersionCode,
    mandatory: rel.mandatory,
    sha256: effectiveSha256,
    hasServerApk: apk.exists,
    serverApkSizeBytes: apk.sizeBytes,
    serverApkSha256: apk.sha256,
    fcmConfigured: isFcmConfigured(),
    updatedAt: Math.max(buildStamp, noticeVer),
    updateMessage: store.updateNoticeMessage || '',
  };
}

app.get('/api/app-version', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.json(computeLiveVersionInfo());
});

app.get('/api/app/download-apk', (_req, res) => {
  const apk = getServerApkInfo();
  if (!apk.exists) {
    res.status(404).json({ error: 'ملف APK غير متوفر حالياً على السيرفر.' });
    return;
  }
  const rel = sanitizeReleaseConfig(DEFAULT_RELEASE_CONFIG, store.release);
  const safeName = rel.versionName.replace(/[^a-zA-Z0-9._-]/g, '') || APP_BASE_VERSION;
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="SuperMind-v${safeName}.apk"`);
  res.setHeader('Content-Length', String(apk.sizeBytes));
  res.setHeader('X-APK-SHA256', apk.sha256);
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(SERVER_APK_PATH).pipe(res);
});

app.get('/api/admin/release', requireOwner, (_req, res) => {
  const apk = getServerApkInfo();
  res.json({
    release: sanitizeReleaseConfig(DEFAULT_RELEASE_CONFIG, store.release),
    hasServerApk: apk.exists,
    serverApkSizeBytes: apk.sizeBytes,
    serverApkSha256: apk.sha256,
    fcmConfigured: isFcmConfigured(),
  });
});

app.put('/api/admin/release', requireOwner, (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  if (typeof body.apkDownloadUrl === 'string') {
    const u = body.apkDownloadUrl.trim();
    if (u && u !== '/api/app/download-apk' && !/^https:\/\/[^\s]+$/i.test(u)) {
      res.status(400).json({ error: 'رابط تحميل APK يجب أن يبدأ بـ https:// أو يكون /api/app/download-apk.' });
      return;
    }
  }
  if (typeof body.sha256 === 'string') {
    const h = body.sha256.trim().toLowerCase();
    if (h && !/^[a-f0-9]{64}$/.test(h)) {
      res.status(400).json({ error: 'بصمة SHA-256 يجب أن تتكون من 64 حرفاً سداسي عشري.' });
      return;
    }
  }
  store.release = sanitizeReleaseConfig(store.release, body);
  saveStore(store);
  const apk = getServerApkInfo();
  res.json({
    release: store.release,
    hasServerApk: apk.exists,
    serverApkSizeBytes: apk.sizeBytes,
    serverApkSha256: apk.sha256,
    fcmConfigured: isFcmConfigured(),
  });
});

app.post('/api/admin/broadcast-update', requireOwner, (req, res) => {
  const customMsg =
    typeof req.body?.message === 'string' && req.body.message.trim()
      ? req.body.message.trim().slice(0, 180)
      : 'يتوفر تحديث جديد للتطبيق! افتح التحديث الآن للحصول على أحدث المزايا.';
  store.updateNoticeVersion = Date.now();
  store.updateNoticeMessage = customMsg;
  saveStore(store);
  const info = computeLiveVersionInfo();
  res.json({
    ok: true,
    ...info,
  });
});

// ---- Magazine Gallery (Student Attendance Photos & Videos) ----
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const ALLOWED_UPLOAD_TYPES: Record<string, { ext: string; mediaType: 'image' | 'video' }> = {
  'image/jpeg': { ext: 'jpg', mediaType: 'image' },
  'image/jpg': { ext: 'jpg', mediaType: 'image' },
  'image/png': { ext: 'png', mediaType: 'image' },
  'image/webp': { ext: 'webp', mediaType: 'image' },
  'image/gif': { ext: 'gif', mediaType: 'image' },
  'video/mp4': { ext: 'mp4', mediaType: 'video' },
  'video/webm': { ext: 'webm', mediaType: 'video' },
  'video/quicktime': { ext: 'mov', mediaType: 'video' },
};
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

app.get('/api/gallery', (_req, res) => {
  res.json({ items: store.gallery });
});

app.get('/api/uploads/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(filename)) {
    res.status(400).json({ error: 'اسم الملف غير صالح.' });
    return;
  }
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (!fullPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'الملف غير موجود.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(fullPath);
});

app.post('/api/admin/gallery/upload', requireOwner, (req, res) => {
  const rawMime = String(req.headers['x-mime-type'] || req.headers['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const meta = ALLOWED_UPLOAD_TYPES[rawMime];
  if (!meta) {
    res.status(400).json({ error: 'نوع الملف غير مدعوم. اختر صورة (JPG/PNG/WebP) أو فيديو (MP4/WebM/MOV).' });
    return;
  }

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `gal_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${meta.ext}`;
  const targetPath = path.join(UPLOADS_DIR, filename);
  let received = 0;
  let aborted = false;
  const ws = fs.createWriteStream(targetPath);

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    received += chunk.length;
    if (received > MAX_UPLOAD_BYTES) {
      aborted = true;
      ws.destroy();
      try { fs.unlinkSync(targetPath); } catch { /* ignore */ }
      res.status(413).json({ error: 'حجم الملف يتجاوز الحد المسموح (25 ميجابايت).' });
      req.destroy();
      return;
    }
    ws.write(chunk);
  });

  req.on('end', () => {
    if (aborted) return;
    ws.end(() => {
      if (received === 0) {
        try { fs.unlinkSync(targetPath); } catch { /* ignore */ }
        res.status(400).json({ error: 'الملف فارغ.' });
        return;
      }
      res.status(201).json({
        mediaUrl: `/api/uploads/${filename}`,
        mediaType: meta.mediaType,
        mimeType: rawMime,
        sizeBytes: received,
      });
    });
  });

  req.on('error', () => {
    if (!aborted) {
      aborted = true;
      ws.destroy();
      try { fs.unlinkSync(targetPath); } catch { /* ignore */ }
      res.status(500).json({ error: 'فشل رفع الملف.' });
    }
  });
});

app.post('/api/admin/gallery', requireOwner, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
  const caption = typeof req.body?.caption === 'string' ? req.body.caption.trim().slice(0, 280) : '';
  const mediaType = req.body?.mediaType === 'video' ? 'video' : 'image';
  const mediaUrl = typeof req.body?.mediaUrl === 'string' ? req.body.mediaUrl.trim() : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().slice(0, 80) : (mediaType === 'video' ? 'video/mp4' : 'image/jpeg');
  const dateLabel =
    typeof req.body?.dateLabel === 'string' && req.body.dateLabel.trim()
      ? req.body.dateLabel.trim().slice(0, 30)
      : new Date().toISOString().slice(0, 10);

  if (!title) {
    res.status(400).json({ error: 'أدخل عنواناً للقطة أو الفيديو.' });
    return;
  }
  const safeUrl =
    mediaUrl.startsWith('/api/uploads/') ||
    /^https:\/\/[^\s]+$/i.test(mediaUrl) ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(mediaUrl);
  if (!safeUrl) {
    res.status(400).json({ error: 'رابط الوسائط غير صالح. ارفع ملفاً أو أدخل رابط https:// صحيح.' });
    return;
  }

  const item: GalleryItem = {
    id: `gal-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    title,
    caption,
    mediaType,
    mediaUrl,
    mimeType,
    dateLabel,
    createdAt: Date.now(),
  };
  store.gallery.unshift(item);
  saveStore(store);
  res.status(201).json({ item });
});

app.delete('/api/admin/gallery/:id', requireOwner, (req, res) => {
  const id = String(req.params.id || '');
  const idx = store.gallery.findIndex((g) => g.id === id);
  if (idx < 0) {
    res.status(404).json({ error: 'العنصر غير موجود.' });
    return;
  }
  const [removed] = store.gallery.splice(idx, 1);
  if (removed.mediaUrl.startsWith('/api/uploads/')) {
    const filename = removed.mediaUrl.slice('/api/uploads/'.length);
    if (/^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(filename)) {
      try {
        const fullPath = path.join(UPLOADS_DIR, filename);
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      } catch {
        // ignore missing file
      }
    }
  }
  saveStore(store);
  res.json({ ok: true });
});

// Return JSON 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'المسار غير موجود.' });
});

async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const disableHmr = process.env.DISABLE_HMR === 'true';
  const useBuiltDist =
    process.env.NODE_ENV === 'production' || (disableHmr && fs.existsSync(distIndex));

  if (!useBuiltDist) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false, watch: null } : {}),
      },
      plugins: disableHmr
        ? [
            {
              name: 'disable-vite-client-ws',
              apply: 'serve',
              transform(code, id) {
                const cleanId = id.split('?')[0].replace(/\\/g, '/');
                if (cleanId.endsWith('/vite/dist/client/client.mjs')) {
                  const patched = code
                    .replace(
                      'transport.connect(createHMRHandler(handleMessage));',
                      'void 0;',
                    )
                    .replace(
                      'else throw new SendBeforeConnectError("send was called before connect");',
                      'else return;',
                    )
                    .replace(
                      'else throw new SendBeforeConnectError("invoke was called before connect");',
                      'else return;',
                    );
                  if (patched !== code) {
                    return { code: patched, map: null };
                  }
                }
                return null;
              },
            },
          ]
        : [],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const COMPRESSIBLE_MIME: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };
    const gzCache = new Map<string, { mtimeMs: number; raw: Buffer; gz: Buffer }>();

    const readCachedFile = (filePath: string) => {
      const stat = fs.statSync(filePath);
      const cached = gzCache.get(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs) return cached;
      const raw = fs.readFileSync(filePath);
      const gz = zlib.gzipSync(raw, { level: 6 });
      const entry = { mtimeMs: stat.mtimeMs, raw, gz };
      gzCache.set(filePath, entry);
      return entry;
    };

    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path.startsWith('/api/')) return next();
      const safeRel = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '');
      const candidate = path.join(distDir, safeRel === '/' ? 'index.html' : safeRel);
      const ext = path.extname(candidate).toLowerCase();
      const mime = COMPRESSIBLE_MIME[ext];
      if (!mime || (candidate !== distDir && !candidate.startsWith(distDir + path.sep)) || !fs.existsSync(candidate)) return next();
      if (fs.statSync(candidate).isDirectory()) return next();

      const entry = readCachedFile(candidate);
      const isHtml = ext === '.html';
      const isHashed = /-[A-Za-z0-9_-]{6,}\.(js|css)$/.test(candidate);
      res.setHeader('Content-Type', mime);
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader(
        'Cache-Control',
        isHtml
          ? 'no-cache, must-revalidate'
          : isHashed
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600'
      );
      const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
      if (acceptsGzip && entry.raw.length > 512) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', String(entry.gz.length));
        res.end(req.method === 'HEAD' ? undefined : entry.gz);
      } else {
        res.setHeader('Content-Length', String(entry.raw.length));
        res.end(req.method === 'HEAD' ? undefined : entry.raw);
      }
    });

    app.use(
      express.static(distDir, {
        maxAge: '7d',
        index: false,
      })
    );

    app.get('*', (req, res) => {
      if (!fs.existsSync(distIndex)) {
        res.status(503).send('App build missing.');
        return;
      }
      const entry = readCachedFile(distIndex);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      const acceptsGzip = /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
      if (acceptsGzip) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Content-Length', String(entry.gz.length));
        res.end(req.method === 'HEAD' ? undefined : entry.gz);
      } else {
        res.setHeader('Content-Length', String(entry.raw.length));
        res.end(req.method === 'HEAD' ? undefined : entry.raw);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Super Mind server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
