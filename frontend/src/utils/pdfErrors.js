export const MAX_UPLOAD_MB = 5;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
export const MAX_PDF_PAGES = 5;
export const MIN_SELECTABLE_CHARS = 40;

export const PDF_ERROR_MESSAGES = {
  WRONG_FILE_TYPE: {
    title: 'Wrong file type',
    message:
      'Only PDF files (.pdf) are supported. Export your resume as a PDF and try again.',
  },
  EMPTY_FILE: {
    title: 'Empty PDF file',
    message:
      'This file is 0 bytes and has no readable content. Please choose a valid PDF resume.',
  },
  FILE_TOO_LARGE: {
    title: 'File too large',
    message: `This file exceeds the ${MAX_UPLOAD_MB} MB limit. Compress it or export a smaller PDF and try again.`,
  },
  TOO_MANY_PAGES: {
    title: 'Too many pages',
    message: `This PDF exceeds the ${MAX_PDF_PAGES}-page limit. Trim it to ${MAX_PDF_PAGES} pages or fewer and try again.`,
  },
  ENCRYPTED_PDF: {
    title: 'Password-protected PDF',
    message:
      'This PDF is encrypted or locked with a password. Export an unlocked copy and try again.',
  },
  CORRUPT_PDF: {
    title: 'Corrupt or unreadable PDF',
    message:
      'This PDF could not be opened or appears damaged. Try re-exporting it as a standard PDF and upload it again.',
  },
  SCANNED_PDF: {
    title: 'Scanned PDF (no selectable text)',
    message:
      'This PDF contains no selectable text — it looks like a scanned image. OCR is not supported yet, so please upload a text-based PDF exported from Word, Google Docs, or LaTeX.',
  },
  UNKNOWN_PDF_ERROR: {
    title: 'Could not read PDF',
    message:
      'Something went wrong while reading this PDF in your browser. Try re-exporting it as a standard text-based PDF.',
  },
};

export class PdfExtractionError extends Error {
  constructor(code, customMessage) {
    const template = PDF_ERROR_MESSAGES[code] || PDF_ERROR_MESSAGES.UNKNOWN_PDF_ERROR;
    super(customMessage || template.message);
    this.name = 'PdfExtractionError';
    this.code = code;
    this.title = template.title;
  }
}
