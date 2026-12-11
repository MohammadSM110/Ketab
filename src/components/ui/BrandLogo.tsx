import React, { useState } from 'react';
import { Library } from 'lucide-react';

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

interface BrandLogoProps {
  size?: BrandLogoSize;
  className?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<BrandLogoSize, { container: string; icon: string }> = {
  xs: { container: 'w-8 h-8 rounded-[10px]', icon: 'w-4 h-4' },
  sm: { container: 'w-9 h-9 rounded-[11px]', icon: 'w-[18px] h-[18px]' },
  md: { container: 'w-11 h-11 rounded-[14px]', icon: 'w-5 h-5' },
  lg: { container: 'w-12 h-12 rounded-[16px]', icon: 'w-6 h-6' },
  xl: { container: 'w-14 h-14 rounded-2xl', icon: 'w-7 h-7' },
  '2xl': { container: 'w-24 h-24 rounded-[28px]', icon: 'w-11 h-11' },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  className = '',
  alt = 'LibRoom · لایبروم',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const spec = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 bg-[#26364A] border border-[#C1A46B]/45 select-none ${spec.container} ${className}`}
    >
      {!imgFailed ? (
        <img
          src="/libroom-logo.png"
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Library className={`${spec.icon} text-[#D4BC84] stroke-[2]`} aria-hidden="true" />
      )}
    </span>
  );
};
