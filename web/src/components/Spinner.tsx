import styles from './Spinner.module.css';

/** Always beside a text that says what is loading. */
export function Spinner() {
  return <span aria-hidden="true" className={styles.spinner} />;
}
