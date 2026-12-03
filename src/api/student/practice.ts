import api from "@/api/axios";

// Self-made practice tests (2026-12-03): the student picks a subject,
// chapters, difficulty and 10–40 questions; the backend picks random MCQs.
// Backend: /api/student/practice-tests (services/practiceTestService.ts).

export type PracticeDifficulty = "any" | "easy" | "medium" | "hard";

export interface PracticeChapter {
  moduleNumber: number;
  moduleName: string;
  easy: number;
  medium: number;
  hard: number;
  total: number;
}

export interface PracticeSubject {
  courseSubjectId: string;
  name: string;
  minutesPerQuestion: number;
  totalQuestions: number;
  available: boolean;
  chapters: PracticeChapter[];
}

export interface PracticeSummary {
  _id: string;
  status: "in-progress" | "submitted";
  courseId: string;
  courseSubjectId: string;
  subjectName: string;
  chapters: number[];
  difficulty: PracticeDifficulty;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  percentage: number;
  timedOut: boolean;
  countsForRanking: boolean;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
}

export interface PracticeOptions {
  courseId: string;
  courseTitle: string;
  limits: { minQuestions: number; maxQuestions: number };
  subjects: PracticeSubject[];
  inProgress: PracticeSummary | null;
}

export interface PracticeQuestion {
  index: number;
  questionText: string;
  options: string[];
  imageUrl?: string;
  diagramUrl?: string;
  hasLatex: boolean;
  moduleName?: string;
  difficulty?: string;
}

export interface PracticeAttempt {
  _id: string;
  status: "in-progress";
  courseId: string;
  courseSubjectId: string;
  subjectName: string;
  totalQuestions: number;
  minutesPerQuestion: number;
  durationSeconds: number;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  answers: { index: number; selected: number }[];
  questions: PracticeQuestion[];
}

export interface PracticeResultQuestion extends PracticeQuestion {
  selected: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string | null;
}

export interface PracticeResult {
  _id: string;
  status: "submitted";
  courseId: string;
  courseSubjectId: string;
  subjectName: string;
  chapters: number[];
  difficulty: PracticeDifficulty;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  percentage: number;
  timedOut: boolean;
  countsForRanking: boolean;
  startedAt: string;
  submittedAt: string;
  durationSeconds: number;
  questions: PracticeResultQuestion[];
}

/** An error from the practice API, with the server's message and code. */
export class PracticeApiError extends Error {
  constructor(message: string, public code?: string, public data?: any, public status?: number) {
    super(message);
  }
}

async function call<T>(fn: () => Promise<{ data: any }>): Promise<T> {
  try {
    const res = await fn();
    if (!res.data?.success) throw new PracticeApiError(res.data?.message || "Something went wrong", res.data?.code, res.data?.data);
    return res.data.data as T;
  } catch (err: any) {
    if (err instanceof PracticeApiError) throw err;
    const body = err?.response?.data;
    throw new PracticeApiError(body?.message || err?.message || "Something went wrong", body?.code, body?.data, err?.response?.status);
  }
}

export const getPracticeOptions = (courseId: string) =>
  call<PracticeOptions>(() => api.get("/practice-tests/options", { params: { courseId } }));

export const listPracticeTests = (courseId?: string) =>
  call<PracticeSummary[]>(() => api.get("/practice-tests", { params: courseId ? { courseId } : undefined }));

export const createPracticeTest = (body: { courseId: string; courseSubjectId: string; chapters: number[]; difficulty: PracticeDifficulty; count: number; preferNew: boolean }) =>
  call<PracticeAttempt>(() => api.post("/practice-tests", body));

export const getPracticeTest = (id: string) =>
  call<{ status: "in-progress"; test: PracticeAttempt } | { status: "submitted"; result: PracticeResult }>(() => api.get(`/practice-tests/${id}`));

export const savePracticeAnswers = (id: string, answers: { index: number; selected: number }[]) =>
  call<{ saved: number }>(() => api.put(`/practice-tests/${id}/answers`, { answers }));

export const submitPracticeTest = (id: string, answers?: { index: number; selected: number }[]) =>
  call<PracticeResult>(() => api.post(`/practice-tests/${id}/submit`, answers ? { answers } : {}));
