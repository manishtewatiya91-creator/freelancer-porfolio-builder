import { useEffect, useState } from 'react';
import { ArrowLeft, Download, FileWarning } from 'lucide-react';
import { ApiError, fetchPublicPortfolioBySlug } from '../api';
import type { PublishedPortfolio } from '../types';
import { PortfolioDocument } from './PortfolioDocument';

interface PublicPortfolioPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function PublicPortfolioPage({ slug, onNavigate }: PublicPortfolioPageProps) {
  const [portfolio, setPortfolio] = useState<PublishedPortfolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setError(null);

    fetchPublicPortfolioBySlug(slug)
      .then((data) => {
        if (!active) return;
        setPortfolio(data);
        document.title = `${data.name} — Portfolio`;
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load portfolio.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      document.title = 'Freelancer Portfolio Builder';
    };
  }, [slug]);

  function handleDownloadPdf() {
    if (portfolio) {
      document.title = `${portfolio.name} — Portfolio`;
    }
    window.print();
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-8 space-y-6 animate-pulse">
        <div className="h-10 w-48 bg-zinc-200 rounded" />
        <div className="h-96 bg-white border border-zinc-200 rounded-xl" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center bg-white border border-zinc-200 rounded-xl p-10">
        <FileWarning className="w-9 h-9 text-zinc-500 mx-auto mb-4" aria-hidden="true" />
        <h1 className="font-display text-2xl font-semibold text-zinc-950">
          Portfolio Not Available
        </h1>
        <p className="mt-2.5 text-sm text-zinc-600 leading-relaxed">
          No published portfolio exists at <span className="font-mono">/u/{slug}</span>. It may
          still be an unpublished draft or the URL slug may have changed.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Published Portfolios</span>
        </button>
      </div>
    );
  }

  if (error || !portfolio) {
    return (
      <div
        role="alert"
        className="max-w-xl mx-auto my-12 border border-red-200 bg-red-50 text-red-800 rounded-xl p-6 text-sm"
      >
        {error ?? 'Could not load portfolio.'}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-16 space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-sm font-medium text-zinc-700 hover:text-zinc-950 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All Published Portfolios</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-950 text-white text-sm font-medium hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Download as PDF</span>
        </button>
      </div>

      <PortfolioDocument portfolio={portfolio} mode="public" />
    </div>
  );
}
