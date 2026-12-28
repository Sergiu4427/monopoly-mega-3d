import type { TokenType } from '../../types/game';

interface TokenIconProps {
  type: TokenType;
  className?: string;
}

export function TokenIcon({ type, className = 'h-4 w-4' }: TokenIconProps) {
  switch (type) {
    case 'car':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 15l1.5-4.5A2 2 0 0 1 7.4 9h9.2a2 2 0 0 1 1.9 1.5L20 15" />
          <path d="M3 15h18v3a1 1 0 0 1-1 1h-1.5" />
          <path d="M3 15v3a1 1 0 0 0 1 1h1.5" />
          <circle cx="7.5" cy="18.5" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="16.5" cy="18.5" r="1.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'top_hat':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="6.5" y="4.5" width="11" height="12.5" rx="1.5" />
          <path d="M3.5 17.5h17" strokeWidth="2.3" />
          <path d="M6.5 13.5h11" />
        </svg>
      );
    case 'scottie_dog':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M5 14l1-4h2l1.5 2h6l1.5-3.5L19 6l1 3.5 1.5 1-1 2.5h-2v6h-2.5v-3.5h-6V19H7.5v-5H5z" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M7 9.5L8.2 5l3 2.5h1.6l3-2.5L17 9.5c0 2.5-1.5 4.2-3.5 4.6l1.2 4.9H9.3l1.2-4.9C8.5 13.7 7 12 7 9.5z" />
          <path d="M16.5 19c2-.2 3.2-1.8 2.8-3.8" />
        </svg>
      );
    case 'battleship':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 14h18l-2 4.5H5L3 14z" />
          <path d="M7.5 14v-3.5h8.5V14" />
          <path d="M10 10.5V7h2v3.5" />
          <path d="M13.5 10.5V8h1.5v2.5" />
        </svg>
      );
    case 'boot':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M7 4.5h6v9l5.5 2a2 2 0 0 1 1.3 1.9V19H6.5V4.5H7z" />
          <path d="M7 9h3.5" />
        </svg>
      );
    case 'thimble':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M7.5 18.5L9 8.5a3 3 0 0 1 6 0l1.5 10" />
          <path d="M5.5 18.5h13" strokeWidth="2.2" />
          <circle cx="10.8" cy="11.5" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="13.4" cy="11.5" r="0.7" fill="currentColor" stroke="none" />
          <circle cx="12.1" cy="14.2" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'wheelbarrow':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 9l3 1 1.5 5H17l2.2-5H7" />
          <path d="M7 15l-1.5 4" />
          <path d="M16 15l1 2" />
          <circle cx="18.2" cy="17.8" r="2" />
        </svg>
      );
  }
}
