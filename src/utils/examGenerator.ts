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
