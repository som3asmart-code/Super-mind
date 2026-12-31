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
  name: 'Fatma Eldeep',
  title: 'Super mind by Fatma Eldeep · منهج MINDORA',
  city: 'فكّر أسرع.. احسب أذكى',
  exp: '+7',
  students: '+350',
  whatsapp: '201000000000',
  bio: 'أهلاً بكم أولياء الأمور وطلابي الأبطال في Super mind by Fatma Eldeep! منهج MINDORA المتكامل للحساب الذهني والرياضيات الفيدية عبر 6 مراحل تدريبية متدرجة.',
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
  profile: 'mindora_teacher_profile_v3',
  quizBest: 'ucmas_quiz_best_v1',
  flashBest: 'ucmas_flash_streak_v1',
  gallery: 'ucmas_gallery_photos_v1',
  sound: 'ucmas_sound_enabled_v1',
} as const;
