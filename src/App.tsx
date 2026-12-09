import { useCallback, useEffect, useState } from 'react';
import {
  fetchCurrentUser,
  fetchPublishedPortfolios,
  logoutUser,
} from './api';
import { AuthView } from './components/AuthView';
import { LandingDirectory } from './components/LandingDirectory';
import { PublicPortfolioPage } from './components/PublicPortfolioPage';
import { WorkspaceShell, type WorkspaceTab } from './components/WorkspaceShell';
import type { AuthUser, PublishedPortfolio } from './types';

function parseRoute(pathname: string):
  | { view: 'directory' }
  | { view: 'auth' }
  | { view: 'workspace'; tab: WorkspaceTab }
  | { view: 'public'; slug: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { view: 'directory' };
  if (clean === '/auth' || clean === '/login') return { view: 'auth' };
  if (clean === '/workspace' || clean === '/workspace/profile') {
    return { view: 'workspace', tab: 'profile' };
  }
  if (clean === '/workspace/projects') {
    return { view: 'workspace', tab: 'projects' };
  }
  if (clean === '/workspace/preview') {
    return { view: 'workspace', tab: 'preview' };
  }
  if (clean.startsWith('/u/')) {
    const slug = decodeURIComponent(clean.slice(3)).trim();
    if (slug) return { view: 'public', slug };
  }
  return { view: 'directory' };
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [portfolios, setPortfolios] = useState<PublishedPortfolio[]>([]);
  const [dirLoading, setDirLoading] = useState(true);
  const [dirError, setDirError] = useState<string | null>(null);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
    } else {
      setPathname(nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const loadDirectory = useCallback(async () => {
    setDirLoading(true);
    setDirError(null);
    try {
      const list = await fetchPublishedPortfolios();
      setPortfolios(list);
    } catch (err) {
      setDirError(
        err instanceof Error ? err.message : 'Unable to load published portfolios.'
      );
    } finally {
      setDirLoading(false);
    }
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    fetchCurrentUser()
      .then((res) => {
        setUser(res ? res.user : null);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setAuthChecked(true);
      });
    loadDirectory();
  }, [loadDirectory]);

  async function handleSignOut() {
    await logoutUser();
    setUser(null);
    navigate('/');
  }

  const route = parseRoute(pathname);

  const workspaceNavClick = (tab: WorkspaceTab) => {
    const targetPath =
      tab === 'profile'
        ? '/workspace/profile'
        : tab === 'projects'
        ? '/workspace/projects'
        : '/workspace/preview';
    if (!user) {
      navigate('/auth');
    } else {
      navigate(targetPath);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] text-zinc-950">
      {/* 3-Zone Top Bar Contract (hidden when printing PDF) */}
      <header className="no-print border-b border-zinc-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
          >
            Portfolio Builder
          </a>

          {/* Zone 2: Concise single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
          >
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className={`hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'directory'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-blue-700 decoration-2'
                  : ''
              }`}
            >
              Showcase
            </a>
            <a
              href="/workspace/profile"
              onClick={(e) => {
                e.preventDefault();
                workspaceNavClick('profile');
              }}
              className={`hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'workspace' && route.tab === 'profile'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-blue-700 decoration-2'
                  : ''
              }`}
            >
              Profile
            </a>
            <a
              href="/workspace/projects"
              onClick={(e) => {
                e.preventDefault();
                workspaceNavClick('projects');
              }}
              className={`hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'workspace' && route.tab === 'projects'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-blue-700 decoration-2'
                  : ''
              }`}
            >
              Projects
            </a>
            <a
              href="/workspace/preview"
              onClick={(e) => {
                e.preventDefault();
                workspaceNavClick('preview');
              }}
              className={`hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0 ${
                route.view === 'workspace' && route.tab === 'preview'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-blue-700 decoration-2'
                  : ''
              }`}
            >
              Preview
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {!user ? (
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="px-4 py-2 rounded-lg bg-zinc-950 text-white text-xs sm:text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            ) : route.view === 'workspace' ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-4 py-2 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-xs sm:text-sm font-medium hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/workspace/profile')}
                className="px-4 py-2 rounded-lg bg-zinc-950 text-white text-xs sm:text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Workspace
              </button>
            )}
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-zinc-100 px-4 py-2 flex items-center gap-5 overflow-x-auto text-xs font-medium text-zinc-600"
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="whitespace-nowrap shrink-0 py-1 text-zinc-900"
          >
            Showcase
          </a>
          <a
            href="/workspace/profile"
            onClick={(e) => {
              e.preventDefault();
              workspaceNavClick('profile');
            }}
            className="whitespace-nowrap shrink-0 py-1"
          >
            Profile
          </a>
          <a
            href="/workspace/projects"
            onClick={(e) => {
              e.preventDefault();
              workspaceNavClick('projects');
            }}
            className="whitespace-nowrap shrink-0 py-1"
          >
            Projects
          </a>
          <a
            href="/workspace/preview"
            onClick={(e) => {
              e.preventDefault();
              workspaceNavClick('preview');
            }}
            className="whitespace-nowrap shrink-0 py-1"
          >
            Preview
          </a>
        </nav>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {route.view === 'directory' && (
          <LandingDirectory
            portfolios={portfolios}
            loading={dirLoading}
            error={dirError}
            user={user}
            onNavigate={navigate}
          />
        )}

        {route.view === 'auth' && (
          <AuthView
            onSuccess={(signedInUser) => {
              setUser(signedInUser);
              navigate('/workspace/profile');
            }}
            onCancel={() => navigate('/')}
          />
        )}

        {route.view === 'workspace' && (
          <>
            {!authChecked ? (
              <div className="py-12 text-center text-sm text-zinc-500">
                Checking session...
              </div>
            ) : !user ? (
              <AuthView
                onSuccess={(signedInUser) => {
                  setUser(signedInUser);
                  navigate('/workspace/profile');
                }}
                onCancel={() => navigate('/')}
              />
            ) : (
              <WorkspaceShell
                user={user}
                activeTab={route.tab}
                onSelectTab={(tab) => workspaceNavClick(tab)}
                onNavigate={navigate}
                onDirectoryRefresh={loadDirectory}
              />
            )}
          </>
        )}

        {route.view === 'public' && (
          <PublicPortfolioPage slug={route.slug} onNavigate={navigate} />
        )}
      </main>

      <footer className="no-print border-t border-zinc-200 bg-white mt-auto">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <span>Freelancer Portfolio Builder · Built for students &amp; early-career creatives</span>
          <div className="flex items-center gap-5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="hover:text-zinc-900"
            >
              Published Showcase
            </a>
            <a
              href="/workspace/profile"
              onClick={(e) => {
                e.preventDefault();
                workspaceNavClick('profile');
              }}
              className="hover:text-zinc-900"
            >
              Private Workspace
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
