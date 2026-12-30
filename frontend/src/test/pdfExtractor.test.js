import { describe, expect, it, vi } from 'vitest';
import { PdfExtractionError, MAX_UPLOAD_BYTES } from '../utils/pdfErrors';
import {
  extractTextFromPdf,
  hasPdfSignature,
  reconstructPageLines,
  validatePdfFileMeta,
} from '../utils/pdfExtractor';

function makePdfFile(content = '%PDF-1.4\n% fictional test payload', name = 'resume.pdf', type = 'application/pdf') {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  const file = new File([bytes], name, { type });
  if (typeof file.arrayBuffer !== 'function') {
    file.arrayBuffer = async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  }
  return file;
}

function makeMockPdfjs({ pages = [], numPages = pages.length, rejectWith = null } = {}) {
  const destroy = vi.fn().mockResolvedValue(undefined);
  const cleanup = vi.fn().mockResolvedValue(undefined);
  const getDocument = vi.fn(() => {
    if (rejectWith) {
      return { promise: Promise.reject(rejectWith), destroy };
    }
    return {
      destroy,
      promise: Promise.resolve({
        numPages,
        cleanup,
        getPage: vi.fn(async (pageNum) => ({
          getTextContent: async () => ({ items: pages[pageNum - 1] || [] }),
          cleanup: vi.fn(),
        })),
      }),
    };
  });
  return {
    lib: { getDocument, GlobalWorkerOptions: {} },
    destroy,
    cleanup,
    getDocument,
  };
}

describe('pdfExtractor', () => {
  it('validates file type, empty size, and > 5 MB limit before parsing', () => {
    expect(validatePdfFileMeta(new File(['hi'], 'notes.txt', { type: 'text/plain' }))?.code).toBe(
      'WRONG_FILE_TYPE'
    );
    expect(validatePdfFileMeta(new File([], 'empty.pdf', { type: 'application/pdf' }))?.code).toBe(
      'EMPTY_FILE'
    );
    expect(
      validatePdfFileMeta(
        new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'huge.pdf', { type: 'application/pdf' })
      )?.code
    ).toBe('FILE_TOO_LARGE');
    expect(validatePdfFileMeta(makePdfFile())).toBeNull();
  });

  it('rejects renamed non-PDF files lacking %PDF- magic bytes', async () => {
    expect(hasPdfSignature(new TextEncoder().encode('plain text'))).toBe(false);
    expect(hasPdfSignature(new TextEncoder().encode('%PDF-1.7\n'))).toBe(true);

    const fakePdf = makePdfFile('definitely not a pdf file', 'fake.pdf', 'application/pdf');
    await expect(
      extractTextFromPdf(fakePdf, { loadPdfjs: async () => makeMockPdfjs().lib })
    ).rejects.toMatchObject({ code: 'WRONG_FILE_TYPE' });
  });

  it('rejects PDFs exceeding 5 pages and still destroys the document handle', async () => {
    const mock = makeMockPdfjs({ numPages: 6 });
    await expect(
      extractTextFromPdf(makePdfFile(), { loadPdfjs: async () => mock.lib })
    ).rejects.toMatchObject({ code: 'TOO_MANY_PAGES' });
    expect(mock.destroy).toHaveBeenCalledTimes(1);
  });

  it('maps encrypted PDF errors cleanly to ENCRYPTED_PDF', async () => {
    const err = new Error('Need password');
    err.name = 'PasswordException';
    const mock = makeMockPdfjs({ rejectWith: err });

    await expect(
      extractTextFromPdf(makePdfFile(), { loadPdfjs: async () => mock.lib })
    ).rejects.toMatchObject({
      name: 'PdfExtractionError',
      code: 'ENCRYPTED_PDF',
    });
  });

  it('maps corrupt PDF errors cleanly to CORRUPT_PDF', async () => {
    const err = new Error('Invalid PDF structure');
    err.name = 'InvalidPDFException';
    const mock = makeMockPdfjs({ rejectWith: err });

    await expect(
      extractTextFromPdf(makePdfFile(), { loadPdfjs: async () => mock.lib })
    ).rejects.toMatchObject({ code: 'CORRUPT_PDF' });
  });

  it('rejects scanned PDFs with no selectable text and explains OCR is not supported yet', async () => {
    const mock = makeMockPdfjs({
      pages: [[{ str: 'Page 1', transform: [1, 0, 0, 1, 50, 700], width: 30 }]],
    });

    try {
      await extractTextFromPdf(makePdfFile(), { loadPdfjs: async () => mock.lib });
      expect.unreachable('Expected SCANNED_PDF error');
    } catch (err) {
      expect(err).toBeInstanceOf(PdfExtractionError);
      expect(err.code).toBe('SCANNED_PDF');
      expect(err.message).toMatch(/OCR is not supported yet/i);
    }
    expect(mock.destroy).toHaveBeenCalledTimes(1);
  });

  it('reconstructs reading-order lines across coordinates and normalizes bullets/artifacts', async () => {
    const lines = reconstructPageLines([
      { str: 'Built', transform: [1, 0, 0, 1, 40, 700], width: 24 },
      { str: 'APIs', transform: [1, 0, 0, 1, 70, 700], width: 20 },
      { str: 'Jane', transform: [1, 0, 0, 1, 40, 750], width: 25 },
      { str: 'Doe', transform: [1, 0, 0, 1, 70, 750], width: 20 },
    ]);
    expect(lines).toEqual(['Jane Doe', 'Built APIs']);

    const mock = makeMockPdfjs({
      pages: [
        [
          { str: 'Alex Patel', transform: [1, 0, 0, 1, 40, 760], width: 60 },
          { str: 'alex.patel@example.com | +91 98765 43210', transform: [1, 0, 0, 1, 40, 740], width: 220 },
          { str: '• Built responsive UI components serving 5,000 users\uFFFD', transform: [1, 0, 0, 1, 40, 700], width: 280 },
        ],
      ],
    });

    const result = await extractTextFromPdf(makePdfFile(), {
      loadPdfjs: async () => mock.lib,
    });

    expect(result.pageCount).toBe(1);
    expect(result.text).toContain('Alex Patel');
    expect(result.text).toContain('- Built responsive UI components serving 5,000 users');
    expect(result.text).not.toContain('\uFFFD');
    expect(result.extractionMetrics.bulletGlyphCount).toBe(1);
    expect(result.extractionMetrics.replacementCharCount).toBe(1);
    expect(mock.destroy).toHaveBeenCalledTimes(1);
  });
});
