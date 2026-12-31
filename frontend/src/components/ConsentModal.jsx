import { Shield } from 'lucide-react';
import { BRAND_NAME } from '../config/brand';
import { Button } from './Button';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

/**
 * Explicit first-run consent dialog displayed before sending extracted resume
 * text directly from the user's browser to Google's Gemini API.
 */
export function ConsentModal({ open, onCancel, onConfirm }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      maxWidth="max-w-lg"
      title="Send resume text to Google Gemini?"
      description="Your explicit consent is required before the first AI analysis."
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={onConfirm}>
            I understand, continue
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-[var(--color-text-muted)] leading-relaxed">
        <div className="flex items-center gap-2">
          <StatusBadge variant="info" icon={Shield}>
            Direct browser request
          </StatusBadge>
        </div>

        <ul className="space-y-2 list-disc list-inside text-[var(--color-text)]">
          <li>
            Only the <strong className="font-semibold">extracted resume text</strong> is sent
            (never the original PDF file).
          </li>
          <li>
            Requests go directly from your browser to{' '}
            <strong className="font-semibold">Google&rsquo;s Gemini API</strong> using your own
            API key.
          </li>
          <li>
            {BRAND_NAME} has no server and does not store, log, or put your resume text or key in any
            URL.
          </li>
          <li>
            Your numeric <strong className="font-semibold">Resume quality score</strong> is
            always calculated locally in JavaScript, not by Gemini.
          </li>
        </ul>

        <p className="text-xs">
          You can revoke this consent anytime under <strong>Settings &rarr; Clear data</strong>.
        </p>
      </div>
    </Modal>
  );
}
