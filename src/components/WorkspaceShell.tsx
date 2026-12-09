import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  EyeOff,
  Globe,
  Lock,
  UploadCloud,
} from 'lucide-react';
import {
  fetchWorkspaceState,
  publishWorkspacePortfolio,
  unpublishWorkspacePortfolio,
} from '../api';
import type { AuthUser, WorkspaceStateResponse } from '../types';
import { PreviewPanel } from './PreviewPanel';
import { ProfileEditor } from './ProfileEditor';
import { ProjectEditor } from './ProjectEditor';

export type WorkspaceTab = 'profile' | 'projects' | 'preview';

interface WorkspaceShellProps {
  user: AuthUser;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNavigate: (path: string) => void;
  onDirectoryRefresh: () => void;
}

export function WorkspaceShell({
  user,
  activeTab,
  onSelectTab,
  onNavigate,
  onDirectoryRefresh,
}: WorkspaceShellProps) {
  const [state, setState] = useState<WorkspaceStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchWorkspaceState();
      setState(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  async function handlePublish() {
    setError(null);
    setActionMessage(null);
    setPublishing(true);
    try {
      const next = await publishWorkspacePortfolio();
      setState((prev) => ({
        ...next,
        aiMode: prev?.aiMode ?? next.aiMode ?? 'mock',
      }));
      setActionMessage(
        `Portfolio published live at /u/${next.profile?.publishedSlug ?? next.profile?.slug}.`
      );
      onDirectoryRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish portfolio.');
    } finally {
      setPublishing(false);
    }
  }

  async function handleUnpublish() {
    setError(null);
    setActionMessage(null);
    setPublishing(true);
    try {
      const next = await unpublishWorkspacePortfolio();
      setState((prev) => ({
        ...next,
        aiMode: prev?.aiMode ?? next.aiMode ?? 'mock',
      }));
      setActionMessage('Portfolio unpublished. Its public URL is no longer visible.');
      onDirectoryRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unpublish portfolio.');
    } finally {
      setPublishing(false);
    }
  }

  function handleStateUpdate(updated: WorkspaceStateResponse) {
    setState((prev) => ({
      ...updated,
      aiMode: updated.aiMode ?? prev?.aiMode ?? 'mock',
    }));
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse py-6">
        <div className="h-24 bg-white border border-zinc-200 rounded-xl" />
        <div className="h-96 bg-white border border-zinc-200 rounded-xl" />
      </div>
    );
  }

  const profile = state?.profile ?? null;
  const aiMode = state?.aiMode ?? 'mock';

  return (
    <div className="space-y-6 pb-16">
      {/* Workspace Toolbar */}
      <section
        aria-label="Workspace controls"
        className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-500">
              Private Workspace · Signed in as <span className="font-medium text-zinc-900">{user.name}</span> ({user.email})
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-950">
              {profile?.published ? (
                <>
                  <Globe className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>
                    Published at{' '}
                    <span className="font-mono text-xs">/u/{profile.publishedSlug}</span>
                  </span>
                  {state?.hasUnpublishedChanges && (
                    <span className="text-xs font-normal text-amber-800">
                      · Draft has unpublished edits
                    </span>
                  )}
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
                  <span>
                    {profile
                      ? `Private Draft (/u/${profile.slug} not public yet)`
                      : 'New Workspace · Save profile details to begin'}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {profile?.published && profile.publishedSlug && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate(`/u/${profile.publishedSlug}`)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>View Live Portfolio</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handleUnpublish}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unpublish</span>
                </button>
              </>
            )}

            {profile && (!profile.published || state?.hasUnpublishedChanges) && (
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
                <span>
                  {publishing
                    ? 'Publishing...'
                    : profile.published
                    ? 'Publish Draft Updates'
                    : 'Publish Portfolio'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Workspace Section Tabs */}
        <div
          role="tablist"
          aria-label="Workspace sections"
          className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg w-fit"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => onSelectTab('profile')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Profile Editor
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'projects'}
            onClick={() => onSelectTab('projects')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'projects'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Project Editor ({profile?.projects.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preview'}
            onClick={() => onSelectTab('preview')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            Preview {state?.hasUnpublishedChanges ? '(Draft)' : ''}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {actionMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{actionMessage}</span>
          </div>
        )}
      </section>

      {activeTab === 'profile' && (
        <ProfileEditor
          profile={profile}
          defaultName={user.name}
          aiMode={aiMode}
          onSaved={handleStateUpdate}
        />
      )}

      {activeTab === 'projects' && (
        <ProjectEditor
          profile={profile}
          aiMode={aiMode}
          onUpdated={handleStateUpdate}
          onGoToProfile={() => onSelectTab('profile')}
        />
      )}

      {activeTab === 'preview' && (
        <PreviewPanel
          profile={profile}
          publishedSnapshot={state?.publishedSnapshot ?? null}
          hasUnpublishedChanges={state?.hasUnpublishedChanges ?? false}
          changedFields={state?.changedFields ?? []}
          publishing={publishing}
          onPublish={handlePublish}
          onGoToProfile={() => onSelectTab('profile')}
          onViewPublic={(slug) => onNavigate(`/u/${slug}`)}
        />
      )}
    </div>
  );
}
