import { Trash2, ArrowUpRight } from 'lucide-react';
import type { SavedQuizRecord } from '../types';

interface SavedQuizzesSectionProps {
  records: SavedQuizRecord[];
  activeQuizId: string | null;
  onLoadQuiz: (record: SavedQuizRecord) => void;
  onDeleteQuiz: (quizId: string) => void;
}

export function SavedQuizzesSection({
  records,
  activeQuizId,
  onLoadQuiz,
  onDeleteQuiz,
}: SavedQuizzesSectionProps) {
  return (
    <section
      id="saved-quizzes"
      aria-label="Saved Quizzes"
      className="pt-8 border-t border-slate-200 flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Saved Practice Quizzes
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Recently generated quizzes stored locally in your browser for quick revision.
          </p>
        </div>
        {records.length > 0 && (
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {records.length} {records.length === 1 ? 'quiz' : 'quizzes'} saved
          </span>
        )}
      </div>

      {records.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Generated quizzes appear here automatically so you can revisit them and track your practice scores.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((record) => {
            const { quiz, lastScore } = record;
            const isActive = activeQuizId === quiz.id;
            const dateLabel = new Date(quiz.createdAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });

            return (
              <div
                key={quiz.id}
                className={`rounded-xl border bg-white p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActive ? 'border-sky-600' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{quiz.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{quiz.questions.length} Qs</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateLabel}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 leading-snug">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {quiz.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div className="text-xs font-mono text-slate-600 tabular-nums">
                    {lastScore
                      ? `Last score: ${lastScore.correct}/${lastScore.total} (${Math.round(
                          (lastScore.correct / lastScore.total) * 100
                        )}%)`
                      : 'Not attempted yet'}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDeleteQuiz(quiz.id)}
                      aria-label={`Delete ${quiz.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadQuiz(record)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>{isActive ? 'Active' : 'Open'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
