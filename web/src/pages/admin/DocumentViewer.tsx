import { useId, useState } from 'react';

import { Tabs } from '@/components/Tabs';
import type { SampleDocument } from '@/types/recycler';

import styles from './RecyclerPage.module.css';

export type ViewedDocument = {
  id: string;
  label: string;
  fileName: string;
  paper: SampleDocument;
};

type DocumentViewerProps = {
  documents: readonly ViewedDocument[];
  value: string;
  onChange: (id: string) => void;
};

const zoomStep = 25;

/** Shows a sample paper, because the mock keeps no files. The real one will show the file. */
export function DocumentViewer({ documents, value, onChange }: DocumentViewerProps) {
  const contentId = useId();
  const [zoom, setZoom] = useState(100);
  const shown = documents.find(({ id }) => id === value) ?? documents[0];
  if (!shown) return null;
  const { fileName, paper } = shown;
  return (
    <section aria-label="Document viewer" className={styles.viewer}>
      <Tabs
        label="Documents"
        tabs={documents}
        value={shown.id}
        onChange={onChange}
        controls={contentId}
      />
      <div className={styles.tools}>
        <span className={styles.file}>{fileName}, page 1 of 1</span>
        <button
          type="button"
          aria-label="Zoom out"
          aria-disabled={zoom <= 75 || undefined}
          onClick={() => setZoom(Math.max(75, zoom - zoomStep))}
          className={styles.zoom}
        >
          −
        </button>
        <span role="status" className={styles.percent}>
          {zoom}%
        </span>
        <button
          type="button"
          aria-label="Zoom in"
          aria-disabled={zoom >= 175 || undefined}
          onClick={() => setZoom(Math.min(175, zoom + zoomStep))}
          className={styles.zoom}
        >
          +
        </button>
      </div>
      {/* It can get the focus, so the arrow keys scroll it. */}
      <div id={contentId} role="tabpanel" tabIndex={0} aria-label={shown.label} className={styles.desk}>
        <article style={{ zoom: zoom / 100 }} className={styles.paper}>
          <span className={styles.caption}>Sample document</span>
          <h3 className={styles.paperTitle}>{paper.title}</h3>
          <dl className={styles.lines}>
            {paper.lines.map(([label, text]) => (
              <div key={label}>
                <dt className={styles.caption}>{label}</dt>
                <dd className={styles.strong}>{text}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.stamp}>
            The uploaded file is not stored in this demo. This page is made from what the company
            wrote.
          </p>
        </article>
      </div>
    </section>
  );
}
