import { useEffect, useState } from 'react';
import { SAMPLE_NOTES } from './data/sampleNotes';
import { NotesPanel } from './components/NotesPanel';
import { QuizStage } from './components/QuizStage';
import { SavedQuizzesSection } from './components/SavedQuizzesSection';
import type {
  GeneratedQuiz,
  PracticeMode,
  QuizDifficulty,
  SavedQuizRecord,
} from './types';

const STORAGE_KEY = 'folioquiz_saved_records_v1';

function loadSavedRecords(): SavedQuizRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [notes, setNotes] = useState<string>(SAMPLE_NOTES[0].notes);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(SAMPLE_NOTES[0].id);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('Intermediate');
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('instant');
  const [focusTopic, setFocusTopic] = useState<string>('');

  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  const [savedRecords, setSavedRecords] = useState<SavedQuizRecord[]>(() => loadSavedRecords());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRecords.slice(0, 12)));
    } catch {
      // Ignore quota errors
    }
  }, [savedRecords]);

  // Persist score automatically when a quiz is completed
  useEffect(() => {
    if (!quiz) return;
    const total = quiz.questions.length;
    const answeredCount = quiz.questions.filter((q) => answers[q.id] !== undefined).length;
    const finished = practiceMode === 'exam' ? submitted : answeredCount === total;
    if (!finished || total === 0) return;

    const correct = quiz.questions.filter((q) => answers[q.id] === q.correctIndex).length;

    setSavedRecords((prev) =>
      prev.map((rec) =>
        rec.quiz.id === quiz.id
          ? {
              ...rec,
              lastScore: {
                correct,
                total,
                attemptedAt: new Date().toISOString(),
              },
            }
          : rec
      )
    );
  }, [quiz, answers, submitted, practiceMode]);

  const handleSelectSample = (sampleId: string) => {
    const found = SAMPLE_NOTES.find((s) => s.id === sampleId);
    if (!found) return;
    setActiveSampleId(found.id);
    setNotes(found.notes);
    setErrorMessage(null);
  };

  const handleNotesChange = (value: string) => {
    setNotes(value);
    const matchingSample = SAMPLE_NOTES.find((s) => s.notes === value);
    setActiveSampleId(matchingSample ? matchingSample.id : null);
  };

  const runGeneration = async (notesText: string, missedConcepts?: string[]) => {
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes: notesText,
          questionCount: missedConcepts && missedConcepts.length > 0 ? Math.min(5, Math.max(3, missedConcepts.length * 2)) : questionCount,
          difficulty,
          focusTopic,
          missedConcepts,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Unable to generate quiz from these notes. Please try again.'
        );
      }

      const generated: GeneratedQuiz = data;
      setQuiz(generated);
      setAnswers({});
      setSubmitted(false);
      setCurrentIndex(0);
      setSavedRecords((prev) => [{ quiz: generated }, ...prev].slice(0, 12));
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred while generating the quiz.';
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleQuickGenerateFromSample = (sampleId: string) => {
    const found = SAMPLE_NOTES.find((s) => s.id === sampleId);
    if (!found) return;
    setActiveSampleId(found.id);
    setNotes(found.notes);
    runGeneration(found.notes);
  };

  const handleDrillMissedConcepts = (missedConcepts: string[]) => {
    if (missedConcepts.length === 0) return;
    runGeneration(notes, missedConcepts);
  };

  const handleSelectAnswer = (questionId: string, optionIndex: number) => {
    if (practiceMode === 'instant' && answers[questionId] !== undefined) {
      return;
    }
    if (practiceMode === 'exam' && submitted) {
      return;
    }
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleRetakeQuiz = () => {
    setAnswers({});
    setSubmitted(false);
    setCurrentIndex(0);
  };

  const handleNewWorkspace = () => {
    setQuiz(null);
    setAnswers({});
    setSubmitted(false);
    setCurrentIndex(0);
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadSavedQuiz = (record: SavedQuizRecord) => {
    setQuiz(record.quiz);
    setAnswers({});
    setSubmitted(false);
    setCurrentIndex(0);
    setErrorMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSavedQuiz = (quizId: string) => {
    setSavedRecords((prev) => prev.filter((r) => r.quiz.id !== quizId));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#workspace"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            FolioQuiz
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#workspace"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workspace
            </a>
            <a
              href="#sample-notes"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Sample Notes
            </a>
            <a
              href="#saved-quizzes"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Saved Quizzes
            </a>
            <a
              href="#study-guide"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Study Guide
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewWorkspace}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              New Quiz
            </button>
          </div>
        </div>
      </header>

      <main id="workspace" className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-8 sm:py-10 flex flex-col gap-10">
        {/* Focused Editorial Intro */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-2 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 text-balance">
              Convert class notes into practice quizzes
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Paste lecture text or upload photos and PDFs to generate multiple-choice questions, flashcards, smart hints, and targeted concept drills.
            </p>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-2 shrink-0">
            <span>Photo &amp; PDF Scan</span>
            <span aria-hidden="true">·</span>
            <span>50/50 Hints</span>
            <span aria-hidden="true">·</span>
            <span>Flashcards</span>
            <span aria-hidden="true">·</span>
            <span>Concept Drill</span>
          </div>
        </div>

        {/* Two-Zone Educational Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <NotesPanel
              notes={notes}
              onNotesChange={handleNotesChange}
              questionCount={questionCount}
              onQuestionCountChange={setQuestionCount}
              difficulty={difficulty}
              onDifficultyChange={setDifficulty}
              practiceMode={practiceMode}
              onPracticeModeChange={(mode) => {
                setPracticeMode(mode);
                setAnswers({});
                setSubmitted(false);
                setCurrentIndex(0);
              }}
              focusTopic={focusTopic}
              onFocusTopicChange={setFocusTopic}
              activeSampleId={activeSampleId}
              onSelectSample={handleSelectSample}
              onGenerate={() => runGeneration(notes)}
              isGenerating={isGenerating}
              errorMessage={errorMessage}
            />
          </div>

          <div className="lg:col-span-7">
            <QuizStage
              quiz={quiz}
              sourceNotes={notes}
              isGenerating={isGenerating}
              practiceMode={practiceMode}
              answers={answers}
              submitted={submitted}
              currentIndex={currentIndex}
              onSelectAnswer={handleSelectAnswer}
              onNavigateQuestion={setCurrentIndex}
              onSubmitExam={() => setSubmitted(true)}
              onRetakeQuiz={handleRetakeQuiz}
              onQuickLoadSample={handleSelectSample}
              onQuickGenerateFromSample={handleQuickGenerateFromSample}
              onDrillMissedConcepts={handleDrillMissedConcepts}
            />
          </div>
        </div>

        {/* Saved Quizzes Section */}
        <SavedQuizzesSection
          records={savedRecords}
          activeQuizId={quiz?.id ?? null}
          onLoadQuiz={handleLoadSavedQuiz}
          onDeleteQuiz={handleDeleteSavedQuiz}
        />

        {/* Concise Study Guide Reference */}
        <section
          id="study-guide"
          aria-label="Effective Note-to-Quiz Tips"
          className="pt-8 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          <div className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Scan whiteboards &amp; PDFs
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Drop a photo of handwritten class notes or a lecture slide PDF to transcribe and organize it into quiz-ready study notes automatically.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Ask the contextual tutor
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Whenever an explanation leaves a doubt, use quick follow-ups like Explain simply or Give an analogy to clarify without leaving the question.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Drill missed concepts
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              After reviewing your concept mastery breakdown, launch a targeted remediation quiz focused exclusively on the topics you missed.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>FolioQuiz · Active Recall Study Companion</span>
          <span>Questions, hints, and tutor explanations are grounded directly in your notes.</span>
        </div>
      </footer>
    </div>
  );
}
