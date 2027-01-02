import styles from './ProgressBar.module.css';

type ProgressBarProps = {
  /** What it measures, such as "34 of 50 smartphones". The page also shows it as text. */
  label: string;
  value: number;
  max?: number;
};

export function ProgressBar({ label, value, max = 100 }: ProgressBarProps) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      className={styles.track}
    >
      <div className={styles.fill} style={{ width: `${share * 100}%` }} />
    </div>
  );
}
