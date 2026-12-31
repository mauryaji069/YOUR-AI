import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
  alt?: string;
  priority?: boolean;
}

export const OFFICIAL_LOGO_SRC = '/assets/aistudio/1_8d8a14f9.jpg';

export function BrandLogo({
  size = 36,
  className = '',
  alt = 'Your AI logo',
  priority = false,
}: BrandLogoProps) {
  const radiusClass =
    size >= 56 ? 'rounded-2xl' : size >= 40 ? 'rounded-xl' : 'rounded-lg';

  return (
    <img
      src={OFFICIAL_LOGO_SRC}
      alt={alt}
      width={size}
      height={size}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      draggable={false}
      style={{ width: size, height: size }}
      className={`block shrink-0 bg-black object-contain aspect-square select-none ${radiusClass} ${className}`}
    />
  );
}
