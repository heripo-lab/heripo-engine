import type { ProcessingOptions } from '~/lib/validations';

// Re-export ProcessingOptions from validations for convenience
export type { ProcessingOptions } from '~/lib/validations';

/**
 * Form values type for PDF processing form.
 * Used with @tanstack/react-form for form state management.
 * Extends ProcessingOptions with file field.
 */
export interface ProcessingFormValues extends ProcessingOptions {
  file: File | null;
}

/**
 * Default values for the processing form.
 * Model defaults for the demo processing pipeline.
 */
export const DEFAULT_FORM_VALUES: ProcessingFormValues = {
  file: null,
  threadCount: 4,
  // Document type validation
  documentValidationModel: 'openai/gpt-6-luna',
  // PDF language detection for OCR language hints
  languageDetectionModel: 'lmstudio/qwen/qwen4-35b-a3b',
  // Force image PDF pre-conversion
  forceImagePdf: false,
  // Mandatory post-Docling correction.
  // review-assistanceEnabled defaults to false so the heavier automatic
  // correction flow is off by default in the demo UI.
  correction: {
    reviewAssistanceEnabled: false,
    tableCorrectionEnabled: false,
    models: {
      textCorrection: 'lmstudio/qwen/qwen4-35b-a3b',
      textCorrectionFallback: 'google/gemini-3.1-flash-lite',
      pageGate: 'lmstudio/qwen/qwen4-35b-a3b',
      reviewAssistance: 'lmstudio/qwen/qwen4-35b-a3b',
      tableCorrection: 'openai/gpt-6-luna',
      reviewAssistanceTasks: {
        textOcrHanja: 'lmstudio/qwen/qwen4-35b-a3b',
        textIntegrity: 'lmstudio/qwen/qwen4-35b-a3b',
        textRoleFootnote: 'lmstudio/qwen/qwen4-35b-a3b',
        tables: 'openai/gpt-6-luna',
        picturesCaptions: 'lmstudio/qwen/qwen4-35b-a3b',
        layoutBboxOrder: 'lmstudio/qwen/qwen4-35b-a3b',
      },
    },
    concurrency: {
      pages: 10,
      reviewTasks: 6,
      tables: 1,
    },
    outputLanguage: 'ko-KR',
    maxRetries: undefined,
    modelConcurrency: 3,
    workItemTimeoutMs: 1_800_000,
  },
  // LLM Models
  fallbackModel: 'openai/gpt-6-luna',
  validatorModel: 'openai/gpt-6-luna',
  pageRangeParserModel: 'openai/gpt-6-luna',
  tocExtractorModel: 'openai/gpt-6-luna',
  visionTocExtractorModel: 'openai/gpt-6-luna',
  captionParserModel: 'lmstudio/qwen/qwen4-35b-a3b',
  // Batch & Retry
  textCleanerBatchSize: 20,
  captionParserBatchSize: 0,
  captionValidatorBatchSize: 10,
  maxRetries: 3,
  enableFallbackRetry: true,
};
