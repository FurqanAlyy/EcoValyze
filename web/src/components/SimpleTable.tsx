import type { ReactNode } from 'react';

import styles from './DataTable.module.css';

type SimpleTableProps = {
  label: string;
  columns: readonly { header: string; width: string }[];
  /** The first cell of a row is its key, so it must be a unique text. */
  rows: readonly (readonly [string, ...ReactNode[]])[];
};

/** A short table without search or pages. */
export function SimpleTable({ label, columns, rows }: SimpleTableProps) {
  return (
    <table aria-label={label} className={styles.table}>
      <thead>
        <tr>
          {columns.map(({ header, width }) => (
            <th key={header} scope="col" style={{ width }}>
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
                title={typeof cell === 'string' ? cell : undefined}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
