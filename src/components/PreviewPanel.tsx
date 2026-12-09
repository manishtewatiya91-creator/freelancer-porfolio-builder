import { useState } from 'react';
import { Globe, Lock, UploadCloud } from 'lucide-react';
import type { PublishedPortfolio, WorkspacePortfolio } from '../types';
import { PortfolioDocument } from './PortfolioDocument';

interface PreviewPanelProps {
  profile: WorkspacePortfolio | null;
  publishedSnapshot: PublishedPortfolio | null;
  hasUnpublishedChanges: boolean;
  changedFields: string[];
  publishing: boolean;
  onPublish: () => void;
  onGoToProfile: () => void;
  onViewPublic: (slug: string) => void;
}

export function PreviewPanel({
  profile,
  publishedSnapshot,
  hasUnpublishedChanges,
  changedFields,
  publishing,
  onPublish,
  onGoToProfile,
  onViewPublic,
}: PreviewPanelProps) {
  const [viewMode, setViewMode] = useState<'draft' | 'published'>('draft');

  if (!profile) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center max-w-xl mx-auto">
        <h2 className="font-display text-xl font-semibold text-zinc-950">
          Nothing to preview yet
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          Save your profile in the Profile Editor to preview how your public portfolio will look.
        </p>
        <button
          type="button"
          onClick={onGoToProfile}
          className="mt-6 px-5 py-2.5 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 cursor-pointer"
        >
          Open Profile Editor
        </button>
      </div>
    );
  }

  const showingLive = viewMode === 'published' && publishedSnapshot !== null;
  const activePortfolio: PublishedPortfolio = showingLive ? publishedSnapshot : profile;

  return (
    <div className="space-y-6">
      {/* Draft vs Published Clarity Bar */}
      <section
        aria-label="Draft versus published status"
        className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
            {profile.published ? (
              <Globe className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 text-zinc-600 shrink-0" aria-hidden="true" />
            )}
            <span>
              {!profile.published
                ? 'Unpublished Draft Only'
                : hasUnpublishedChanges
                ? 'Published Portfolio Has Unpublished Draft Changes'
                : 'Live Public Portfolio Matches Your Latest Draft'}
            </span>
          </div>

          <p className="text-sm text-zinc-600">
            {!profile.published
              ? `Visitors cannot see /u/${profile.slug} yet. Publish when you are ready to make this portfolio public.`
              : hasUnpublishedChanges
              ? `Pending draft differences from live (/u/${publishedSnapshot?.slug ?? profile.slug}): ${changedFields.join(', ')}.`
              : `Public visitors see this exact version at /u/${profile.publishedSlug ?? profile.slug}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {publishedSnapshot && (
            <div
              role="group"
              aria-label="Compare draft and live versions"
              className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setViewMode('draft')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'draft'
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Draft Changes
              </button>
              <button
                type="button"
                onClick={() => setViewMode('published')}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === 'published'
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                Live Published
              </button>
            </div>
          )}

          {hasUnpublishedChanges && (
            <button
              type="button"
              disabled={publishing}
              onClick={onPublish}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

          {profile.published && profile.publishedSlug && (
            <button
              type="button"
              onClick={() => onViewPublic(profile.publishedSlug!)}
              className="px-4 py-2.5 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Live URL
            </button>
          )}
        </div>
      </section>

      <PortfolioDocument
        portfolio={activePortfolio}
        mode={showingLive ? 'live-preview' : 'draft-preview'}
      />
    </div>
  );
}
