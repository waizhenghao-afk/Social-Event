import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        'surface-secondary': 'var(--bg-surface-secondary)',
        'ink-primary': 'var(--text-primary)',
        'ink-secondary': 'var(--text-secondary)',
        'border-subtle': 'var(--border-subtle)',
        'titanium-border': 'var(--titanium-border)',
        'brand-green': 'var(--brand-green)',
        'brand-green-dark': 'var(--brand-green-dark)',
        'brand-sage': 'var(--brand-sage)',
        'brand-highlight': 'var(--brand-highlight)',
        'globe-cyan': 'var(--globe-cyan)',
        'nav-hover': 'var(--nav-hover)',
        'nav-active': 'var(--nav-active)',
        'nav-active-ink': 'var(--nav-active-ink)',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        card: '20px',
      },
      boxShadow: {
        card: '0 4px 18px -6px rgba(15, 23, 42, 0.06)',
        'card-dark': '0 8px 24px -6px rgba(0, 0, 0, 0.42)',
        titanium: '0 10px 28px -10px rgba(15, 23, 42, 0.14)',
        'titanium-dark': '0 14px 34px -10px rgba(0, 0, 0, 0.6)',
        glass: '0 8px 28px -8px rgba(15, 23, 42, 0.1)',
      },
      transitionDuration: {
        250: '250ms',
      },
    },
  },
  plugins: [],
} satisfies Config;