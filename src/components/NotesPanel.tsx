import React, { useRef, useState } from 'react';
import { Upload, Eraser, ArrowRight, Loader2, FileText, Image as ImageIcon } from 'lucide-react';
import type { PracticeMode, QuizDifficulty } from '../types';
import { SAMPLE_NOTES } from '../data/sampleNotes';

interface NotesPanelProps {
  notes: string;
  onNotesChange: (value: string) => void;
  questionCount: number;
  onQuestionCountChange: (count: number) => void;
  difficulty: QuizDifficulty;
  onDifficultyChange: (difficulty: QuizDifficulty) => void;
  practiceMode: PracticeMode;
  onPracticeModeChange: (mode: PracticeMode) => void;
  focusTopic: string;
  onFocusTopicChange: (topic: string) => void;
  activeSampleId: string | null;
  onSelectSample: (sampleId: string) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  errorMessage: string | null;
}

const QUESTION_COUNTS = [3, 5, 8, 10];
const DIFFICULTIES: QuizDifficulty[] = ['Foundational', 'Intermediate', 'Exam-Ready'];

export function NotesPanel({
  notes,
  onNotesChange,
  questionCount,
  onQuestionCountChange,
  difficulty,
  onDifficultyChange,
  practiceMode,
  onPracticeModeChange,
  focusTopic,
  onFocusTopicChange,
  activeSampleId,
  onSelectSample,
  onGenerate,
  isGenerating,
  errorMessage,
}: NotesPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedKind, setUploadedKind] = useState<'text' | 'multimodal' | null>(null);
  const [isExtractingFile, setIsExtractingFile] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const trimmed = notes.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const charCount = notes.length;
  const canGenerate = trimmed.length >= 40 && !isGenerating && !isExtractingFile;

  const extractMultimodalNotes = async (file: File, mimeType: string) => {
    setIsExtractingFile(true);
    setFileError(null);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const commaIndex = result.indexOf(',');
          resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed to read uploaded file.'));
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/notes/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: base64,
          mimeType,
          fileName: file.name,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data?.notes !== 'string') {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Unable to extract notes from this file.'
        );
      }

      setUploadedFileName(file.name);
      setUploadedKind('multimodal');
      onNotesChange(data.notes);
    } catch (err: unknown) {
      setFileError(
        err instanceof Error ? err.message : 'Unable to extract notes from this file.'
      );
    } finally {
      setIsExtractingFile(false);
    }
  };

  const handleFileRead = (file: File) => {
    setFileError(null);
    const lowerName = file.name.toLowerCase();

    const isImage =
      file.type === 'image/png' ||
      file.type === 'image/jpeg' ||
      file.type === 'image/webp' ||
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.webp');

    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');

    if (isImage || isPdf) {
      if (file.size > 8_000_000) {
        setFileError('Image or PDF files must be under 8 MB.');
        return;
      }
      const inferredMime = isPdf
        ? 'application/pdf'
        : file.type || (lowerName.endsWith('.png') ? 'image/png' : lowerName.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
      extractMultimodalNotes(file, inferredMime);
      return;
    }

    if (file.size > 500_000) {
      setFileError('Text files must be smaller than 500 KB.');
      return;
    }

    const allowedExtensions = ['.txt', '.md', '.markdown', '.csv', '.text'];
    const isTextLike =
      file.type.startsWith('text/') ||
      allowedExtensions.some((ext) => lowerName.endsWith(ext));

    if (!isTextLike) {
      setFileError('Supported formats: .txt, .md, .pdf, .png, .jpg, .webp.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        setFileError('The selected file appears to be empty.');
        return;
      }
      setUploadedFileName(file.name);
      setUploadedKind('text');
      onNotesChange(content);
    };
    reader.onerror = () => {
      setFileError('Unable to read that file. Try pasting your notes directly.');
    };
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileRead(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileRead(file);
    }
  };

  return (
    <section
      id="sample-notes"
      aria-label="Source Notes and Quiz Configuration"
      className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-6"
    >
      {/* Header & File Upload */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              1. Study Notes
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Paste notes, upload a photo of handwritten pages or PDF slides, or pick a sample.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.markdown,.csv,.pdf,.png,.jpg,.jpeg,.webp,text/plain,text/markdown,application/pdf,image/png,image/jpeg,image/webp"
              onChange={handleFileInputChange}
              className="hidden"
              aria-label="Upload text, markdown, PDF, or photo notes"
            />
            <button
              type="button"
              disabled={isExtractingFile}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              {isExtractingFile ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Scanning...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload Notes / Photo / PDF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sample Notes Quick Tabs */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-500">
            Quick sample decks
          </span>
          <div
            role="group"
            aria-label="Sample note decks"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {SAMPLE_NOTES.map((sample) => {
              const isSelected = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setUploadedFileName(null);
                    setUploadedKind(null);
                    setFileError(null);
                    onSelectSample(sample.id);
                  }}
                  className={`flex-1 min-w-fit px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sample.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Textarea Input */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className="flex flex-col gap-2"
      >
        <div className="flex items-center justify-between text-xs text-slate-500 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isExtractingFile ? (
              <span className="inline-flex items-center gap-1.5 text-sky-700 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Extracting structured study notes with AI...</span>
              </span>
            ) : uploadedFileName ? (
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium truncate">
                {uploadedKind === 'multimodal' ? (
                  <ImageIcon className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {uploadedKind === 'multimodal' ? 'Extracted from ' : ''}
                  {uploadedFileName}
                </span>
              </span>
            ) : (
              <span>Paste notes or drop a file (.txt, .md, .pdf, photo)</span>
            )}
          </div>
          <div className="flex items-center gap-2.5 shrink-0 tabular-nums font-mono">
            <span>{wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span>{charCount} chars</span>
            {notes.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setUploadedFileName(null);
                    setUploadedKind(null);
                    setFileError(null);
                    onNotesChange('');
                  }}
                  className="inline-flex items-center gap-1 font-sans text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <Eraser className="w-3 h-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>
        </div>

        <textarea
          value={notes}
          onChange={(e) => {
            setFileError(null);
            onNotesChange(e.target.value);
          }}
          rows={10}
          placeholder="Paste your lecture notes, drop a whiteboard photo or PDF slide deck, or choose a sample topic above..."
          aria-label="Educational notes input"
          className={`w-full rounded-lg border bg-slate-50/70 px-4 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 resize-y min-h-[230px] transition-colors focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 ${
            isDragging ? 'border-sky-600 bg-sky-50/50' : 'border-slate-200'
          }`}
        />

        {fileError && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {fileError}
          </p>
        )}
      </div>

      <hr className="border-slate-200" />

      {/* Quiz Configuration Controls */}
      <div className="flex flex-col gap-4">
        <h3 className="text-base font-semibold text-slate-900">
          2. Quiz Settings
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-600">
              Number of questions
            </label>
            <div
              role="group"
              aria-label="Number of questions"
              className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {QUESTION_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => onQuestionCountChange(count)}
                  className={`py-2 text-xs font-mono font-medium rounded-md transition-colors tabular-nums whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    questionCount === count
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-600">
              Feedback timing
            </label>
            <div
              role="group"
              aria-label="Feedback timing mode"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => onPracticeModeChange('instant')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                  practiceMode === 'instant'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Instant Check
              </button>
              <button
                type="button"
                onClick={() => onPracticeModeChange('exam')}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                  practiceMode === 'exam'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Exam Review
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-slate-600">
            Cognitive difficulty
          </label>
          <div
            role="group"
            aria-label="Quiz difficulty"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {DIFFICULTIES.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => onDifficultyChange(level)}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                  difficulty === level
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="focus-topic" className="text-xs font-medium text-slate-600">
            Focus topic (optional)
          </label>
          <input
            id="focus-topic"
            type="text"
            value={focusTopic}
            onChange={(e) => onFocusTopicChange(e.target.value)}
            placeholder="e.g., Oxidative phosphorylation, TLB misses, or leave blank"
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
          />
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <p className="font-semibold">Unable to generate quiz</p>
          <p className="mt-0.5 text-red-700">{errorMessage}</p>
        </div>
      )}

      <div className="flex flex-col gap-2 pt-1">
        <button
          type="button"
          onClick={onGenerate}
          disabled={!canGenerate}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:bg-slate-200 disabled:text-slate-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-600"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Generating {questionCount} Questions...</span>
            </>
          ) : (
            <>
              <span>Generate Quiz</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
        {trimmed.length > 0 && trimmed.length < 40 && (
          <p className="text-xs text-slate-500 text-center tabular-nums">
            Add {40 - trimmed.length} more characters to enable quiz generation.
          </p>
        )}
      </div>
    </section>
  );
}
