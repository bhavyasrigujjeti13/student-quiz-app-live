import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const quizResponseSchema = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'A concise, descriptive academic title for the generated practice quiz.',
    },
    subject: {
      type: 'string',
      description: 'The academic subject or domain inferred from the notes (e.g., Cellular Biology, Macroeconomics, Operating Systems).',
    },
    summary: {
      type: 'string',
      description: 'A 1-2 sentence synthesis of the core topics covered in the quiz.',
    },
    questions: {
      type: 'array',
      description: 'The generated multiple-choice questions.',
      items: {
        type: 'object',
        properties: {
          question: {
            type: 'string',
            description: 'A clear, unambiguous multiple-choice question stem grounded in the provided notes.',
          },
          options: {
            type: 'array',
            description: 'Exactly 4 distinct answer choices. Do not prefix options with A., B., C., or D.',
            items: {
              type: 'string',
            },
          },
          correctIndex: {
            type: 'integer',
            description: 'Zero-based index (0, 1, 2, or 3) of the single correct option in the options array.',
          },
          hint: {
            type: 'string',
            description: 'A helpful 1-sentence conceptual nudge grounded in the notes that guides reasoning without revealing the answer directly.',
          },
          explanation: {
            type: 'string',
            description: 'Clear 2-3 sentence explanation of why the correct answer is right and why the main distractors are inaccurate, grounded in the notes.',
          },
          sourceExcerpt: {
            type: 'string',
            description: 'A brief, accurate quote or direct paraphrase from the student notes that supports the correct answer.',
          },
          conceptTag: {
            type: 'string',
            description: 'Short 1-3 word concept label tested by this question (e.g., Electron Transport Chain, Yield Curve).',
          },
        },
        required: [
          'question',
          'options',
          'correctIndex',
          'hint',
          'explanation',
          'sourceExcerpt',
          'conceptTag',
        ],
      },
    },
  },
  required: ['title', 'subject', 'summary', 'questions'],
};

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const status = (error as { status?: number })?.status;
      const isRetryable = status === 429 || (status !== undefined && status >= 500);
      if (!isRetryable || attempt === maxRetries) {
        break;
      }
      const delayMs = 700 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; message?: string };
  const rawMessage = err?.message || 'Unexpected error while calling Gemini API.';
  const status = err?.status || 500;

  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    (status === 400 && rawMessage.toLowerCase().includes('api key'))
  ) {
    return {
      status: 403,
      message:
        'Your Gemini API key appears invalid or missing permissions. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached for the Gemini API. Please wait a moment and try again, or check your API quota in Settings > Secrets.',
    };
  }

  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 502,
      message: 'The requested Gemini model endpoint could not be reached. Please try again.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Extract structured educational notes from uploaded whiteboard photos, handwritten pages, or PDFs
  app.post('/api/notes/extract', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { data, mimeType, fileName } = req.body ?? {};
    const supportedImageTypes = ['image/png', 'image/jpeg', 'image/webp'];
    const isImage = typeof mimeType === 'string' && supportedImageTypes.includes(mimeType);
    const isPdf = mimeType === 'application/pdf';

    if (typeof data !== 'string' || data.length < 20 || (!isImage && !isPdf)) {
      res.status(400).json({
        error: 'Please upload a valid PNG, JPG, WebP image or PDF document.',
      });
      return;
    }

    try {
      const contentType = isPdf ? 'document' : 'image';
      const interaction = await generateWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: [
            {
              type: contentType,
              mime_type: mimeType,
              data,
            },
            {
              type: 'text',
              text: [
                `Transcribe and organize all educational content from this ${isPdf ? 'PDF document' : 'image'} (${typeof fileName === 'string' ? fileName : 'study material'}) into clean, well-structured study notes.`,
                'Preserve key definitions, formulas, numbered processes, and relationships faithfully using clean plain text headings and bullet points.',
                'Do not invent facts not present in the source material. Return only the structured study notes text.',
              ].join(' '),
            },
          ],
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        })
      );

      const extractedText = interaction.output_text?.trim();
      if (!extractedText) {
        res.status(502).json({
          error: 'Could not extract readable study notes from that file. Please try a clearer image or PDF.',
        });
        return;
      }

      res.json({ notes: extractedText });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Multimodal note extraction error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Generate structured multiple-choice quiz from educational notes
  app.post('/api/quiz/generate', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const { notes, questionCount, difficulty, focusTopic, missedConcepts } = req.body ?? {};

    if (typeof notes !== 'string' || notes.trim().length < 40) {
      res.status(400).json({
        error: 'Please provide at least 40 characters of educational notes so meaningful questions can be generated.',
      });
      return;
    }

    if (notes.length > 45000) {
      res.status(400).json({
        error: 'Notes exceed the 45,000-character limit. Please trim or split your notes into smaller study sections.',
      });
      return;
    }

    const count = Math.min(12, Math.max(2, Number(questionCount) || 5));
    const allowedDifficulties = ['Foundational', 'Intermediate', 'Exam-Ready'];
    const selectedDifficulty = allowedDifficulties.includes(difficulty)
      ? difficulty
      : 'Intermediate';

    const missedList = Array.isArray(missedConcepts)
      ? missedConcepts.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 8)
      : [];

    let focusClause = 'Cover the most important concepts distributed across the entire set of notes.';
    if (missedList.length > 0) {
      focusClause = `REMEDIATION DRILL: Focus specifically on these missed concepts: ${missedList.join(', ')}. Write fresh, distinct questions from a new angle to reinforce understanding of these weak spots.`;
    } else if (typeof focusTopic === 'string' && focusTopic.trim().length > 0) {
      focusClause = `Prioritize concepts related to: "${focusTopic.trim()}".`;
    }

    const difficultyGuide: Record<string, string> = {
      Foundational:
        'Test core definitions, primary mechanisms, and direct recall clearly stated in the notes.',
      Intermediate:
        'Test conceptual understanding, cause-and-effect relationships, comparisons, and applied comprehension.',
      'Exam-Ready':
        'Test deep synthesis, subtle distinctions, multi-step reasoning, edge cases, and plausible distractors that catch common student misconceptions.',
    };

    const systemInstruction = [
      'You are an expert university educator and assessment designer who transforms student class notes into high-quality multiple-choice practice quizzes.',
      'Every question, option, hint, correct answer, and explanation must be strictly grounded in the provided notes.',
      'Each question must have exactly 4 plausible, mutually exclusive options with exactly 1 unambiguously correct answer.',
      'Vary the position of the correctIndex across 0, 1, 2, and 3 naturally so correct answers are evenly distributed.',
      'Do NOT prefix options with letters like "A)" or "1.". Provide clean option text only.',
      'Write a concise 1-sentence hint that nudges the student toward the relevant mechanism without giving away the exact wording of the correct choice.',
      'Write explanations that clarify why the correct option is right AND briefly address why the most tempting distractor is wrong.',
    ].join(' ');

    const userPrompt = [
      `Generate exactly ${count} multiple-choice questions at the "${selectedDifficulty}" difficulty level.`,
      difficultyGuide[selectedDifficulty],
      focusClause,
      '',
      '--- STUDENT NOTES ---',
      notes.trim(),
      '--- END STUDENT NOTES ---',
    ].join('\n');

    try {
      const interaction = await generateWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: userPrompt,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: quizResponseSchema,
          },
          store: false,
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The AI returned an empty response. Please try generating the quiz again.',
        });
        return;
      }

      let parsed: {
        title?: string;
        subject?: string;
        summary?: string;
        questions?: Array<{
          question?: string;
          options?: string[];
          correctIndex?: number;
          hint?: string;
          explanation?: string;
          sourceExcerpt?: string;
          conceptTag?: string;
        }>;
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          error: 'Could not parse structured quiz output from the model. Please try again.',
        });
        return;
      }

      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        res.status(502).json({
          error: 'No questions were generated from those notes. Try adding more detailed study notes.',
        });
        return;
      }

      const normalizedQuestions = parsed.questions
        .filter(
          (q) =>
            typeof q.question === 'string' &&
            q.question.trim().length > 0 &&
            Array.isArray(q.options) &&
            q.options.length >= 2
        )
        .map((q, index) => {
          const cleanOptions = (q.options || [])
            .slice(0, 4)
            .map((opt) => String(opt).replace(/^[A-Da-d][).:\-]\s+/, '').trim());

          while (cleanOptions.length < 4) {
            cleanOptions.push(`Option ${cleanOptions.length + 1}`);
          }

          const rawIndex = Number(q.correctIndex);
          const safeIndex =
            Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < cleanOptions.length
              ? rawIndex
              : 0;

          return {
            id: `q-${Date.now()}-${index + 1}`,
            question: String(q.question).trim(),
            options: cleanOptions,
            correctIndex: safeIndex,
            hint:
              typeof q.hint === 'string' && q.hint.trim().length > 0
                ? q.hint.trim()
                : 'Think back to the core mechanism or location described in your notes.',
            explanation:
              typeof q.explanation === 'string' && q.explanation.trim().length > 0
                ? q.explanation.trim()
                : 'This option aligns directly with the key facts described in your study notes.',
            sourceExcerpt:
              typeof q.sourceExcerpt === 'string' && q.sourceExcerpt.trim().length > 0
                ? q.sourceExcerpt.trim()
                : '',
            conceptTag:
              typeof q.conceptTag === 'string' && q.conceptTag.trim().length > 0
                ? q.conceptTag.trim()
                : 'Key Concept',
          };
        });

      const wordCount = notes.trim().split(/\s+/).filter(Boolean).length;

      res.json({
        id: `quiz-${Date.now()}`,
        title:
          missedList.length > 0
            ? `Targeted Drill: ${missedList.slice(0, 2).join(' & ')}`
            : typeof parsed.title === 'string' && parsed.title.trim().length > 0
              ? parsed.title.trim()
              : 'Practice Quiz from Notes',
        subject:
          typeof parsed.subject === 'string' && parsed.subject.trim().length > 0
            ? parsed.subject.trim()
            : 'General Study',
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
            ? parsed.summary.trim()
            : 'Practice questions generated directly from your class notes.',
        difficulty: selectedDifficulty,
        createdAt: new Date().toISOString(),
        sourceWordCount: wordCount,
        questions: normalizedQuestions,
      });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Quiz generation error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Contextual follow-up tutor grounded in the question and student's notes
  app.post('/api/quiz/clarify', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const {
      notes,
      question,
      options,
      correctIndex,
      selectedIndex,
      explanation,
      followUpPrompt,
    } = req.body ?? {};

    if (
      typeof question !== 'string' ||
      !Array.isArray(options) ||
      typeof followUpPrompt !== 'string' ||
      followUpPrompt.trim().length < 2
    ) {
      res.status(400).json({ error: 'Missing question context or follow-up question.' });
      return;
    }

    const safeCorrectOption = options[Number(correctIndex)] ?? '';
    const safeSelectedOption =
      selectedIndex !== undefined && selectedIndex !== null
        ? options[Number(selectedIndex)]
        : undefined;

    const promptText = [
      'You are a patient, concise academic tutor helping a student understand a practice quiz question.',
      'Answer in 2 to 4 clear sentences using plain text (no markdown headers). Anchor your explanation to the student notes below.',
      '',
      `Question: ${question}`,
      `Correct answer: ${safeCorrectOption}`,
      safeSelectedOption ? `Student selected: ${safeSelectedOption}` : '',
      explanation ? `Base explanation: ${explanation}` : '',
      typeof notes === 'string' && notes.trim().length > 0
        ? `Student notes excerpt:\n${notes.slice(0, 8000)}`
        : '',
      '',
      `Student follow-up request: ${followUpPrompt.trim()}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await generateWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: promptText,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        })
      );

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Unable to generate clarification right now.' });
        return;
      }

      res.json({ reply });
    } catch (error) {
      const formatted = formatGeminiError(error);
      console.error('Clarification error:', error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FolioQuiz server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
