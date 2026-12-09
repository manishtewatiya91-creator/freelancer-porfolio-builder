import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface PortfolioImageProps {
  src: string;
  alt: string;
  title?: string;
  className?: string;
}

export function PortfolioImage({ src, alt, title, className = '' }: PortfolioImageProps) {
  const [failed, setFailed] = useState(false);
  const trimmed = src.trim();

  if (!trimmed || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-zinc-100 border border-zinc-200 text-zinc-500 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 mb-2 text-zinc-400" aria-hidden="true" />
        <span className="text-xs font-medium text-zinc-600 line-clamp-2 max-w-[22ch]">
          {title || alt || 'Project preview'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={trimmed}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-zinc-100 ${className}`}
    />
  );
}
