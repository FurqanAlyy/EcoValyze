import styles from './Logo.module.css';

/** Copied exactly from the designs: 28px in the sidebar and 32px on the log in pages. */
export function Logo({ size = 28 }: { size?: 28 | 32 }) {
  return (
    <div className={styles.logo}>
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 96 96"
        className={size === 32 ? styles.large : styles.small}
      >
        <path
          d="M74.5 57V20A11.5 11.5 0 0 0 63 8.5H33A11.5 11.5 0 0 0 21.5 20V76A11.5 11.5 0 0 0 33 87.5H44"
          fill="none"
          stroke="var(--text)"
          strokeWidth="9"
          strokeLinejoin="round"
        />
        <path
          d="M54 64H76A3 3 0 0 1 79 67V76A16 16 0 0 1 63 92H54A3 3 0 0 1 51 89V67A3 3 0 0 1 54 64Z"
          fill="var(--accent)"
        />
      </svg>
      <span>EcoValyze</span>
    </div>
  );
}
