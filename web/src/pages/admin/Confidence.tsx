import styles from './SubmissionsPage.module.css';

/** Below this a person looks at the device. */
const sure = 80;

export function Confidence({ value }: { value: number | undefined }) {
  if (value === undefined) return <span className={styles.quiet}>No answer</span>;
  return (
    <span className={value < sure ? styles.unsure : undefined}>
      {value}%{value < sure ? <span className="visually-hidden">, not sure</span> : null}
    </span>
  );
}
