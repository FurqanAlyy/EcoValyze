import { useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

import type { User } from '@/types/auth';

import { Icon } from './Icon';
import { Logo } from './Logo';
import { getMenu, roleLabels } from './menus';
import styles from './Sidebar.module.css';

type SidebarProps = { user: User; onLogOut: () => void };

/** The menu of the admin or the recycler, with the account at the bottom. */
export function Sidebar({ user, onLogOut }: SidebarProps) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Main" className={styles.sidebar}>
      <div className={styles.logo}>
        <Logo />
      </div>
      {getMenu(user).map(({ title, items }) => (
        <div key={title ?? 'first'}>
          {title ? <h2 className={styles.groupTitle}>{title}</h2> : null}
          <ul>
            {items.map(({ label, icon, path, alsoFor }) => {
              const content = (
                <>
                  <Icon name={icon} />
                  {label}
                </>
              );
              return (
                <li key={path}>
                  {alsoFor && pathname.startsWith(`${alsoFor}/`) ? (
                    <Link to={path} aria-current="page" className={styles.item}>
                      {content}
                    </Link>
                  ) : (
                    <NavLink to={path} className={styles.item}>
                      {content}
                    </NavLink>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <AccountMenu user={user} onLogOut={onLogOut} />
    </nav>
  );
}

function AccountMenu({ user, onLogOut }: SidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const words = user.fullName.trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words.at(-1) : undefined]
    .map((word) => word?.charAt(0).toUpperCase())
    .join('');
  return (
    // Escape and leaving it close the menu. Both come from the buttons inside.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className={styles.account}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return;
        // Otherwise an open side panel would close too.
        event.preventDefault();
        setIsOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      {/* Before the menu, so that Tab goes from the button into the menu. */}
      <button
        ref={button}
        type="button"
        aria-label={`Account menu, ${user.fullName}`}
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen(!isOpen)}
        className={styles.accountButton}
      >
        <span aria-hidden="true" className={styles.initials}>
          {initials}
        </span>
        <span className={styles.names}>
          <span className={styles.name}>{user.fullName}</span>
          <span className={styles.role}>{roleLabels[user.role]}</span>
        </span>
        <span className={styles.arrows}>
          <Icon name="upDown" />
        </span>
      </button>
      {isOpen ? (
        <div id={menuId} className={styles.menu}>
          <span className={styles.names}>
            <span className={styles.name}>{user.fullName}</span>
            <span className={styles.role}>{user.company?.name ?? roleLabels[user.role]}</span>
          </span>
          <button
            type="button"
            // Keeps the focus inside while the mouse is pressed, so the click arrives.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onLogOut}
            className={styles.logOut}
          >
            <Icon name="logOut" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
