import {
  FileSearch,
  FolderOpen,
  GitCompare,
  LogOut,
  MessageSquareText,
  User as UserIcon,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <FileSearch className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">TruthLens</span>
          </Link>

          {user && (
            <nav className="flex items-center gap-1.5">
              <NavLink to="/" end className={navLinkClass}>
                <FolderOpen className="h-4 w-4" />
                Vault
              </NavLink>
              <NavLink to="/ask" className={navLinkClass}>
                <MessageSquareText className="h-4 w-4" />
                Ask AI
              </NavLink>
              <NavLink to="/compare" className={navLinkClass}>
                <GitCompare className="h-4 w-4" />
                Compare
              </NavLink>
            </nav>
          )}
        </div>

        {user && (
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 text-sm text-slate-300 sm:flex">
              <UserIcon className="h-4 w-4 text-slate-400" />
              <span>{user.name}</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
