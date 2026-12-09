import { ArrowUpRight, Mail, Globe } from 'lucide-react';
import type { PublishedPortfolio } from '../types';
import { PortfolioImage } from './PortfolioImage';

interface PortfolioDocumentProps {
  portfolio: PublishedPortfolio;
  mode?: 'public' | 'draft-preview' | 'live-preview';
}

export function PortfolioDocument({ portfolio, mode = 'public' }: PortfolioDocumentProps) {
  const isDraft = mode === 'draft-preview';

  return (
    <article
      className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-10 lg:p-14 print-reset-surface print:border-0 print:p-0"
      aria-label={`${portfolio.name} portfolio`}
    >
      {/* Header / Identity */}
      <header className="pb-8 border-b border-zinc-200">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <p className="font-mono text-xs text-zinc-500 tracking-tight">
            /u/{portfolio.slug}
          </p>
          {mode !== 'public' && (
            <span className="text-xs font-medium text-zinc-600">
              {isDraft ? 'Draft Preview · Not live until published' : 'Live Published Snapshot'}
            </span>
          )}
        </div>

        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-zinc-950 text-balance">
          {portfolio.name || 'Untitled Freelancer'}
        </h1>

        <p className="mt-4 max-w-2xl text-base sm:text-lg leading-relaxed text-zinc-700">
          {portfolio.bio || 'No bio added yet.'}
        </p>

        {/* Contact Links */}
        {portfolio.contactLinks.length > 0 && (
          <nav
            aria-label="Contact links"
            className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            {portfolio.contactLinks.map((link, index) => {
              const isMailto = link.url.startsWith('mailto:');
              return (
                <a
                  key={`${link.label}-${index}`}
                  href={link.url}
                  target={isMailto ? undefined : '_blank'}
                  rel={isMailto ? undefined : 'noopener noreferrer'}
                  data-print-url="true"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 underline underline-offset-4 decoration-blue-200 hover:decoration-blue-700 transition-colors py-1"
                >
                  {isMailto ? (
                    <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{link.label}</span>
                  {!isMailto && (
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0 no-print" aria-hidden="true" />
                  )}
                </a>
              );
            })}
          </nav>
        )}
      </header>

      {/* Skills Section */}
      <section aria-labelledby="portfolio-skills-heading" className="py-8 border-b border-zinc-200">
        <div className="flex items-baseline justify-between gap-4 mb-5">
          <h2
            id="portfolio-skills-heading"
            className="font-display text-xl font-semibold tracking-tight text-zinc-950"
          >
            Core Skills
          </h2>
          <span className="font-mono text-xs text-zinc-500 tabular-nums">
            {portfolio.skills.length} {portfolio.skills.length === 1 ? 'skill' : 'skills'}
          </span>
        </div>

        {portfolio.skills.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No skills listed yet. Add real technical or design skills in the Profile Editor.
          </p>
        ) : (
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-3">
            {portfolio.skills.map((skill, idx) => (
              <li
                key={`${skill}-${idx}`}
                className="flex items-baseline gap-3 py-1.5 border-b border-zinc-100 text-sm text-zinc-800"
              >
                <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="font-medium">{skill}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Projects Section */}
      <section aria-labelledby="portfolio-projects-heading" className="pt-8">
        <div className="flex items-baseline justify-between gap-4 mb-6">
          <h2
            id="portfolio-projects-heading"
            className="font-display text-xl font-semibold tracking-tight text-zinc-950"
          >
            Selected Project Evidence
          </h2>
          <span className="font-mono text-xs text-zinc-500 tabular-nums">
            {portfolio.projects.length} {portfolio.projects.length === 1 ? 'project' : 'projects'}
          </span>
        </div>

        {portfolio.projects.length === 0 ? (
          <div className="border border-dashed border-zinc-300 rounded-lg p-8 text-center">
            <p className="text-sm text-zinc-600">
              No projects added yet. Add project evidence with summaries and live demo links in the
              Project Editor.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {portfolio.projects.map((project, idx) => (
              <div
                key={project.id}
                className="flex flex-col border border-zinc-200 rounded-xl overflow-hidden bg-zinc-50/40 print-avoid-break print-reset-surface"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-zinc-200 bg-zinc-100">
                  <PortfolioImage
                    src={project.imagePath}
                    alt={`${project.title} preview`}
                    title={project.title}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex flex-col flex-1 p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-lg font-semibold text-zinc-950 tracking-tight">
                      {project.title}
                    </h3>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-700 flex-1">
                    {project.summary}
                  </p>
                  {project.demoUrl && (
                    <div className="mt-4 pt-4 border-t border-zinc-200/80">
                      <a
                        href={project.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-print-url="true"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-900 underline underline-offset-4 decoration-blue-200 hover:decoration-blue-700 transition-colors"
                      >
                        <span>View Project Demo</span>
                        <ArrowUpRight className="w-4 h-4 no-print" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Print-only footer metadata */}
      <footer className="print-only mt-10 pt-4 border-t border-zinc-300 text-xs text-zinc-500">
        Portfolio for {portfolio.name} · Public URL: /u/{portfolio.slug}
        {portfolio.publishedAt ? ` · Published ${portfolio.publishedAt.slice(0, 10)}` : ''}
      </footer>
    </article>
  );
}
