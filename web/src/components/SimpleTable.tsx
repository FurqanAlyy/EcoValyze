import type { ReactNode } from 'react';

import { classNames } from '@/utils/classNames';

import styles from './DataTable.module.css';

type SimpleTableProps = {
  label: string;
  columns: readonly { header: string; width: string; align?: 'right' }[];
  /** The first cell of a row is its key, so it must be a unique text. */
  rows: readonly (readonly [string, ...ReactNode[]])[];
  /** The last row, such as the totals. */
  footer?: readonly ReactNode[];
};

/** A short table without search or pages. */
export function SimpleTable({ label, columns, rows, footer }: SimpleTableProps) {
  return (
    <table aria-label={label} className={styles.table}>
      <thead>
        <tr>
          {columns.map(({ header, width, align }) => (
            <th
              key={header}
              scope="col"
              style={{ width }}
              className={classNames(align && styles.right)}
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells) => (
          <tr key={cells[0]}>
            {cells.map((cell, index) => (
              <td
                key={columns[index]?.header}
                // For text that is cut off.
                className={classNames(columns[index]?.align && styles.right)}
                title={typeof cell === 'string' ? cell : undefined}
              >
                {cell}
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
                className={classNames(columns[index]?.align && styles.right)}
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
