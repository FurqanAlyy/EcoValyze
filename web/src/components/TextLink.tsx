import type { ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';

import { classNames } from '@/utils/classNames';

import styles from './TextLink.module.css';

type Look = { look?: 'underlined' | 'accent' };

/** Opens another page. */
export function TextLink({
  look = 'underlined',
  ...rest
}: Look & Omit<LinkProps, 'className' | 'style'>) {
  return <Link {...rest} className={classNames(styles.link, styles[look])} />;
}

/** Looks like a link, but does something on this page. */
export function TextButton({
  look = 'underlined',
  ...rest
}: Look & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'>) {
  return <button type="button" {...rest} className={classNames(styles.link, styles[look])} />;
}
