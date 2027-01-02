import { classNames } from '@/utils/classNames';
import { getPasswordRules } from '@/utils/validation';

import styles from './PasswordChecklist.module.css';

export function PasswordChecklist({ password }: { password: string }) {
  return (
    <ul aria-label="Password rules" className={styles.rules}>
      {getPasswordRules(password).map(({ label, met }) => (
        <li key={label} className={styles.rule}>
          <span>{label}</span>
          <span className={classNames(styles.state, met && styles.met)}>
            {met ? 'Met' : 'Not yet'}
          </span>
        </li>
      ))}
    </ul>
  );
}
