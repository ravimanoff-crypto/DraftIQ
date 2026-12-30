import {
  MAX_PDF_PAGES,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MB,
  MIN_SELECTABLE_CHARS,
  PdfExtractionError,
} from './pdfErrors';

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"
const BULLET_GLYPH_RE = /[•▪◦‣●■□▸►❖➤➢]/g;

/**
 * Formats file sizes consistently for non-technical validation messages.
 */
export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Validates file type and byte size before attempting to parse PDF bytes.
 * Returns null if valid, or a PdfExtractionError instance if invalid.
 */
export function validatePdfFileMeta(file) {
  if (!file) {
    return new PdfExtractionError('WRONG_FILE_TYPE');
  }

  const lowerName = String(file.name || '').toLowerCase();
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  if (!isPdf) {
    return new PdfExtractionError('WRONG_FILE_TYPE');
  }

  if (typeof file.size === 'number' && file.size === 0) {
    return new PdfExtractionError('EMPTY_FILE');
  }

  if (typeof file.size === 'number' && file.size > MAX_UPLOAD_BYTES) {
    return new PdfExtractionError(
      'FILE_TOO_LARGE',
      `This file exceeds the ${MAX_UPLOAD_MB} MB limit (${formatFileSize(file.size)}). Reduce its size and try again.`
    );
  }

  return null;
}

/**
 * Verifies the real PDF magic header ("%PDF-") within the first 1024 bytes.
 * Prevents renamed non-PDF files (e.g., notes.txt -> resume.pdf) from passing.
 */
export function hasPdfSignature(bytes) {
  if (!bytes || bytes.length < PDF_SIGNATURE.length) return false;
  const searchLimit = Math.min(bytes.length - PDF_SIGNATURE.length, 1024);
  for (let i = 0; i <= searchLimit; i += 1) {
    let matched = true;
    for (let j = 0; j < PDF_SIGNATURE.length; j += 1) {
      if (bytes[i + j] !== PDF_SIGNATURE[j]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

/**
 * Groups pdfjs-dist textContent items into clean reading-order lines.
 * Clusters items within ~3pt vertically and sorts left-to-right on each line.
 */
export function reconstructPageLines(items = []) {
  const positioned = [];

  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue;
    const text = item.str.replace(/\u00a0/g, ' ');
    if (text.trim().length === 0 && !item.hasEOL) continue;

    const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
    const x = Number.isFinite(transform[4]) ? transform[4] : 0;
    const y = Number.isFinite(transform[5]) ? transform[5] : 0;
    const width = Number.isFinite(item.width) ? item.width : 0;

    positioned.push({ str: text, x, y, width, hasEOL: Boolean(item.hasEOL) });
  }

  if (positioned.length === 0) return [];

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right.
  positioned.sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3) return b.y - a.y;
    return a.x - b.x;
  });

  const rows = [];
  for (const item of positioned) {
    let row = rows[rows.length - 1];
    if (!row || Math.abs(row.y - item.y) > 3) {
      row = { y: item.y, items: [] };
      rows.push(row);
    }
    row.items.push(item);
  }

  return rows
    .map((row) => {
      row.items.sort((a, b) => a.x - b.x);
      let line = '';
      let prevEndX = null;

      for (const item of row.items) {
        const piece = item.str.trim();
        if (!piece) continue;
        if (line.length > 0 && prevEndX !== null) {
          const gap = item.x - prevEndX;
          if (gap > 1.5 && !line.endsWith(' ') && !piece.startsWith(' ')) {
            line += ' ';
          } else if (gap <= 1.5 && !/[.,;:!?)]/.test(piece[0]) && !line.endsWith('-')) {
            // Preserve separation between adjacent PDF text spans when needed.
            if (!line.endsWith(' ') && gap >= 0.4) {
              line += ' ';
            }
          }
        }
        line += piece;
        prevEndX = item.x + item.width;
      }

      return line.replace(/[ \t]+/g, ' ').trim();
    })
    .filter((line) => line.length > 0);
}

/**
 * Counts encoding artifacts and normalizes decorative bullet glyphs without
 * logging or mutating raw source meaning.
 */
function cleanAndMeasureText(rawText) {
  const replacementMatches = rawText.match(/\uFFFD/g);
  const replacementCharCount = replacementMatches ? replacementMatches.length : 0;

  // Exclude normal whitespace (\t, \n, \r) when counting control chars.
  // eslint-disable-next-line no-control-regex
  const controlMatches = rawText.match(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g);
  const controlCharCount = controlMatches ? controlMatches.length : 0;

  const bulletMatches = rawText.match(BULLET_GLYPH_RE);
  const bulletGlyphCount = bulletMatches ? bulletMatches.length : 0;

  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(BULLET_GLYPH_RE, '-')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\uFFFD/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    normalized,
    replacementCharCount,
    controlCharCount,
    bulletGlyphCount,
  };
}

async function defaultLoadPdfjs() {
  const pdfjsLib = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  if (pdfjsLib.GlobalWorkerOptions && workerModule?.default) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
  }
  return pdfjsLib;
}

function mapPdfjsError(err) {
  if (err instanceof PdfExtractionError) return err;

  const name = String(err?.name || '');
  const message = String(err?.message || '').toLowerCase();

  if (name === 'PasswordException' || message.includes('password') || message.includes('encrypted')) {
    return new PdfExtractionError('ENCRYPTED_PDF');
  }

  if (
    name === 'InvalidPDFException' ||
    name === 'FormatError' ||
    name === 'MissingPDFException' ||
    name === 'UnexpectedResponseException' ||
    message.includes('invalid pdf') ||
    message.includes('corrupt')
  ) {
    return new PdfExtractionError('CORRUPT_PDF');
  }

  return new PdfExtractionError('UNKNOWN_PDF_ERROR');
}

/**
 * Extracts text client-side from a PDF File object using pdfjs-dist.
 * Never logs file bytes or extracted resume text.
 *
 * @param {File} file
 * @param {{ loadPdfjs?: () => Promise<any> }} [options]
 */
export async function extractTextFromPdf(file, options = {}) {
  const metaError = validatePdfFileMeta(file);
  if (metaError) {
    throw metaError;
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (bytes.length === 0) {
    throw new PdfExtractionError('EMPTY_FILE');
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    throw new PdfExtractionError(
      'FILE_TOO_LARGE',
      `This file exceeds the ${MAX_UPLOAD_MB} MB limit (${formatFileSize(bytes.length)}). Reduce its size and try again.`
    );
  }
  if (!hasPdfSignature(bytes)) {
    throw new PdfExtractionError('WRONG_FILE_TYPE');
  }

  const loadPdfjs = options.loadPdfjs || defaultLoadPdfjs;
  let loadingTask = null;
  let pdfDocument = null;

  try {
    const pdfjsLib = await loadPdfjs();
    loadingTask = pdfjsLib.getDocument({
      data: bytes,
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
    });

    pdfDocument = await loadingTask.promise;

    const pageCount = Number(pdfDocument.numPages) || 0;
    if (pageCount <= 0) {
      throw new PdfExtractionError('CORRUPT_PDF');
    }
    if (pageCount > MAX_PDF_PAGES) {
      throw new PdfExtractionError(
        'TOO_MANY_PAGES',
        `This PDF has ${pageCount} pages, which exceeds the ${MAX_PDF_PAGES}-page limit. Trim it to ${MAX_PDF_PAGES} pages or fewer and try again.`
      );
    }

    const allLines = [];
    for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
      const page = await pdfDocument.getPage(pageNum);
      const content = await page.getTextContent();
      const pageLines = reconstructPageLines(content?.items || []);
      allLines.push(...pageLines);
      if (typeof page.cleanup === 'function') {
        page.cleanup();
      }
    }

    const rawText = allLines.join('\n');
    const { normalized, replacementCharCount, controlCharCount, bulletGlyphCount } =
      cleanAndMeasureText(rawText);

    const nonWhitespaceChars = normalized.replace(/\s+/g, '').length;
    if (nonWhitespaceChars < MIN_SELECTABLE_CHARS) {
      throw new PdfExtractionError('SCANNED_PDF');
    }

    const lines = normalized
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const words = normalized.split(/\s+/).filter(Boolean);

    return {
      fileName: file.name || 'resume.pdf',
      pageCount,
      wordCount: words.length,
      text: normalized,
      lines,
      extractionMetrics: {
        rawCharCount: rawText.length,
        nonWhitespaceChars,
        replacementCharCount,
        controlCharCount,
        bulletGlyphCount,
        lineCount: lines.length,
      },
    };
  } catch (err) {
    throw mapPdfjsError(err);
  } finally {
    if (pdfDocument && typeof pdfDocument.cleanup === 'function') {
      try {
        await pdfDocument.cleanup();
      } catch {
        // Ignore cleanup errors after extraction completes or fails.
      }
    }
    if (loadingTask && typeof loadingTask.destroy === 'function') {
      try {
        await loadingTask.destroy();
      } catch {
        // Ignore cleanup errors after extraction completes or fails.
      }
    } else if (pdfDocument && typeof pdfDocument.destroy === 'function') {
      try {
        await pdfDocument.destroy();
      } catch {
        // Ignore cleanup errors after extraction completes or fails.
      }
    }
  }
}
