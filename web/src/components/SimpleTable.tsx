import type { ReactNode } from 'react';

import { classNames } from '@/utils/classNames';

import styles from './DataTable.module.css';

type SimpleTableProps = {
  label: string;
  columns: readonly {
    header: string;
    width: string;
    align?: 'right' | 'center';
    /** More room before it, such as after a column of numbers. */
    spaced?: boolean;
    /** Only screen readers hear it, such as above a button. */
    hideHeader?: boolean;
  }[];
  /** The first cell of a row is its key, so it must be a unique text, or pass `rowKeys`. */
  rows: readonly (readonly [string, ...ReactNode[]])[];
  rowKeys?: readonly string[];
  /** The last row, such as the totals. */
  footer?: readonly ReactNode[];
  /** Shows the text of the first cell in another way, such as a link. */
  renderFirst?: (text: string) => ReactNode;
  /** Lower rows, as in the panels and settings of the designs. */
  rowHeight?: 40 | 44;
};

/** A short table without search or pages. */
export function SimpleTable({ label, columns, rows, rowKeys, footer, renderFirst, rowHeight }: SimpleTableProps) {
  return (
    <table
      aria-label={label}
      className={classNames(styles.table, rowHeight && styles[`rows${rowHeight}`])}
    >
      <thead>
        <tr>
          {columns.map(({ header, width, align, spaced, hideHeader }) => (
            <th
              key={header}
              scope="col"
              style={{ width }}
              className={classNames(align && styles[align], spaced && styles.spaced)}
            >
              {hideHeader ? <span className="visually-hidden">{header}</span> : header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, rowIndex) => (
          <tr key={rowKeys?.[rowIndex] ?? cells[0]}>
            {cells.map((cell, index) => (
              <td
                key={columns[index]?.header}
                // For text that is cut off.
                className={classNames(
                  getAlignment(columns[index]?.align),
                  columns[index]?.spaced && styles.spaced,
                )}
                title={typeof cell === 'string' ? cell : undefined}
              >
                {index === 0 && renderFirst ? renderFirst(cells[0]) : cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {footer ? (
        <tfoot className={styles.footer}>
          <tr>
            {footer.map((cell, index) => (
              <td
                key={columns[index]?.header}
                className={getAlignment(columns[index]?.align)}
              >
                {cell}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}

function getAlignment(align: 'right' | 'center' | undefined): string | undefined {
  return align && styles[align];
}
