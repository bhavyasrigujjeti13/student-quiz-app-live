export type QuizDifficulty = 'Foundational' | 'Intermediate' | 'Exam-Ready';

export type PracticeMode = 'instant' | 'exam';

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string] | string[];
  correctIndex: number;
  explanation: string;
  hint?: string;
  sourceExcerpt: string;
  conceptTag: string;
}

export interface GeneratedQuiz {
  id: string;
  title: string;
  subject: string;
  summary: string;
  difficulty: QuizDifficulty;
  createdAt: string;
  sourceWordCount: number;
  questions: QuizQuestion[];
}

export interface SavedQuizRecord {
  quiz: GeneratedQuiz;
  lastScore?: {
    correct: number;
    total: number;
    attemptedAt: string;
  };
}

export interface GenerateQuizRequest {
  notes: string;
  questionCount: number;
  difficulty: QuizDifficulty;
  focusTopic?: string;
  missedConcepts?: string[];
}
