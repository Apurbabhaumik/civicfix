import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dashboardPathForRole } from '../routes/ProtectedRoute';
import Button from './Button';

export default function SiteHeader() {
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <header className="border-b border-line bg-paper-raised/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-teal font-display text-base text-paper">C</span>
          <span className="font-display text-lg tracking-tight text-ink">CivicFix AI</span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-ink-soft md:flex">
          <a href="/#how-it-works" className="hover:text-ink">How it works</a>
          <a href="/#impact" className="hover:text-ink">Impact</a>
          <Link to="/report" className="hover:text-ink">Report an issue</Link>
        </nav>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link to={dashboardPathForRole(user.role)} className="hidden text-sm font-medium text-ink-soft hover:text-ink sm:inline">
                {user.name.split(' ')[0]}'s dashboard
              </Link>
              <Button variant="outline" onClick={logout} className="!py-2">Log out</Button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-ink-soft hover:text-ink">Log in</Link>
              <Link to="/register">
                <Button className="!py-2">Report an issue</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
