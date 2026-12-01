import {
  Compass,
  Cpu,
  Flame,
  Gem,
  Layers,
  Leaf,
  Package,
  ShoppingBag,
  Sparkles,
  Watch,
} from 'lucide-react';

interface BrandMarkProps {
  logoType: 'icon' | 'image';
  logoIcon: string;
  logoUrl: string;
  accentColor: string;
  brandName: string;
  size?: 'sm' | 'md' | 'lg';
}

const ICON_MAP = {
  ShoppingBag,
  Gem,
  Cpu,
  Leaf,
  Sparkles,
  Watch,
  Compass,
  Flame,
  Layers,
  Package,
};

export function BrandMark({
  logoType,
  logoIcon,
  logoUrl,
  accentColor,
  brandName,
  size = 'md',
}: BrandMarkProps) {
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-xs'
      : size === 'lg'
        ? 'w-12 h-12 text-lg'
        : 'w-9 h-9 text-sm';

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';

  if (logoType === 'image' && logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`${brandName} logo`}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-lg object-cover border border-black/10 shrink-0`}
      />
    );
  }

  const IconComponent =
    ICON_MAP[logoIcon as keyof typeof ICON_MAP] || ShoppingBag;

  return (
    <span
      className={`${sizeClass} rounded-lg inline-flex items-center justify-center text-white shrink-0`}
      style={{ backgroundColor: accentColor || '#18181B' }}
    >
      <IconComponent className={iconSize} />
    </span>
  );
}
