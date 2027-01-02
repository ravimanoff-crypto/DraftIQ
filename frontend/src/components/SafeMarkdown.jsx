import { Fragment } from 'react';

const SAFE_LINK_RE = /^https?:\/\//i;

function renderInline(text, keyPrefix = 'in') {
  const tokens = String(text || '').split(
    /(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[A-Za-z0-9%+\-/\s,]{1,20}\])/g
  );

  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!token) return null;

    // Markdown link [label](url) — strictly allow http/https only
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (SAFE_LINK_RE.test(href.trim())) {
        return (
          <a
            key={key}
            href={href.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--color-link)] underline underline-offset-4 font-medium hover:opacity-75 break-words"
          >
            {label}
          </a>
        );
      }
      return <span key={key}>{label}</span>;
    }

    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={key}
          className="rounded-[5px] border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-[0.88em] text-[var(--color-text)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[var(--color-text)]">
          {token.slice(2, -2)}
        </strong>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }

    if (token.startsWith('[') && token.endsWith(']') && token.length > 2) {
      return (
        <span key={key} className="ui-placeholder">
          {token}
        </span>
      );
    }

    return <Fragment key={key}>{token}</Fragment>;
  });
}

/**
 * Pure React Markdown renderer with zero raw HTML injection.
 * Supports headings, fenced code blocks, bullet/ordered lists, bold/italic,
 * inline code, https links, and bracketed metric placeholders ([X%]).
 */
export function SafeMarkdown({ content = '', className = '' }) {
  const raw = String(content || '').replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  const blocks = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', text: codeLines.join('\n') });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    // Bullet list
    if (/^[-*•]\s+/.test(line.trim())) {
      const items = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line.trim())) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'p', text: paraLines.join(' ') });
  }

  return (
    <div className={['space-y-2.5 text-[13px] leading-relaxed text-[var(--color-text)] break-words', className].join(' ')}>
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 font-mono text-[12px] leading-relaxed text-[var(--color-text)]"
            >
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.type === 'heading') {
          const Tag = block.level === 1 ? 'h3' : block.level === 2 ? 'h4' : 'h5';
          return (
            <Tag key={idx} className="font-semibold text-[var(--color-text)] text-[14px] pt-1">
              {renderInline(block.text, `h-${idx}`)}
            </Tag>
          );
        }
        if (block.type === 'ul') {
          return (
            <ul key={idx} className="list-disc list-inside space-y-1 pl-1">
              {block.items.map((item, li) => (
                <li key={li}>{renderInline(item, `ul-${idx}-${li}`)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === 'ol') {
          return (
            <ol key={idx} className="list-decimal list-inside space-y-1 pl-1">
              {block.items.map((item, li) => (
                <li key={li}>{renderInline(item, `ol-${idx}-${li}`)}</li>
              ))}
            </ol>
          );
        }
        return <p key={idx}>{renderInline(block.text, `p-${idx}`)}</p>;
      })}
    </div>
  );
}
