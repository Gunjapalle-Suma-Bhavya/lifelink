import React from 'react';
import { Link } from 'react-router-dom';

export function Logo({ to = '/', size = 'md', dark = false }) {
  const iconSizes = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';
  const textSizes = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group focus:outline-none">
      <span
        className={`${iconSizes} rounded-xl bg-[#EE4B56] flex items-center justify-center shadow-sm shadow-[#EE4B56]/25 transition-transform duration-200 group-hover:scale-105`}
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none">
          <path
            d="M12 20.2C12 20.2 4 14.9 4 8.9C4 6.1 6.2 4 8.9 4C10.5 4 11.9 4.8 12 6C12.1 4.8 13.5 4 15.1 4C17.8 4 20 6.1 20 8.9C20 14.9 12 20.2 12 20.2Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.8 10.5H10L11.2 8L12.8 13L14 10.5H16.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span
        className={`font-display font-bold tracking-tight ${textSizes} ${
          dark ? 'text-white' : 'text-[#15171A]'
        }`}
      >
        Life<span className="text-[#EE4B56]">Link</span>
      </span>
    </Link>
  );
}
