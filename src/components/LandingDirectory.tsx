import { ArrowRight, ArrowUpRight, FileText, Eye, ShieldCheck } from 'lucide-react';
import { HERO_STUDIO_IMAGE, type AuthUser, type PublishedPortfolio } from '../types';
import { PortfolioImage } from './PortfolioImage';

interface LandingDirectoryProps {
  portfolios: PublishedPortfolio[];
  loading: boolean;
  error: string | null;
  user: AuthUser | null;
  onNavigate: (path: string) => void;
}

export function LandingDirectory({
  portfolios,
  loading,
  error,
  user,
  onNavigate,
}: LandingDirectoryProps) {
  return (
    <div className="space-y-16 pb-16">
      {/* Split-Screen Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-4">
        <div className="lg:col-span-6 flex flex-col justify-between py-2">
          <div>
            <p className="text-sm font-medium text-blue-700 mb-3">
              Student &amp; Early-Career Portfolio Studio
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-zinc-950 text-balance leading-[1.08]">
              Turn real skills and project evidence into a public portfolio.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-zinc-600 leading-relaxed max-w-xl">
              Build your profile in a private workspace, refine summaries from your actual work,
              compare draft updates against your live page, and export a clean PDF for applications.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate(user ? '/workspace' : '/auth')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{user ? 'Open My Workspace' : 'Start Building Your Portfolio'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            {portfolios[0] && (
              <button
                type="button"
                onClick={() => onNavigate(`/u/${portfolios[0].slug}`)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-sm font-medium hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View Sample Portfolio</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-72 sm:h-96 lg:h-full min-h-[340px] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-100">
            <PortfolioImage
              src={HERO_STUDIO_IMAGE}
              alt="Student freelancer workspace desk with laptop layout grid and sketchbook"
              title="Student Portfolio Workspace"
              className="w-full h-full"
            />
          </div>
        </div>
      </section>

      {/* Full-Width 3-Column Capability Strip */}
      <section
        aria-label="Workflow capabilities"
        className="grid grid-cols-1 md:grid-cols-3 gap-6 border-y border-zinc-200 py-8"
      >
        <div className="flex items-start gap-3.5">
          <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-950">
              01. Private Owner Workspace
            </h2>
            <p className="mt-1 text-sm text-zinc-600 leading-relaxed">
              Only the signed-in owner can edit profile details, skills, projects, and contact
              links. Unpublished drafts stay hidden.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <Eye className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-950">
              02. Draft vs. Live Preview
            </h2>
            <p className="mt-1 text-sm text-zinc-600 leading-relaxed">
              Review edits side-by-side against your live published snapshot before pushing updates
              to your unique <span className="font-mono text-xs">/u/slug</span> URL.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3.5">
          <FileText className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-950">
              03. Print-Ready PDF Export
            </h2>
            <p className="mt-1 text-sm text-zinc-600 leading-relaxed">
              Every published portfolio includes a one-click Download as PDF button with structured
              page breaks and visible URLs.
            </p>
          </div>
        </div>
      </section>

      {/* Published Student Portfolios Directory */}
      <section aria-labelledby="published-directory-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div>
            <h2
              id="published-directory-heading"
              className="font-display text-2xl font-semibold tracking-tight text-zinc-950"
            >
              Published Portfolios
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Only portfolios marked as published appear in this public directory.
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500 tabular-nums">
            {portfolios.length} published
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="border border-zinc-200 rounded-xl p-6 bg-white animate-pulse space-y-4"
              >
                <div className="h-44 bg-zinc-100 rounded-lg" />
                <div className="h-5 w-40 bg-zinc-100 rounded" />
                <div className="h-4 w-full bg-zinc-100 rounded" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="border border-red-200 bg-red-50 text-red-800 rounded-xl p-5 text-sm"
          >
            {error}
          </div>
        ) : portfolios.length === 0 ? (
          <div className="border border-dashed border-zinc-300 rounded-xl p-10 text-center bg-white">
            <p className="text-sm text-zinc-600">
              No published portfolios yet. Sign in to create and publish the first portfolio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {portfolios.map((item) => {
              const cover = item.projects[0]?.imagePath ?? '';
              return (
                <article
                  key={item.id}
                  className="group border border-zinc-200 bg-white rounded-xl overflow-hidden flex flex-col hover:border-zinc-300 transition-colors"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden border-b border-zinc-200 bg-zinc-100">
                    <PortfolioImage
                      src={cover}
                      alt={`${item.name} featured project`}
                      title={item.name}
                      className="w-full h-full group-hover:scale-[1.01] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-xl font-semibold text-zinc-950 tracking-tight">
                        {item.name}
                      </h3>
                      <span className="font-mono text-xs text-zinc-500 shrink-0">
                        /u/{item.slug}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm text-zinc-600 leading-relaxed line-clamp-2 flex-1">
                      {item.bio}
                    </p>
                    <div className="mt-4 text-xs text-zinc-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{item.skills.slice(0, 4).join(' · ')}</span>
                      {item.skills.length > 4 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>+{item.skills.length - 4} more</span>
                        </>
                      )}
                      <span aria-hidden="true">/</span>
                      <span className="tabular-nums">
                        {item.projects.length}{' '}
                        {item.projects.length === 1 ? 'project' : 'projects'}
                      </span>
                    </div>
                    <div className="mt-5 pt-4 border-t border-zinc-100">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/u/${item.slug}`)}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        <span>Open Public Portfolio</span>
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
