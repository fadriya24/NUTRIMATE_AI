import React from 'react';

interface LogoProps {
  variant?: 'default' | 'inverted';
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({
  variant = 'default',
  className = '',
}) => {
  const isInverted = variant === 'inverted';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
          isInverted
            ? 'bg-sage-500/20 text-sage-200 ring-1 ring-sage-400/30'
            : 'bg-sage-600 text-warm-white shadow-soft'
        }`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M19.5 4.5C13.5 4.5 8.5 7.2 6.2 12.2C5.1 14.6 5.2 17.2 6.3 19.2C8.3 20.1 11 20 13.4 18.8C18.2 16.4 19.8 11.1 19.5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 19C9.5 15.2 12.8 12.1 16.5 9.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
        </svg>
      </span>
      <span className="flex items-baseline gap-1 text-lg font-bold tracking-tight">
        <span className={isInverted ? 'text-warm-white' : 'text-charcoal-900'}>
          NutriMate
        </span>
        <span className={isInverted ? 'text-sage-300' : 'text-sage-600'}>
          AI
        </span>
      </span>
    </span>
  );
};
