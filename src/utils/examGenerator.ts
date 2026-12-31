import { ExamDifficulty, MathOperation } from '../types/exams';

export interface GeneratedQuestion {
  text: string;
  answer: number;
  operation: MathOperation;
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates an exact integer-answer math question for one of the enabled operations.
 */
export function generateTimedQuestion(
  operations: MathOperation[],
  difficulty: ExamDifficulty
): GeneratedQuestion {
  const pool = operations.length > 0 ? operations : (['add'] as MathOperation[]);
  const op = pool[randomInt(0, pool.length - 1)];

  if (op === 'add') {
    const [min, max] =
      difficulty === 'easy'
        ? [1, 15]
        : difficulty === 'medium'
          ? [10, 75]
          : [25, 350];
    const a = randomInt(min, max);
    const b = randomInt(min, max);
    return { text: `${a} + ${b}`, answer: a + b, operation: op };
  }

  if (op === 'sub') {
    const [min, max] =
      difficulty === 'easy'
        ? [1, 18]
        : difficulty === 'medium'
          ? [12, 95]
          : [40, 450];
    const rawA = randomInt(min, max);
    const rawB = randomInt(min, max);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { text: `${a} − ${b}`, answer: a - b, operation: op };
  }

  if (op === 'mul') {
    const [minA, maxA, minB, maxB] =
      difficulty === 'easy'
        ? [2, 6, 2, 6]
        : difficulty === 'medium'
          ? [2, 12, 2, 9]
          : [4, 25, 3, 12];
    const a = randomInt(minA, maxA);
    const b = randomInt(minB, maxB);
    return { text: `${a} × ${b}`, answer: a * b, operation: op };
  }

  if (op === 'div') {
    const [minB, maxB, minQ, maxQ] =
      difficulty === 'easy'
        ? [2, 6, 1, 6]
        : difficulty === 'medium'
          ? [2, 10, 2, 12]
          : [3, 12, 4, 25];
    const divisor = randomInt(minB, maxB);
    const quotient = randomInt(minQ, maxQ);
    const dividend = divisor * quotient;
    return { text: `${dividend} ÷ ${divisor}`, answer: quotient, operation: op };
  }

  if (op === 'sqrt') {
    const [minRoot, maxRoot] =
      difficulty === 'easy'
        ? [2, 8]
        : difficulty === 'medium'
          ? [3, 15]
          : [6, 30];
    const root = randomInt(minRoot, maxRoot);
    return { text: `√${root * root}`, answer: root, operation: op };
  }

  if (op === 'cbrt') {
    const [minRoot, maxRoot] =
      difficulty === 'easy'
        ? [2, 6]
        : difficulty === 'medium'
          ? [2, 10]
          : [4, 15];
    const root = randomInt(minRoot, maxRoot);
    return { text: `∛${root * root * root}`, answer: root, operation: op };
  }

  if (op === 'pow3') {
    const [minBase, maxBase] =
      difficulty === 'easy'
        ? [2, 5]
        : difficulty === 'medium'
          ? [2, 9]
          : [4, 12];
    const base = randomInt(minBase, maxBase);
    return { text: `${base}³`, answer: base * base * base, operation: op };
  }

  // pow2
  const [minBase, maxBase] =
    difficulty === 'easy'
      ? [2, 6]
      : difficulty === 'medium'
        ? [3, 12]
        : [6, 22];
  const base = randomInt(minBase, maxBase);
  return { text: `${base}²`, answer: base * base, operation: op };
}

export function formatTimerMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getAgeBaseTier(age: number): number {
  const clamped = Math.max(4, Math.min(16, Math.round(age)));
  if (clamped <= 5) return 1;
  if (clamped <= 7) return 2;
  if (clamped <= 9) return 3;
  if (clamped <= 11) return 5;
  if (clamped <= 13) return 6;
  return 8;
}

/**
 * Generates an exact integer-answer question that scales progressively in difficulty
 * based on student age, current question index (0..9), and correct-answer progress.
 */
export function generateAdaptiveQuestion(
  operations: MathOperation[],
  age: number,
  questionIndex: number,
  correctSoFar: number
): GeneratedQuestion & { level: number } {
  const pool = operations.length > 0 ? operations : (['add', 'sub'] as MathOperation[]);
  const op = pool[questionIndex % pool.length];
  const baseTier = getAgeBaseTier(age);
  const progression = Math.floor(questionIndex / 3) + Math.floor(correctSoFar / 3);
  const level = Math.max(1, Math.min(10, baseTier + progression));

  if (op === 'add') {
    const max =
      level <= 2 ? 9 + level * 4 : level <= 5 ? 25 + level * 15 : 80 + level * 40;
    const min = level <= 2 ? 1 : level <= 5 ? 8 : 20;
    const a = randomInt(min, max);
    const b = randomInt(min, max);
    return { text: `${a} + ${b}`, answer: a + b, operation: op, level };
  }

  if (op === 'sub') {
    const max =
      level <= 2 ? 10 + level * 4 : level <= 5 ? 30 + level * 18 : 95 + level * 45;
    const min = level <= 2 ? 1 : level <= 5 ? 10 : 25;
    const rawA = randomInt(min, max);
    const rawB = randomInt(min, max);
    const a = Math.max(rawA, rawB);
    const b = Math.min(rawA, rawB);
    return { text: `${a} − ${b}`, answer: a - b, operation: op, level };
  }

  if (op === 'mul') {
    const maxA = level <= 2 ? 5 : level <= 5 ? 6 + level : 10 + level;
    const maxB = level <= 2 ? 4 : level <= 5 ? 9 : 12;
    const a = randomInt(2, maxA);
    const b = randomInt(2, maxB);
    return { text: `${a} × ${b}`, answer: a * b, operation: op, level };
  }

  if (op === 'div') {
    const maxDivisor = level <= 2 ? 5 : level <= 5 ? 9 : 12;
    const maxQ = level <= 2 ? 5 : level <= 5 ? 10 : 12 + level;
    const divisor = randomInt(2, maxDivisor);
    const quotient = randomInt(2, maxQ);
    return {
      text: `${divisor * quotient} ÷ ${divisor}`,
      answer: quotient,
      operation: op,
      level,
    };
  }

  if (op === 'sqrt') {
    const maxRoot = level <= 2 ? 6 : level <= 5 ? 12 : 15 + level;
    const root = randomInt(2, maxRoot);
    return { text: `√${root * root}`, answer: root, operation: op, level };
  }

  if (op === 'cbrt') {
    const maxRoot = level <= 3 ? 5 : level <= 6 ? 9 : 14;
    const root = randomInt(2, maxRoot);
    return { text: `∛${root * root * root}`, answer: root, operation: op, level };
  }

  if (op === 'pow3') {
    const maxBase = level <= 3 ? 4 : level <= 6 ? 8 : 11;
    const base = randomInt(2, maxBase);
    return { text: `${base}³`, answer: base * base * base, operation: op, level };
  }

  // pow2
  const maxBase = level <= 3 ? 7 : level <= 6 ? 13 : 21;
  const base = randomInt(2, maxBase);
  return { text: `${base}²`, answer: base * base, operation: op, level };
}

export function evaluateStudentPerformance(
  age: number,
  score: number,
  answered: number,
  maxLevelReached: number
): { accuracy: number; rating: string; summary: string; earnsCertificate: boolean } {
  const accuracy = answered > 0 ? Math.round((score / answered) * 100) : 0;
  const earnsCertificate = accuracy > 50;

  let rating = 'يحتاج تدريب إضافي';
  let summary = `أداء جيد كبداية لعمر ${age} سنوات، مع التدريب اليومي ستتجاوز 50% وتحصل على الشهادة.`;

  if (accuracy >= 90) {
    rating = 'عبقري متميز';
    summary = `أداء استثنائي يفوق مستوى عمر ${age} سنوات (وصلت للمستوى التصاعدي ${maxLevelReached}/10).`;
  } else if (accuracy >= 80) {
    rating = 'متفوق جداً';
    summary = `سرعة ودقة عالية جداً تناسب الأبطال في عمر ${age} سنوات (المستوى ${maxLevelReached}/10).`;
  } else if (accuracy >= 70) {
    rating = 'ممتاز';
    summary = `مستوى ممتاز وتقدم رائع في عمر ${age} سنوات (المستوى ${maxLevelReached}/10).`;
  } else if (accuracy > 50) {
    rating = 'جيد جداً';
    summary = `اجتزت التقييم بنجاح وتستحق شهادة التقدير لعمر ${age} سنوات!`;
  } else if (accuracy === 50) {
    rating = 'جيد';
    summary = `أداء متوازن لعمر ${age} سنوات — خطوة واحدة فوق 50% وتفتح شهادة التقدير!`;
  }

  return { accuracy, rating, summary, earnsCertificate };
}

