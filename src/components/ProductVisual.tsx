import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

interface ProductVisualProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
  isDark?: boolean;
}

export function ProductVisual({
  src,
  alt,
  title,
  className = '',
  isDark = false,
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 text-center ${
          isDark
            ? 'bg-gradient-to-br from-slate-800 to-slate-900 text-slate-400'
            : 'bg-gradient-to-br from-stone-100 to-stone-200 text-stone-500'
        } ${className}`}
      >
        <Package className="w-8 h-8 mb-2 opacity-60" />
        <span className="text-xs font-medium line-clamp-2 max-w-[160px]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
