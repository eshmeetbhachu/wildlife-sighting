import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/auth-context';
import type { CurrentUser } from '../types';
import { Avatar } from './ui/Avatar';

export function UserMenu({ user }: { user: CurrentUser }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // close when clicking outside the menu or pressing escape
  useEffect(() => {
    if (!open) return;

    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate('/');
  }

  const itemClass = 'block w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent-soft';

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-accent-soft"
      >
        <Avatar username={user.username} />
        <span className="hidden sm:inline">@{user.username}</span>
        <svg viewBox="0 0 20 20" className="size-4 text-muted" fill="currentColor" aria-hidden>
          <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-44 rounded-xl border border-line bg-surface p-1 shadow-lg"
        >
          <Link to="/profile" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
            Profile
          </Link>
          <Link
            to="/leaderboard"
            role="menuitem"
            className={`${itemClass} sm:hidden`}
            onClick={() => setOpen(false)}
          >
            Leaderboard
          </Link>
          <Link to="/about" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
            About
          </Link>
          {user.role === 'admin' && (
            <Link
              to="/admin/reports"
              role="menuitem"
              className={itemClass}
              onClick={() => setOpen(false)}
            >
              Reports
            </Link>
          )}
          <button role="menuitem" className={itemClass} onClick={handleLogout}>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
