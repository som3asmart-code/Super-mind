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
  { key: 'showExplain', label: 'قسم الشرح والمنهج (6 مراحل)' },
  { key: 'showTests', label: 'قسم الاختبارات المحددة بوقت' },
  { key: 'showFlashAnzan', label: 'اختبار الفلاش أنزان' },
  { key: 'showSoroban', label: 'المعداد التفاعلي (السوروبان)' },
  { key: 'showEvaluate', label: 'قسم التقييم وتحديد المستوى' },
  { key: 'showRewards', label: 'البرامج والهدايا وشهادة التقدير' },
  { key: 'showGallery', label: 'معرض الصور' },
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

export interface PublicPlatformData {
  permissions: VisibilityPermissions;
  programs: ProgramTrack[];
  rewards: RewardItem[];
  certificates: CertificateRecord[];
  studentPoints: number;
}
