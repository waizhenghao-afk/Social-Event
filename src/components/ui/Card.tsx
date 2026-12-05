import React from 'react';

export type CardVariant = 'matte' | 'titanium' | 'glass';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  variant?: CardVariant;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6 sm:p-7',
};

const variantMap: Record<CardVariant, string> = {
  matte: 'surface-matte',
  titanium: 'surface-titanium',
  glass: 'liquid-glass',
};

export const Card: React.FC<CardProps> = ({
  children,
  className = '',
  variant = 'matte',
  interactive = false,
  padding = 'md',
}) => {
  const interactiveClasses = interactive
    ? `${
        variant === 'titanium' ? 'surface-titanium-interactive' : ''
      } transition-[transform,box-shadow,border-color] duration-250 ease-out hover:-translate-y-0.5 hover:border-brand-green/45 active:translate-y-0 motion-reduce:transform-none`
    : '';

  return (
    <div
      className={`rounded-[20px] ${variantMap[variant]} ${paddingMap[padding]} ${interactiveClasses} ${className}`}
    >
      {children}
    </div>
  );
};