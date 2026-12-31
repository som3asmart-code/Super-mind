export type FlashOps = 'add' | 'add_sub';

export interface AgePreset {
  age: number;
  stageLabel: string;
  description: string;
  flash: {
    digits: 1 | 2 | 3;
    maxSingleValue: number; // Allows gentle 1-4 / 1-5 cap for ages 4-5
    ops: FlashOps;
    count: number;
    speedMs: number;
  };
  quiz: {
    minA: number;
    maxA: number;
    minB: number;
    maxB: number;
    allowSub: boolean;
    threeTerms: boolean;
    allowMultiply: boolean;
    label: string;
  };
  sorobanMax: number;
}

export const AGE_OPTIONS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] as const;

export const AGE_PRESETS: Record<number, AgePreset> = {
  4: {
    age: 4,
    stageLabel: 'تمهيدي · براعم الصغار',
    description: 'جمع بسيط جداً من 1 إلى 4 بسرعة مريحة وممتعة.',
    flash: { digits: 1, maxSingleValue: 4, ops: 'add', count: 3, speedMs: 1800 },
    quiz: {
      minA: 1,
      maxA: 4,
      minB: 1,
      maxB: 4,
      allowSub: false,
      threeTerms: false,
      allowMultiply: false,
      label: 'جمع بسيط (1 – 4)',
    },
    sorobanMax: 9,
  },
  5: {
    age: 5,
    stageLabel: 'تمهيدي · أبطال الصغار',
    description: 'جمع وطرح بسيط من 1 إلى 5 بسرعة هادئة.',
    flash: { digits: 1, maxSingleValue: 5, ops: 'add_sub', count: 3, speedMs: 1650 },
    quiz: {
      minA: 1,
      maxA: 5,
      minB: 1,
      maxB: 5,
      allowSub: true,
      threeTerms: false,
      allowMultiply: false,
      label: 'جمع وطرح بسيط (1 – 5)',
    },
    sorobanMax: 9,
  },
  6: {
    age: 6,
    stageLabel: 'تأسيسي · المستوى الأول',
    description: 'تمثيل وجمع وطرح الآحاد من 1 إلى 9.',
    flash: { digits: 1, maxSingleValue: 9, ops: 'add_sub', count: 4, speedMs: 1450 },
    quiz: {
      minA: 1,
      maxA: 9,
      minB: 1,
      maxB: 9,
      allowSub: true,
      threeTerms: false,
      allowMultiply: false,
      label: 'آحاد (1 – 9)',
    },
    sorobanMax: 29,
  },
  7: {
    age: 7,
    stageLabel: 'تأسيسي · المستوى الأول+',
    description: 'تتابع 5 أرقام آحاد جمع وطرح لتثبيت التركيز.',
    flash: { digits: 1, maxSingleValue: 9, ops: 'add_sub', count: 5, speedMs: 1250 },
    quiz: {
      minA: 1,
      maxA: 9,
      minB: 1,
      maxB: 9,
      allowSub: true,
      threeTerms: true,
      allowMultiply: false,
      label: 'آحاد سريعة (1 – 9)',
    },
    sorobanMax: 49,
  },
  8: {
    age: 8,
    stageLabel: 'متوسط · الأصدقاء الصغار',
    description: 'تتابع 6 أرقام من 1 إلى 9 بسرعة متوسطة.',
    flash: { digits: 1, maxSingleValue: 9, ops: 'add_sub', count: 6, speedMs: 1000 },
    quiz: {
      minA: 2,
      maxA: 15,
      minB: 1,
      maxB: 9,
      allowSub: true,
      threeTerms: true,
      allowMultiply: false,
      label: 'جمع وطرح (1 – 15)',
    },
    sorobanMax: 99,
  },
  9: {
    age: 9,
    stageLabel: 'متوسط · الأصدقاء الكبار',
    description: 'تتابع 7 أرقام آحاد بسرعة أعلى، ومسائل حتى 25.',
    flash: { digits: 1, maxSingleValue: 9, ops: 'add_sub', count: 7, speedMs: 850 },
    quiz: {
      minA: 5,
      maxA: 25,
      minB: 2,
      maxB: 15,
      allowSub: true,
      threeTerms: true,
      allowMultiply: false,
      label: 'جمع وطرح (2 – 25)',
    },
    sorobanMax: 199,
  },
  10: {
    age: 10,
    stageLabel: 'متوسط متقدم · عشرات',
    description: 'بداية الفلاش بالعشرات (10–99) لتنشيط الذاكرة البصرية.',
    flash: { digits: 2, maxSingleValue: 99, ops: 'add_sub', count: 4, speedMs: 1200 },
    quiz: {
      minA: 10,
      maxA: 49,
      minB: 5,
      maxB: 30,
      allowSub: true,
      threeTerms: false,
      allowMultiply: false,
      label: 'عشرات بسيطة (10 – 49)',
    },
    sorobanMax: 499,
  },
  11: {
    age: 11,
    stageLabel: 'متقدم · العشرات السريعة',
    description: '5 أرقام عشرات جمع وطرح وتدريب على الضرب السريع.',
    flash: { digits: 2, maxSingleValue: 99, ops: 'add_sub', count: 5, speedMs: 1000 },
    quiz: {
      minA: 12,
      maxA: 65,
      minB: 8,
      maxB: 45,
      allowSub: true,
      threeTerms: false,
      allowMultiply: true,
      label: 'عشرات وضرب بسيط',
    },
    sorobanMax: 999,
  },
  12: {
    age: 12,
    stageLabel: 'متقدم · إتقان العشرات',
    description: '6 أرقام عشرات بسرعة 0.85 ثانية مع مسائل مركبة.',
    flash: { digits: 2, maxSingleValue: 99, ops: 'add_sub', count: 6, speedMs: 850 },
    quiz: {
      minA: 15,
      maxA: 89,
      minB: 10,
      maxB: 60,
      allowSub: true,
      threeTerms: false,
      allowMultiply: true,
      label: 'عشرات سريعة وضرب',
    },
    sorobanMax: 999,
  },
  13: {
    age: 13,
    stageLabel: 'متقدم · تأهيل المسابقات',
    description: '7 أرقام عشرات بسرعة عالية لرفع الجاهزية للتحديات.',
    flash: { digits: 2, maxSingleValue: 99, ops: 'add_sub', count: 7, speedMs: 700 },
    quiz: {
      minA: 20,
      maxA: 99,
      minB: 12,
      maxB: 75,
      allowSub: true,
      threeTerms: false,
      allowMultiply: true,
      label: 'عشرات متقدمة وضرب',
    },
    sorobanMax: 1999,
  },
  14: {
    age: 14,
    stageLabel: 'بطولات · السرعة الفائقة',
    description: '8 أرقام عشرات بسرعة 0.6 ثانية لاختبار دقة التخيل.',
    flash: { digits: 2, maxSingleValue: 99, ops: 'add_sub', count: 8, speedMs: 600 },
    quiz: {
      minA: 25,
      maxA: 120,
      minB: 15,
      maxB: 90,
      allowSub: true,
      threeTerms: false,
      allowMultiply: true,
      label: 'أعداد كبيرة وضرب سريع',
    },
    sorobanMax: 4999,
  },
  15: {
    age: 15,
    stageLabel: 'بطولات · مئات',
    description: 'فلاش بالمئات (100–999) لتحدي المحترفين والسرعة العالية.',
    flash: { digits: 3, maxSingleValue: 999, ops: 'add_sub', count: 5, speedMs: 850 },
    quiz: {
      minA: 40,
      maxA: 250,
      minB: 20,
      maxB: 150,
      allowSub: true,
      threeTerms: false,
      allowMultiply: true,
      label: 'مئات وضرب سريع',
    },
    sorobanMax: 9999,
  },
  16: {
    age: 16,
    stageLabel: 'احترافي · نخبة الأبطال',
    description: '7 أرقام مئات بسرعة خارقة 0.65 ثانية وتحديات شاملة.',
    flash: { digits: 3, maxSingleValue: 999, ops: 'add_sub', count: 7, speedMs: 650 },
    quiz: {
      minA: 60,
      maxA: 450,
      minB: 25,
      maxB: 250,
      allowSub: true,
      threeTerms: false,
      allowMultiply: true,
      label: 'تحدي المحترفين الشامل',
    },
    sorobanMax: 9999,
  },
};

export const STAGE_SHORTCUTS = [
  { label: '4–5 سنوات', age: 4 },
  { label: '6–7 سنوات', age: 6 },
  { label: '8–10 سنوات', age: 8 },
  { label: '11–13 سنة', age: 11 },
  { label: '14–16 سنة', age: 14 },
] as const;

export function getAgePreset(age: number): AgePreset {
  const clamped = Math.max(4, Math.min(16, Math.round(age)));
  return AGE_PRESETS[clamped];
}
