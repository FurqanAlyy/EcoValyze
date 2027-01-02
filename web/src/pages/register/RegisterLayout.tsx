import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';

import { addresses } from '@/auth/access';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';
import { TextLink } from '@/components/TextLink';
import { useUnsavedWarning } from '@/hooks/useUnsavedWarning';
import { useUploads } from '@/hooks/useUploads';

import { emptyCompany, emptyContact, type FieldErrors } from './answers';
import styles from './Register.module.css';
import { RegistrationContext } from './RegistrationContext';
import { steps } from './steps';

const isRegistration = (pathname: string) => steps.some(({ address }) => address === pathname);

/** Keeps the answers while the user moves between the steps. They are only in memory. */
export function RegisterLayout() {
  const { pathname } = useLocation();
  const [id] = useState(() => crypto.randomUUID());
  const [company, setCompany] = useState(emptyCompany);
  const [contact, setContact] = useState(emptyContact);
  const [reached, setReached] = useState(1);
  const [errors, setErrors] = useState<FieldErrors>({});
  const uploads = useUploads();

  const isUnsaved =
    uploads.hasAny ||
    [...Object.values(company), ...Object.values(contact)].some((value) => value.length > 0);
  const blocker = useUnsavedWarning(isUnsaved, isRegistration);

  const current = steps.findIndex(({ address }) => address === pathname);
  // After a refresh or from a link, the earlier answers are missing.
  if (current >= reached) return <Navigate to={addresses.register} replace />;
  return (
    <RegistrationContext
      value={{
        id,
        company,
        setCompany,
        contact,
        setContact,
        uploads,
        reached,
        setReached,
        errors,
        setErrors,
      }}
    >
      <div className={styles.layout}>
        <nav aria-label="Registration steps" className={styles.nav}>
          <div className={styles.logo}>
            <Logo />
          </div>
          <div>
            <p className={styles.navTitle}>Register your company</p>
            <ol>
              {steps.map(({ label, address }, index) => (
                <li key={address}>
                  {index < current ? (
                    <Link to={address} aria-label={`${label}, done`} className={styles.step}>
                      <span className={styles.mark}>
                        <Icon name="check" />
                      </span>
                      {label}
                    </Link>
                  ) : (
                    <div
                      aria-current={index === current ? 'step' : undefined}
                      className={styles.step}
                    >
                      <span aria-hidden="true" className={styles.mark}>
                        {index + 1}
                      </span>
                      {label}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
          <div className={styles.registered}>
            <span>Already registered?</span>
            <TextLink to={addresses.logIn} look="accent">
              Log in
            </TextLink>
          </div>
        </nav>
        {/* A new step starts at the top, with its own fields. */}
        <Outlet key={pathname} />
      </div>
      {blocker.state === 'blocked' ? (
        <ConfirmDialog
          title="Leave registration?"
          text="Your company is not registered yet. Your answers and documents will be lost."
          cancelLabel="Stay"
          confirmLabel="Leave"
          onClose={blocker.reset}
          onConfirm={blocker.proceed}
        />
      ) : null}
    </RegistrationContext>
  );
}
