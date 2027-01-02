import { useId, useRef, type PointerEvent, type Ref } from 'react';

import { signatureSize } from '@/utils/signature';

import styles from './SignaturePad.module.css';
import fieldStyles from './Field.module.css';
import { TextButton } from './TextLink';

type SignaturePadProps = {
  label: string;
  /** The path of an SVG, and "" when nothing is drawn. `isSignature` checks it. */
  value: string;
  error?: string;
  onChange: (path: string) => void;
  ref?: Ref<HTMLDivElement>;
};

/** Long before the limit of `isSignature`. */
const longest = 19_000;

/** Draw with a finger, a pen or the mouse. */
export function SignaturePad({ label, value, error, onChange, ref }: SignaturePadProps) {
  const id = useId();
  const isDrawing = useRef(false);
  /** Newer than `value` while several points arrive before the page is drawn again. */
  const path = useRef(value);
  const { width, height } = signatureSize;

  function add(command: 'M' | 'L', event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = (position: number, size: number, max: number) =>
      Math.min(max, Math.max(0, Math.round((position / (size || max)) * max)));
    const x = scale(event.clientX - box.left, box.width, width);
    const y = scale(event.clientY - box.top, box.height, height);
    if (path.current.endsWith(`${x} ${y}`) || path.current.length > longest) return;
    path.current = `${path.current} ${command}${x} ${y}`.trim();
    onChange(path.current);
  }
  const stop = () => {
    isDrawing.current = false;
  };

  return (
    <div className={fieldStyles.field}>
      <div className={styles.top}>
        <span id={id} className={fieldStyles.label}>
          {label}
        </span>
        {value ? (
          <TextButton
            aria-label="Clear the signature"
            onClick={() => {
              path.current = '';
              onChange('');
            }}
          >
            Clear
          </TextButton>
        ) : null}
      </div>
      <div
        ref={ref}
        role="group"
        aria-labelledby={id}
        aria-describedby={error ? `${id}-error` : undefined}
        tabIndex={-1}
        className={error ? styles.invalid : styles.box}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          isDrawing.current = true;
          // So a line that leaves the box for a moment goes on.
          event.currentTarget.setPointerCapture?.(event.pointerId);
          if (!value) path.current = '';
          add('M', event);
        }}
        onPointerMove={(event) => {
          if (isDrawing.current) add('L', event);
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        <svg
          role="img"
          aria-label={value ? 'Signed' : 'Not signed yet'}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className={styles.lines}
        >
          <path d={value} />
        </svg>
        {value ? null : (
          <span aria-hidden="true" className={styles.hint}>
            Sign here
          </span>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className={fieldStyles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
