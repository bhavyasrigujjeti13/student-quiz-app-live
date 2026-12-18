import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Download,
  BookOpen,
  Check,
  ListChecks,
  Lightbulb,
  MessageSquare,
  Loader2,
  Layers,
  Target,
  Send,
} from 'lucide-react';
import type { GeneratedQuiz, PracticeMode } from '../types';
import { SAMPLE_NOTES } from '../data/sampleNotes';

interface QuizStageProps {
  quiz: GeneratedQuiz | null;
  sourceNotes: string;
  isGenerating: boolean;
  practiceMode: PracticeMode;
  answers: Record<string, number>;
  submitted: boolean;
  currentIndex: number;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onNavigateQuestion: (index: number) => void;
  onSubmitExam: () => void;
  onRetakeQuiz: () => void;
  onQuickLoadSample: (sampleId: string) => void;
  onQuickGenerateFromSample: (sampleId: string) => void;
  onDrillMissedConcepts: (missedConcepts: string[]) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export function QuizStage({
  quiz,
  sourceNotes,
  isGenerating,
  practiceMode,
  answers,
  submitted,
  currentIndex,
  onSelectAnswer,
  onNavigateQuestion,
  onSubmitExam,
  onRetakeQuiz,
  onQuickLoadSample,
  onQuickGenerateFromSample,
  onDrillMissedConcepts,
}: QuizStageProps) {
  const [viewMode, setViewMode] = useState<'single' | 'flashcards' | 'summary'>('single');
  const [revealedHints, setRevealedHints] = useState<Record<string, number>>({});
  const [clarifications, setClarifications] = useState<
    Record<string, { prompt: string; reply: string }>
  >({});
  const [clarifyLoadingId, setClarifyLoadingId] = useState<string | null>(null);
  const [clarifyError, setClarifyError] = useState<string | null>(null);
  const [customFollowUp, setCustomFollowUp] = useState<string>('');
  const [flashcardFlipped, setFlashcardFlipped] = useState<boolean>(false);

  // Reset stage-local UI state when a new quiz is loaded
  useEffect(() => {
    setViewMode('single');
    setRevealedHints({});
    setClarifications({});
    setClarifyLoadingId(null);
    setClarifyError(null);
    setCustomFollowUp('');
    setFlashcardFlipped(false);
  }, [quiz?.id]);

  // Reset flip when changing question in flashcard mode
  useEffect(() => {
    setFlashcardFlipped(false);
    setClarifyError(null);
  }, [currentIndex]);

  // Keyboard shortcuts for snappy navigation & option selection
  useEffect(() => {
    if (!quiz || isGenerating) return;
    const total = quiz.questions.length;
    const safeIdx = Math.min(Math.max(0, currentIndex), total - 1);
    const activeQ = quiz.questions[safeIdx];

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === 'ArrowRight' && safeIdx < total - 1) {
        onNavigateQuestion(safeIdx + 1);
        return;
      }
      if (e.key === 'ArrowLeft' && safeIdx > 0) {
        onNavigateQuestion(safeIdx - 1);
        return;
      }

      if (viewMode === 'flashcards' && e.code === 'Space') {
        e.preventDefault();
        setFlashcardFlipped((prev) => !prev);
        return;
      }

      if (viewMode === 'single') {
        const keyMap: Record<string, number> = {
          '1': 0,
          '2': 1,
          '3': 2,
          '4': 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const mapped = keyMap[e.key.toLowerCase()];
        if (mapped !== undefined && mapped < activeQ.options.length) {
          const eliminated = revealedHints[activeQ.id];
          if (eliminated !== mapped) {
            onSelectAnswer(activeQ.id, mapped);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quiz, isGenerating, currentIndex, viewMode, revealedHints, onNavigateQuestion, onSelectAnswer]);

  const handleUseHint = (questionId: string, correctIndex: number, optionCount: number) => {
    if (revealedHints[questionId] !== undefined) return;
    const wrongIndices = Array.from({ length: optionCount }, (_, i) => i).filter(
      (i) => i !== correctIndex
    );
    const eliminatedIndex =
      wrongIndices.length > 0 ? wrongIndices[wrongIndices.length - 1] : -1;
    setRevealedHints((prev) => ({ ...prev, [questionId]: eliminatedIndex }));
  };

  const handleAskClarification = async (
    questionId: string,
    followUpPrompt: string
  ) => {
    if (!quiz || !followUpPrompt.trim()) return;
    const q = quiz.questions.find((item) => item.id === questionId);
    if (!q) return;

    setClarifyLoadingId(questionId);
    setClarifyError(null);

    try {
      const response = await fetch('/api/quiz/clarify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notes: sourceNotes,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          selectedIndex: answers[q.id],
          explanation: q.explanation,
          followUpPrompt: followUpPrompt.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data?.reply !== 'string') {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Unable to fetch clarification right now.'
        );
      }

      setClarifications((prev) => ({
        ...prev,
        [questionId]: { prompt: followUpPrompt.trim(), reply: data.reply },
      }));
      setCustomFollowUp('');
    } catch (err: unknown) {
      setClarifyError(
        err instanceof Error ? err.message : 'Unable to fetch clarification.'
      );
    } finally {
      setClarifyLoadingId(null);
    }
  };

  const handleExportMarkdown = () => {
    if (!quiz) return;
    const lines: string[] = [
      `# ${quiz.title}`,
      `${quiz.subject} · ${quiz.difficulty} · ${quiz.questions.length} Questions`,
      '',
      quiz.summary,
      '',
      '---',
      '',
    ];

    quiz.questions.forEach((q, idx) => {
      lines.push(`### Question ${idx + 1}: ${q.question}`);
      lines.push('');
      q.options.forEach((opt, optIdx) => {
        const marker = optIdx === q.correctIndex ? ' [Correct]' : '';
        lines.push(`- **${OPTION_LETTERS[optIdx]}.** ${opt}${marker}`);
      });
      lines.push('');
      lines.push(`**Explanation:** ${q.explanation}`);
      if (q.sourceExcerpt) {
        lines.push(`> *From notes:* ${q.sourceExcerpt}`);
      }
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${quiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isGenerating) {
    return (
      <section
        aria-label="Generating Quiz"
        aria-live="polite"
        className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-center min-h-[540px]"
      >
        <div className="max-w-lg mx-auto w-full flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-sky-700">Analyzing study notes</p>
            <h2 className="text-2xl font-semibold text-slate-900 text-balance">
              Crafting practice questions, hints, and grounded explanations
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Identifying key mechanisms, building plausible distractors, and anchoring each rationale directly to your notes.
            </p>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
            <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
            <div className="grid grid-cols-1 gap-2.5 pt-3">
              {[0, 1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50 animate-pulse"
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!quiz) {
    return (
      <section
        aria-label="Quiz Preview and Quick Start"
        className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 flex flex-col justify-between min-h-[540px] gap-8"
      >
        <div className="flex flex-col gap-4 max-w-xl">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-sky-700">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Active Recall Workspace</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
            Turn class notes, photos, or PDFs into adaptive quizzes
          </h2>
          <p className="text-[15px] leading-relaxed text-slate-600">
            Paste lecture notes or upload a whiteboard photo or PDF slide deck on the left. Every generated quiz includes smart hints, interactive flashcards, note-grounded explanations, and targeted drills for missed concepts.
          </p>
        </div>

        <hr className="border-slate-200" />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">01</span>
            <h3 className="text-sm font-semibold text-slate-900">Capture any note format</h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Paste text, upload .txt/.md files, or scan handwritten pages and PDF slides directly.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">02</span>
            <h3 className="text-sm font-semibold text-slate-900">Practice with hints &amp; tutor</h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Use 50/50 hints when stuck, flip flashcards, or ask follow-up questions on any answer.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-xs font-medium text-slate-400 tabular-nums">03</span>
            <h3 className="text-sm font-semibold text-slate-900">Drill weak concepts</h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Inspect concept-by-concept mastery and launch a targeted follow-up quiz on missed topics.
            </p>
          </div>
        </div>

        <hr className="border-slate-200" />

        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium text-slate-500">
            Try a sample topic right away
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SAMPLE_NOTES.map((sample) => (
              <div
                key={sample.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-slate-500">{sample.subject}</span>
                  <h4 className="text-sm font-semibold text-slate-900">{sample.label}</h4>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickGenerateFromSample(sample.id)}
                    className="flex-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  >
                    Try Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickLoadSample(sample.id)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Load Notes
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const totalQuestions = quiz.questions.length;
  const safeIndex = Math.min(Math.max(0, currentIndex), totalQuestions - 1);
  const currentQuestion = quiz.questions[safeIndex];

  const answeredCount = quiz.questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = quiz.questions.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;
  const isAllAnswered = answeredCount === totalQuestions;
  const isExamFinished = practiceMode === 'exam' ? submitted : isAllAnswered;
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const hintsUsedCount = Object.keys(revealedHints).length;

  const showCurrentFeedback =
    practiceMode === 'instant'
      ? answers[currentQuestion.id] !== undefined
      : submitted;

  const selectedOption = answers[currentQuestion.id];
  const isCurrentCorrect = selectedOption === currentQuestion.correctIndex;
  const eliminatedOptIdx = revealedHints[currentQuestion.id];
  const hasHintForCurrent = eliminatedOptIdx !== undefined;
  const currentClarification = clarifications[currentQuestion.id];

  // Aggregate real per-concept accuracy for the Summary Review
  const conceptStatsMap = new Map<string, { total: number; correct: number }>();
  quiz.questions.forEach((q) => {
    const tag = q.conceptTag || 'Key Concept';
    const existing = conceptStatsMap.get(tag) ?? { total: 0, correct: 0 };
    existing.total += 1;
    if (answers[q.id] === q.correctIndex) {
      existing.correct += 1;
    }
    conceptStatsMap.set(tag, existing);
  });
  const conceptBreakdown = Array.from(conceptStatsMap.entries());
  const missedConceptTags = conceptBreakdown
    .filter(([, stats]) => stats.correct < stats.total)
    .map(([tag]) => tag);

  return (
    <section
      aria-label="Interactive Quiz"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col gap-6"
    >
      {/* Quiz Top Header */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{quiz.subject}</span>
              <span aria-hidden="true">·</span>
              <span>{quiz.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalQuestions} Questions</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{quiz.sourceWordCount} source words</span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              {quiz.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('single')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Quiz
              </button>
              <button
                type="button"
                onClick={() => setViewMode('flashcards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'flashcards'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3 h-3" aria-hidden="true" />
                <span>Flashcards</span>
              </button>
              {isExamFinished && (
                <button
                  type="button"
                  onClick={() => setViewMode('summary')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    viewMode === 'summary'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Full Review
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportMarkdown}
              title="Download quiz and answer key as Markdown"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('single');
                setRevealedHints({});
                setClarifications({});
                onRetakeQuiz();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retake</span>
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">{quiz.summary}</p>
      </div>

      {/* Progress & Question Index Strip */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
          <span>
            {viewMode === 'summary'
              ? `Reviewing all ${totalQuestions} questions`
              : viewMode === 'flashcards'
                ? `Flashcard ${safeIndex + 1} of ${totalQuestions}`
                : `Question ${safeIndex + 1} of ${totalQuestions}`}
          </span>
          <span className="font-mono">
            {isExamFinished
              ? `Score: ${correctCount}/${totalQuestions} (${scorePercent}%)`
              : `${answeredCount}/${totalQuestions} answered`}
            {hintsUsedCount > 0 ? ` · ${hintsUsedCount} hint${hintsUsedCount > 1 ? 's' : ''}` : ''}
          </span>
        </div>

        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-sky-600 transition-transform duration-200 origin-left"
            style={{
              transform: `scaleX(${
                viewMode === 'flashcards'
                  ? (safeIndex + 1) / totalQuestions
                  : totalQuestions > 0
                    ? answeredCount / totalQuestions
                    : 0
              })`,
            }}
          />
        </div>

        <div
          role="tablist"
          aria-label="Quiz questions navigation"
          className="flex flex-wrap items-center gap-1.5 pt-1"
        >
          {quiz.questions.map((q, idx) => {
            const picked = answers[q.id];
            const hasPicked = picked !== undefined;
            const revealState =
              practiceMode === 'instant' ? hasPicked : submitted;
            const isRight = revealState && picked === q.correctIndex;
            const isWrong = revealState && hasPicked && picked !== q.correctIndex;
            const isActive = viewMode !== 'summary' && idx === safeIndex;

            let btnClasses =
              'border-slate-200 bg-white text-slate-700 hover:border-slate-300';
            if (isRight) {
              btnClasses = 'border-emerald-300 bg-emerald-50 text-emerald-800';
            } else if (isWrong) {
              btnClasses = 'border-red-300 bg-red-50 text-red-800';
            } else if (hasPicked) {
              btnClasses = 'border-sky-300 bg-sky-50 text-sky-900';
            }

            return (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (viewMode === 'summary') setViewMode('single');
                  onNavigateQuestion(idx);
                }}
                className={`inline-flex items-center justify-center gap-1 min-w-10 h-9 px-2.5 rounded-lg border text-xs font-mono font-medium tabular-nums transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${btnClasses} ${
                  isActive ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                }`}
              >
                <span>{idx + 1}</span>
                {isRight && <Check className="w-3 h-3" aria-label="correct" />}
                {isWrong && <XCircle className="w-3 h-3" aria-label="incorrect" />}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-slate-200" />

      {/* View 1: Interactive Flashcard Mode */}
      {viewMode === 'flashcards' ? (
        <div className="flex flex-col gap-6">
          <button
            type="button"
            onClick={() => setFlashcardFlipped((prev) => !prev)}
            className="w-full text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 p-6 sm:p-8 min-h-[280px] flex flex-col justify-between gap-6 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <div className="flex items-center justify-between gap-4 text-xs text-slate-500">
              <span>
                {flashcardFlipped ? 'Answer & Explanation' : `Prompt · ${currentQuestion.conceptTag}`}
              </span>
              <span className="font-mono">
                {flashcardFlipped ? 'Click or Space to see question' : 'Click or Space to flip'}
              </span>
            </div>

            {!flashcardFlipped ? (
              <div className="my-auto py-4">
                <h3 className="text-xl sm:text-2xl font-semibold text-slate-900 leading-snug text-balance">
                  {currentQuestion.question}
                </h3>
              </div>
            ) : (
              <div className="flex flex-col gap-4 my-auto py-2">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-lg font-semibold text-slate-900 leading-snug">
                    {currentQuestion.options[currentQuestion.correctIndex]}
                  </p>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {currentQuestion.explanation}
                </p>
                {currentQuestion.sourceExcerpt && (
                  <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
                    <span className="font-semibold text-slate-800">From your notes: </span>
                    &ldquo;{currentQuestion.sourceExcerpt}&rdquo;
                  </p>
                )}
              </div>
            )}

            <div className="text-xs text-slate-500">
              Card {safeIndex + 1} of {totalQuestions}
            </div>
          </button>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => onNavigateQuestion(safeIndex - 1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous Card</span>
            </button>

            <button
              type="button"
              onClick={() => setFlashcardFlipped((prev) => !prev)}
              className="px-4 py-2 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {flashcardFlipped ? 'Show Question' : 'Reveal Answer'}
            </button>

            <button
              type="button"
              disabled={safeIndex >= totalQuestions - 1}
              onClick={() => onNavigateQuestion(safeIndex + 1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next Card</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : viewMode === 'summary' && isExamFinished ? (
        /* View 2: Full Score Summary, Concept Mastery & Missed-Concept Remediation */
        <div className="flex flex-col gap-6">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">
                Quiz Completed
              </span>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                  {correctCount} / {totalQuestions}
                </span>
                <span className="text-lg font-medium text-slate-600 font-mono tabular-nums">
                  ({scorePercent}%)
                </span>
              </div>
              <p className="text-sm text-slate-600">
                {scorePercent >= 80
                  ? 'Strong mastery of these notes. Review any remaining details below.'
                  : scorePercent >= 60
                    ? 'Solid progress. Use the targeted drill below to lock in missed concepts.'
                    : 'Great diagnostic run. Launch a targeted drill on the concepts you missed.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {missedConceptTags.length > 0 && (
                <button
                  type="button"
                  onClick={() => onDrillMissedConcepts(missedConceptTags)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Target className="w-4 h-4" aria-hidden="true" />
                  <span>Drill Missed Concepts ({missedConceptTags.length})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setViewMode('single');
                  setRevealedHints({});
                  setClarifications({});
                  onRetakeQuiz();
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retake Quiz</span>
              </button>
            </div>
          </div>

          {/* Concept Mastery Breakdown */}
          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Concept Mastery Breakdown
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {conceptBreakdown.map(([tag, stats]) => {
                const ratio = stats.total > 0 ? stats.correct / stats.total : 0;
                const mastered = stats.correct === stats.total;
                return (
                  <div
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-white p-3.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-900 truncate">{tag}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums shrink-0 ${
                          mastered ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {mastered ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Target className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {stats.correct}/{stats.total} {mastered ? 'Mastered' : 'Review'}
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-transform duration-200 origin-left ${
                          mastered ? 'bg-emerald-600' : 'bg-amber-500'
                        }`}
                        style={{ transform: `scaleX(${ratio})` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* All Questions & Explanations Review */}
          <div className="flex flex-col divide-y divide-slate-200">
            {quiz.questions.map((q, idx) => {
              const userChoice = answers[q.id];
              const gotRight = userChoice === q.correctIndex;
              return (
                <div key={q.id} className="py-6 first:pt-2 last:pb-0 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 font-mono tabular-nums">
                      Question {idx + 1} · {q.conceptTag}
                    </span>
                    {gotRight ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Correct</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Incorrect</span>
                      </span>
                    )}
                  </div>

                  <p className="text-base font-semibold text-slate-900 leading-snug">
                    {q.question}
                  </p>

                  <div className="grid grid-cols-1 gap-1.5 text-sm">
                    <p className="text-slate-700">
                      <span className="font-medium text-slate-500">Your answer: </span>
                      {userChoice !== undefined
                        ? `${OPTION_LETTERS[userChoice]}. ${q.options[userChoice]}`
                        : 'Not answered'}
                    </p>
                    {!gotRight && (
                      <p className="text-emerald-800 font-medium">
                        <span className="text-emerald-700">Correct answer: </span>
                        {OPTION_LETTERS[q.correctIndex]}. {q.options[q.correctIndex]}
                      </p>
                    )}
                  </div>

                  <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700 leading-relaxed flex flex-col gap-2">
                    <p>
                      <span className="font-semibold text-slate-900">Explanation: </span>
                      {q.explanation}
                    </p>
                    {q.sourceExcerpt && (
                      <p className="text-xs text-slate-600">
                        <span className="font-medium text-slate-700">From your notes: </span>
                        &ldquo;{q.sourceExcerpt}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* View 3: Single Question Interactive View */
        <div className="flex flex-col gap-6">
          {/* Active Question Stem + Smart Hint Trigger */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Concept: {currentQuestion.conceptTag}
              </span>

              {!showCurrentFeedback && (
                <button
                  type="button"
                  disabled={hasHintForCurrent}
                  onClick={() =>
                    handleUseHint(
                      currentQuestion.id,
                      currentQuestion.correctIndex,
                      currentQuestion.options.length
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:bg-amber-50 disabled:text-amber-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default"
                >
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{hasHintForCurrent ? 'Hint Active (1 Option Removed)' : '50/50 Hint'}</span>
                </button>
              )}
            </div>

            <h3 className="text-lg sm:text-xl font-semibold text-slate-900 leading-snug">
              {currentQuestion.question}
            </h3>

            {hasHintForCurrent && !showCurrentFeedback && currentQuestion.hint && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                <span className="font-semibold">Hint: </span>
                {currentQuestion.hint}
              </div>
            )}
          </div>

          {/* 4 Multiple-Choice Options */}
          <div
            role="radiogroup"
            aria-label={`Options for question ${safeIndex + 1}`}
            className="flex flex-col gap-2.5"
          >
            {currentQuestion.options.map((optionText, optIdx) => {
              const isSelected = selectedOption === optIdx;
              const isCorrectOption = optIdx === currentQuestion.correctIndex;
              const isEliminated = !showCurrentFeedback && eliminatedOptIdx === optIdx;

              let optionSurface =
                'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-900';
              let letterClasses = 'bg-slate-100 text-slate-700 border-slate-200';
              let statusLabel: { text: string; tone: 'correct' | 'incorrect' | 'selected' | 'eliminated' } | null =
                null;

              if (showCurrentFeedback) {
                if (isCorrectOption) {
                  optionSurface = 'border-emerald-500 bg-emerald-50/70 text-slate-900';
                  letterClasses = 'bg-emerald-600 text-white border-emerald-600';
                  statusLabel = { text: 'Correct answer', tone: 'correct' };
                } else if (isSelected && !isCorrectOption) {
                  optionSurface = 'border-red-400 bg-red-50/70 text-slate-900';
                  letterClasses = 'bg-red-600 text-white border-red-600';
                  statusLabel = { text: 'Your choice · Incorrect', tone: 'incorrect' };
                } else {
                  optionSurface = 'border-slate-200 bg-white text-slate-500 opacity-80';
                }
              } else if (isEliminated) {
                optionSurface = 'border-slate-200 bg-slate-50 text-slate-400 line-through opacity-60';
                letterClasses = 'bg-slate-100 text-slate-400 border-slate-200';
                statusLabel = { text: 'Eliminated', tone: 'eliminated' };
              } else if (isSelected) {
                optionSurface = 'border-sky-600 bg-sky-50/60 text-slate-900';
                letterClasses = 'bg-sky-600 text-white border-sky-600';
                statusLabel = { text: 'Selected', tone: 'selected' };
              }

              const isLocked =
                isEliminated ||
                (practiceMode === 'instant' ? selectedOption !== undefined : submitted);

              return (
                <button
                  key={`${currentQuestion.id}-opt-${optIdx}`}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isLocked}
                  onClick={() => onSelectAnswer(currentQuestion.id, optIdx)}
                  className={`w-full text-left flex items-start justify-between gap-4 rounded-lg border px-4 py-3.5 min-h-[52px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${optionSurface} ${
                    isLocked ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-7 h-7 rounded-md border font-mono text-xs font-semibold shrink-0 mt-0.5 transition-colors ${letterClasses}`}
                    >
                      {OPTION_LETTERS[optIdx]}
                    </span>
                    <span className="text-[15px] leading-relaxed pt-0.5">{optionText}</span>
                  </div>

                  {statusLabel && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 pt-1 whitespace-nowrap ${
                        statusLabel.tone === 'correct'
                          ? 'text-emerald-700'
                          : statusLabel.tone === 'incorrect'
                            ? 'text-red-700'
                            : statusLabel.tone === 'eliminated'
                              ? 'text-slate-400'
                              : 'text-sky-700'
                      }`}
                    >
                      {statusLabel.tone === 'correct' && (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      )}
                      {statusLabel.tone === 'incorrect' && (
                        <XCircle className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{statusLabel.text}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation, Source Excerpt & Contextual Follow-up Tutor */}
          {showCurrentFeedback && (
            <div
              aria-live="polite"
              className="pt-5 border-t border-slate-200 flex flex-col gap-4"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  {isCurrentCorrect ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Correct — Why this answer is right</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700">
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {selectedOption === undefined ? 'Answer Key' : 'Incorrect'} — Correct option is{' '}
                        {OPTION_LETTERS[currentQuestion.correctIndex]}
                      </span>
                    </span>
                  )}
                </div>

                <p className="text-[15px] leading-relaxed text-slate-700">
                  {currentQuestion.explanation}
                </p>

                {currentQuestion.sourceExcerpt && (
                  <p className="text-xs leading-relaxed text-slate-600 bg-slate-50 rounded-lg px-3.5 py-2.5">
                    <span className="font-semibold text-slate-800">From your notes: </span>
                    &ldquo;{currentQuestion.sourceExcerpt}&rdquo;
                  </p>
                )}
              </div>

              {/* Contextual Follow-Up Tutor */}
              <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <MessageSquare className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    <span>Need a deeper explanation?</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      'Explain in simpler terms',
                      'Give a quick analogy',
                      ...(selectedOption !== undefined && !isCurrentCorrect
                        ? ['Why is my chosen option wrong?']
                        : []),
                    ].map((quickPrompt) => (
                      <button
                        key={quickPrompt}
                        type="button"
                        disabled={clarifyLoadingId === currentQuestion.id}
                        onClick={() => handleAskClarification(currentQuestion.id, quickPrompt)}
                        className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {quickPrompt}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e: React.FormEvent) => {
                    e.preventDefault();
                    handleAskClarification(currentQuestion.id, customFollowUp);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={customFollowUp}
                    onChange={(e) => setCustomFollowUp(e.target.value)}
                    placeholder="Ask a quick follow-up question about this concept..."
                    aria-label="Ask follow-up question"
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <button
                    type="submit"
                    disabled={
                      clarifyLoadingId === currentQuestion.id || customFollowUp.trim().length < 2
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                  >
                    {clarifyLoadingId === currentQuestion.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Ask</span>
                  </button>
                </form>

                {clarifyError && (
                  <p role="alert" className="text-xs text-red-600">
                    {clarifyError}
                  </p>
                )}

                {currentClarification && (
                  <div className="rounded-lg bg-sky-50/70 border border-sky-200 p-3.5 text-xs leading-relaxed text-slate-800 flex flex-col gap-1">
                    <span className="font-semibold text-sky-900">
                      Tutor note ({currentClarification.prompt}):
                    </span>
                    <p>{currentClarification.reply}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Stage Footer Navigation */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => onNavigateQuestion(safeIndex - 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <span className="hidden sm:inline text-xs text-slate-400">
                Keys A–D to answer · ← → to move
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {practiceMode === 'exam' && !submitted && (
                <button
                  type="button"
                  disabled={answeredCount === 0}
                  onClick={() => {
                    onSubmitExam();
                    setViewMode('summary');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                >
                  <ListChecks className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isAllAnswered ? 'Submit Quiz & View Explanations' : `Submit (${answeredCount}/${totalQuestions})`}
                  </span>
                </button>
              )}

              {isExamFinished && (
                <button
                  type="button"
                  onClick={() => setViewMode('summary')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ListChecks className="w-4 h-4" aria-hidden="true" />
                  <span>View Score &amp; Mastery</span>
                </button>
              )}

              {safeIndex < totalQuestions - 1 && (
                <button
                  type="button"
                  onClick={() => onNavigateQuestion(safeIndex + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Next Question</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
