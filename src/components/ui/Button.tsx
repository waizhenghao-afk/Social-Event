import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  // Primary: Restrained HappenU Natural Green
  primary:
    'bg-brand-green text-white shadow-sm hover:brightness-105 active:brightness-95 dark:text-[#06130D] dark:font-semibold',
  // Secondary: Machined Silver Titanium surface
  secondary:
    'surface-titanium text-ink-primary hover:border-brand-green/45 active:brightness-95',
  // Tertiary & Ghost: Minimal transparent / subtle glass hover treatment
  tertiary:
    'bg-transparent text-ink-secondary hover:bg-nav-hover hover:text-ink-primary',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-nav-hover hover:text-ink-primary',
  // Destructive action
  danger:
    'bg-red-600 text-white shadow-sm hover:bg-red-700 active:bg-red-800 dark:bg-red-500/90 dark:hover:bg-red-500',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-xs',
  md: 'h-10 px-5 text-xs',
  lg: 'h-11 px-6 text-sm',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  children,
  disabled,
  ...props
}) => {
  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-brand-green/35 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transform-none ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {leftIcon}
      <span>{isLoading ? 'Please wait...' : children}</span>
      {rightIcon}
    </button>
  );
};