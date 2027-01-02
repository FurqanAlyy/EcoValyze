import { useId, useRef, type ReactNode } from 'react';

import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useOverlay } from '@/hooks/useOverlay';
import { panelBesideWidth } from '@/theme/breakpoints';

import { Icon } from './Icon';
import { getMainElement, getOpenerId } from './pageElements';
import styles from './SidePanel.module.css';

type SidePanelProps = {
  /** Which record is open. With another one, the focus moves into the panel again. */
  recordId: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  /** Covers the page on a wide screen too, where there is no table beside it. */
  alwaysCovers?: boolean;
  /** The buttons at the bottom. */
  footer?: ReactNode;
};

/**
 * One record beside its table. On a wide screen Tab can leave it and reach the table. On a narrow
 * one it covers the table and keeps the focus. Escape closes it on both.
 */
export function SidePanel({
  recordId,
  title,
  subtitle,
  onClose,
  alwaysCovers = false,
  children,
  footer,
}: SidePanelProps) {
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = isWide && !alwaysCovers;
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlay(panel, {
    modal: !isBeside,
    onClose,
    contentKey: recordId,
    getFallback: () => document.getElementById(getOpenerId(recordId)) ?? getMainElement(),
  });
  return (
    <div className={isBeside ? styles.beside : styles.covering}>
      <div
        ref={panel}
        role={isBeside ? 'complementary' : 'dialog'}
        aria-modal={isBeside ? undefined : true}
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.panel}
      >
        <div className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close record" className={styles.close}>
            <Icon name="close" size={24} />
          </button>
        </div>
        <div className={styles.content}>{children}</div>
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </div>
    </div>
  );
}
