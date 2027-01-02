import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';

import { classNames } from '@/utils/classNames';

import styles from './Button.module.css';
import { Spinner } from './Spinner';

type Look = {
  /** `danger` is for what cannot be undone, such as cancelling a sale. */
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'normal' | 'small';
  fullWidth?: boolean;
};

function getClassName({ variant = 'primary', size = 'normal', fullWidth = false }: Look): string {
  return classNames(
    styles.button,
    styles[variant],
    size === 'small' && styles.small,
    fullWidth && styles.fullWidth,
  );
}

type ButtonProps = Look &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> & {
    children: ReactNode;
    /** Something is being sent. It keeps the focus, but pressing it again does nothing. */
    loading?: boolean;
  };

export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  children,
  onClick,
  'aria-disabled': ariaDisabled,
  ...rest
}: ButtonProps) {
  // Unlike `disabled`, this keeps the focus on the button.
  const inactive = loading || ariaDisabled === true;
  return (
    <button
      type="button"
      {...rest}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      onClick={(event) => {
        if (inactive) event.preventDefault();
        else onClick?.(event);
      }}
      className={getClassName({ variant, size, fullWidth })}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

/** Looks like a button, but opens another page. */
export function ButtonLink({
  variant,
  size,
  fullWidth,
  ...rest
}: Look & Omit<LinkProps, 'className' | 'style'>) {
  return <Link {...rest} className={getClassName({ variant, size, fullWidth })} />;
}
