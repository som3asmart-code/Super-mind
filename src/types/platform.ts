export interface VisibilityPermissions {
  showExplain: boolean;
  showTests: boolean;
  showFlashAnzan: boolean;
  showSoroban: boolean;
  showEvaluate: boolean;
  showRewards: boolean;
  showGallery: boolean;
}

export const DEFAULT_PERMISSIONS: VisibilityPermissions = {
  showExplain: true,
  showTests: true,
  showFlashAnzan: true,
  showSoroban: true,
  showEvaluate: true,
  showRewards: true,
  showGallery: true,
};

export const PERMISSION_LABELS: {
  key: keyof VisibilityPermissions;
  label: string;
}[] = [
  { key: 'showExplain', label: 'قسم شرح برنامج Super Mind' },
  { key: 'showTests', label: 'قسم الاختبارات المحددة بوقت' },
  { key: 'showFlashAnzan', label: 'اختبار الفلاش أنزان' },
  { key: 'showSoroban', label: 'المعداد التفاعلي (السوروبان)' },
  { key: 'showEvaluate', label: 'قسم التقييم وتحديد المستوى' },
  { key: 'showRewards', label: 'البرامج والهدايا وشهادة التقدير' },
  { key: 'showGallery', label: 'مجلة الحضور (صور وفيديوهات الطلاب)' },
];

export interface ProgramTrack {
  id: string;
  title: string;
  ageRange: string;
  levelCount: string;
  summary: string;
  active: boolean;
}

export type RewardIconType = 'trophy' | 'medal' | 'gift' | 'star';

export interface RewardItem {
  id: string;
  title: string;
  requiredPoints: number;
  iconType: RewardIconType;
  note: string;
  active: boolean;
}

export interface CertificateRecord {
  id: string;
  studentUsername: string; // '' = public/general certificate
  studentName: string;
  programTitle: string;
  achievement: string;
  scoreText: string;
  issuedDate: string;
  issuedBy: string;
  createdAt: number;
}

export type HeroTheme = 'navy' | 'indigo' | 'emerald' | 'plum';
export type AbacusTheme = 'classic' | 'royal' | 'emerald' | 'ruby' | 'violet';
export type AnnouncementTone = 'gold' | 'blue' | 'emerald';
export type CustomBlockAccent = 'blue' | 'amber' | 'emerald' | 'indigo' | 'rose';

export interface CustomHomeBlock {
  id: string;
  title: string;
  badge: string;
  body: string;
  accent: CustomBlockAccent;
  active: boolean;
}

export interface SiteConfig {
  brandName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroTheme: HeroTheme;
  abacusTheme: AbacusTheme;
  ctaTestsLabel: string;
  ctaExplainLabel: string;
  ctaEvaluateLabel: string;
  ctaWhatsappLabel: string;
  teacherName: string;
  teacherTitle: string;
  teacherCity: string;
  teacherExp: string;
  teacherStudents: string;
  teacherWhatsapp: string;
  teacherAvatar: string;
  logoImage: string;
  showAnnouncement: boolean;
  announcementText: string;
  announcementTone: AnnouncementTone;
  sectionsSubheading: string;
  sectionsHeading: string;
  timedExamsHeading: string;
  timedExamsSubtitle: string;
  footerText: string;
  customBlocks: CustomHomeBlock[];
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'Super Mind',
  tagline: 'فكّر أسرع.. احسب أذكى.',
  heroTitle: 'فكّر أسرع.. احسب أذكى.',
  heroSubtitle:
    'أهلاً بكم أولياء الأمور وطلابي الأبطال في Super Mind! معاً نبني مهارات الحساب الذهني، التركيز، والثقة بالنفس بأسلوب ممتع ومنظم.',
  heroTheme: 'navy',
  abacusTheme: 'classic',
  ctaTestsLabel: 'ابدأ الاختبارات',
  ctaExplainLabel: 'الشرح والدليل',
  ctaEvaluateLabel: 'التقييم',
  ctaWhatsappLabel: 'واتساب',
  teacherName: 'Miss Fatma Eldeep',
  teacherTitle: 'Super Mind by Fatma Eldeep',
  teacherCity: 'فكّر أسرع.. احسب أذكى.',
  teacherExp: '+7',
  teacherStudents: '100',
  teacherWhatsapp: '201000000000',
  teacherAvatar: '',
  logoImage: '',
  showAnnouncement: false,
  announcementText: '',
  announcementTone: 'gold',
  sectionsSubheading: 'واجهة سهلة لولي الأمر والطالب',
  sectionsHeading: 'اختر القسم الذي تريد البدء به',
  timedExamsHeading: 'الاختبارات المحددة بوقت',
  timedExamsSubtitle: 'اختر الاختبار المناسب واضغط «ابدأ الاختبار» لبدء العداد.',
  footerText: '© 2026 Super Mind by Fatma Eldeep · فكّر أسرع.. احسب أذكى.',
  customBlocks: [],
};

export const HERO_THEME_META: Record<
  HeroTheme,
  {
    label: string;
    heroBg: string;
    loginBg: string;
    swatch: string;
    primaryBg: string;
    primaryHover: string;
    softBg: string;
    softText: string;
    border: string;
  }
> = {
  navy: {
    label: 'أزرق ملكي',
    heroBg: 'from-blue-950 via-blue-900 to-slate-900',
    loginBg: 'from-slate-950 via-blue-950 to-slate-900',
    swatch: 'bg-blue-900',
    primaryBg: 'bg-blue-900',
    primaryHover: 'hover:bg-blue-800',
    softBg: 'bg-blue-50',
    softText: 'text-blue-950',
    border: 'border-blue-200',
  },
  indigo: {
    label: 'نيلي عميق',
    heroBg: 'from-indigo-950 via-indigo-900 to-slate-900',
    loginBg: 'from-slate-950 via-indigo-950 to-slate-900',
    swatch: 'bg-indigo-900',
    primaryBg: 'bg-indigo-900',
    primaryHover: 'hover:bg-indigo-800',
    softBg: 'bg-indigo-50',
    softText: 'text-indigo-950',
    border: 'border-indigo-200',
  },
  emerald: {
    label: 'زمردي راقٍ',
    heroBg: 'from-emerald-950 via-teal-900 to-slate-900',
    loginBg: 'from-slate-950 via-emerald-950 to-slate-900',
    swatch: 'bg-emerald-900',
    primaryBg: 'bg-emerald-900',
    primaryHover: 'hover:bg-emerald-800',
    softBg: 'bg-emerald-50',
    softText: 'text-emerald-950',
    border: 'border-emerald-200',
  },
  plum: {
    label: 'عنابي ملكي',
    heroBg: 'from-slate-900 via-purple-950 to-slate-950',
    loginBg: 'from-slate-950 via-purple-950 to-slate-900',
    swatch: 'bg-purple-950',
    primaryBg: 'bg-purple-900',
    primaryHover: 'hover:bg-purple-800',
    softBg: 'bg-purple-50',
    softText: 'text-purple-950',
    border: 'border-purple-200',
  },
};

export const ABACUS_THEME_META: Record<
  AbacusTheme,
  { label: string; swatch: string }
> = {
  classic: { label: 'خشبي', swatch: 'bg-[#78350f]' },
  royal: { label: 'أزرق ملكي', swatch: 'bg-blue-800' },
  emerald: { label: 'زمردي', swatch: 'bg-emerald-700' },
  ruby: { label: 'ياقوتي', swatch: 'bg-rose-800' },
  violet: { label: 'بنفسجي', swatch: 'bg-violet-800' },
};

export interface ChatMessage {
  id: string;
  studentId: string;
  studentName: string;
  senderRole: 'owner' | 'student';
  senderName: string;
  text: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  readByOwner: boolean;
  readByStudent: boolean;
  createdAt: number;
}

export interface ChatThreadSummary {
  studentId: string;
  studentName: string;
  username: string;
  age: number;
  lastMessage: string;
  lastSenderRole: 'owner' | 'student' | null;
  lastAt: number;
  unreadCount: number;
  totalCount: number;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  mimeType: string;
  dateLabel: string;
  createdAt: number;
}

export interface PublicPlatformData {
  permissions: VisibilityPermissions;
  programs: ProgramTrack[];
  rewards: RewardItem[];
  certificates: CertificateRecord[];
  studentPoints: number;
  welcomeMessage: string;
  siteConfig: SiteConfig;
  gallery?: GalleryItem[];
}

export interface AppReleaseConfig {
  versionCode: number;
  versionName: string;
  apkDownloadUrl: string;
  releaseNotes: string;
  publishedAt: string;
  minSupportedVersionCode: number;
  mandatory: boolean;
  sha256: string;
}

export interface AppVersionResponse extends AppReleaseConfig {
  version: string;
  appVersion: string;
  updatedAt: number;
  updateMessage: string;
  hasServerApk: boolean;
  serverApkSizeBytes: number;
  serverApkSha256: string;
  fcmConfigured: boolean;
}

