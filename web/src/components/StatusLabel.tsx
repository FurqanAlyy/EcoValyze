import { submissionStatusLabels, type SubmissionStatus } from '@/types/submission';
import { classNames } from '@/utils/classNames';
import { submissionStatusTones, type StatusTone } from '@/utils/statusTones';

import { Icon } from './Icon';
import styles from './StatusLabel.module.css';

type StatusLabelProps = {
  /** Always visible, so colour is never the only signal. */
  label: string;
  tone: StatusTone;
  /** Used at the top of a panel or page, not in tables. */
  icon?: 'check' | 'alert';
};

export function StatusLabel({ label, tone, icon }: StatusLabelProps) {
  return (
    <span className={classNames(styles.label, styles[tone], icon && styles.withIcon)}>
      {icon ? <Icon name={icon} /> : null}
      {label}
    </span>
  );
}

export function SubmissionStatusLabel({ status }: { status: SubmissionStatus }) {
  return (
    <StatusLabel label={submissionStatusLabels[status]} tone={submissionStatusTones[status]} />
  );
}
