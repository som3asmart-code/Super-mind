import type { SiteConfig, VisibilityPermissions } from './platform';

export type MathOperation =
  | 'add'
  | 'sub'
  | 'mul'
  | 'div'
  | 'sqrt'
  | 'pow2'
  | 'cbrt'
  | 'pow3';

export type ExamDifficulty = 'easy' | 'medium' | 'hard';

export const OPERATION_META: Record<
  MathOperation,
  { label: string; symbol: string }
> = {
  add: { label: 'جمع', symbol: '+' },
  sub: { label: 'طرح', symbol: '−' },
  mul: { label: 'ضرب', symbol: '×' },
  div: { label: 'قسمة', symbol: '÷' },
  sqrt: { label: 'جذر تربيعي', symbol: '√' },
  pow2: { label: 'تربيع', symbol: 'x²' },
  cbrt: { label: 'جذر تكعيبي', symbol: '∛' },
  pow3: { label: 'تكعيب', symbol: 'x³' },
};

export const ALL_OPERATIONS: MathOperation[] = [
  'add',
  'sub',
  'mul',
  'div',
  'sqrt',
  'pow2',
  'cbrt',
  'pow3',
];

export interface TimedExamConfig {
  id: string;
  title: string;
  durationSeconds: number;
  questionCount: number; // 0 = unlimited until timer ends
  operations: MathOperation[];
  difficulty: ExamDifficulty;
  active: boolean;
  updatedAt: number;
}

export interface StudentUserPublic {
  id: string;
  username: string;
  displayName: string;
  age: number;
  active: boolean;
  permissions?: Partial<VisibilityPermissions>;
  passkeyCount?: number;
  createdAt: number;
}

export interface PasskeyCredentialMeta {
  id: string;
  label: string;
  createdAt: number;
}

export interface ExamAttemptRecord {
  id: string;
  examId: string;
  examTitle: string;
  userId: string | null;
  username: string;
  displayName: string;
  age: number;
  score: number;
  answered: number;
  totalQuestions: number; // 0 if unlimited mode
  accuracy: number;
  durationSeconds: number;
  timeSpentSeconds: number;
  operations: MathOperation[];
  createdAt: number;
}

export interface AuthSessionUser {
  role: 'owner' | 'student';
  id: string;
  username: string;
  displayName: string;
  age?: number;
}

export interface AuthStatusResponse {
  ownerConfigured: boolean;
  ownerEnvManaged: boolean;
  requireStudentLogin: boolean;
  ownerHasPasskey: boolean;
  welcomeMessage: string;
  siteConfig?: SiteConfig;
}
