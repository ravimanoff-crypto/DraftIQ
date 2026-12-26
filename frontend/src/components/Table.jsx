import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { EmptyState } from './EmptyState';

export function Table({
  columns = [],
  rows = [],
  rowKey = 'id',
  caption,
  emptyTitle = 'No matching items',
  emptyDescription = 'Try adjusting your search or filter.',
  initialSortKey = null,
  initialSortDir = 'asc',
  className = '',
}) {
  const [sortKey, setSortKey] = useState(initialSortKey);
  const [sortDir, setSortDir] = useState(initialSortDir);

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    const getVal = col?.sortValue || ((r) => r[sortKey]);

    return [...rows].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av === bv) return 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av ?? '').localeCompare(String(bv ?? ''))
        : String(bv ?? '').localeCompare(String(av ?? ''));
    });
  }, [rows, columns, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        className={className}
      />
    );
  }

  return (
    <div
      className={[
        'w-full overflow-x-auto rounded-[16px] border border-[var(--color-border)] bg-[var(--color-surface-elevated)]',
        className,
      ].join(' ')}
    >
      <table className="w-full border-collapse text-left text-sm min-w-[540px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
            {columns.map((col) => {
              const isSorted = sortKey === col.key;
              return (
                <th
                  key={col.key}
                  scope="col"
                  aria-sort={
                    isSorted
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className={[
                    'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] whitespace-nowrap',
                    col.align === 'right' ? 'text-right' : '',
                  ].join(' ')}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1.5 text-inherit uppercase tracking-wide hover:text-[var(--color-text)] cursor-pointer"
                    >
                      <span>{col.header}</span>
                      {isSorted ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((row, idx) => (
            <tr
              key={typeof rowKey === 'function' ? rowKey(row, idx) : row[rowKey] ?? idx}
              className="border-b last:border-b-0 border-[var(--color-border)] hover:bg-[var(--color-hover)] transition-colors duration-150"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={[
                    'px-4 py-3.5 text-[var(--color-text)] align-middle',
                    col.numeric ? 'tabular-nums' : '',
                    col.align === 'right' ? 'text-right' : '',
                  ].join(' ')}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
