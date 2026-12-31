export interface TeacherProfile {
  name: string;
  title: string;
  city: string;
  exp: string;
  students: string;
  whatsapp: string;
  bio: string;
  avatar: string;
}

export interface GalleryPhoto {
  id: string;
  src: string;
  title: string;
  caption: string;
  createdAt: number;
}

export interface RodState {
  upper: boolean;
  lower: number; // 0 to 4 active beads pushed up toward reckoning bar
}

export const DEFAULT_TEACHER_PROFILE: TeacherProfile = {
  name: 'Miss / Fatma Samir',
  title: 'مدربة معتمدة للحساب الذهني وبرنامج سوبر مايند (Super Mind)',
  city: 'حضوري وأونلاين لجميع المراحل',
  exp: '+7',
  students: '+350',
  whatsapp: '201000000000',
  bio: 'أهلاً بكم أولياء الأمور وطلابي الأبطال في برنامج سوبر مايند (Super Mind)! نقدم تدريباً عملياً متدرجاً على السوروبان والحساب الذهني لتنشيط فصي الدماغ، وتحويل العمليات الحسابية من حفظ تقليدي إلى تخيل بصري سريع وممتع.',
  avatar: '',
};

export const ROD_LABELS_AR = [
  'مليون',
  'مئات الآلاف',
  'عشرات الآلاف',
  'آلاف',
  'مئات',
  'عشرات',
  'آحاد',
] as const;

export const STORAGE_KEYS = {
  profile: 'supermind_teacher_profile_v2',
  quizBest: 'ucmas_quiz_best_v1',
  flashBest: 'ucmas_flash_streak_v1',
  gallery: 'ucmas_gallery_photos_v1',
  sound: 'ucmas_sound_enabled_v1',
} as const;
