export type AppView = 'home' | 'explain' | 'tests' | 'evaluate' | 'rewards' | 'gallery' | 'messages' | 'owner';

export type EvaluationKind = 'flash' | 'quiz' | 'placement' | 'soroban';

export interface EvaluationRecord {
  id: string;
  kind: EvaluationKind;
  age: number;
  score: number;
  total: number;
  accuracy: number; // 0 to 100
  detail: string;
  createdAt: number;
}

export const EVALUATION_STORAGE_KEY = 'supermind_eval_records_v1';

export function getEvaluationVerdict(accuracy: number): {
  label: string;
  tone: 'excellent' | 'good' | 'practice';
  advice: string;
} {
  if (accuracy >= 85) {
    return {
      label: 'ممتاز',
      tone: 'excellent',
      advice: 'أداء رائع! الطالب متمكن من هذا المستوى ويمكنه التدرج بسرعة أعلى أو عمر أكبر.',
    };
  }
  if (accuracy >= 60) {
    return {
      label: 'جيد جداً',
      tone: 'good',
      advice: 'مستوى جيد ومتوازن. نوصي بتدريب يومي لمدة 10 دقائق على الفلاش لتثبيت السرعة.',
    };
  }
  return {
    label: 'يحتاج تدريب',
    tone: 'practice',
    advice: 'لا بأس! ابدأ ببطء على المعداد التفاعلي أولاً ثم أعد اختبار الفلاش بسرعة أهدأ.',
  };
}
