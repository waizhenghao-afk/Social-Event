import React from 'react';
import { Search, X } from 'lucide-react';

interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  onClear?: () => void;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onClear,
  className = '',
  placeholder = 'Search UM events, venues, or clubs...',
  ...props
}) => {
  const hasValue = typeof value === 'string' && value.length > 0;

  return (
    <div className={`relative flex items-center ${className}`}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-4 h-4 w-4 text-ink-secondary"
      />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        className="input-frosted-search h-11 w-full rounded-full pl-11 pr-10 text-sm placeholder:text-ink-secondary/80"
        {...props}
      />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-3 flex h-6 w-6 items-center justify-center rounded-full text-ink-secondary transition duration-200 hover:bg-nav-hover hover:text-ink-primary"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};

interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const TextInput: React.FC<TextInputProps> = ({
  label,
  error,
  hint,
  id,
  className = '',
  ...props
}) => {
  const inputId = id || props.name;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-ink-primary">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`input-titanium h-10 w-full rounded-xl px-3.5 text-sm placeholder:text-ink-secondary/75 ${
          error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''
        } ${className}`}
        {...props}
      />
      {error ? (
        <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
      ) : hint ? (
        <p className="text-xs text-ink-secondary">{hint}</p>
      ) : null}
    </div>
  );
};

interface GlassPopoverProps {
  children: React.ReactNode;
  className?: string;
}

export const GlassPopover: React.FC<GlassPopoverProps> = ({ children, className = '' }) => {
  return (
    <div className={`liquid-glass-popover rounded-[18px] p-2 text-ink-primary ${className}`}>
      {children}
    </div>
  );
};