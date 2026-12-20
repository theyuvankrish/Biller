import React from 'react';

export default function Logo({ size = 36, showText = true }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, userSelect: 'none' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
      >
        <defs>
          <linearGradient id="billerLogoGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#12A1A3" />
            <stop offset="100%" stopColor="#0B6E70" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#billerLogoGrad)" />
        <path
          d="M19 14H39L47 22V48C47 49.6569 45.6569 51 44 51H19C17.3431 51 16 49.6569 16 48V17C16 15.3431 17.3431 14 19 14Z"
          fill="#FFFFFF"
        />
        <path d="M39 14V20C39 21.1046 39.8954 22 41 22H47L39 14Z" fill="#B6E3E4" />
        <path
          d="M23 26H33M23 30.5H33M23 26C26.5 26 29 27.5 29 30.5C29 33.5 26.5 35 23 35H25.5L31 41.5"
          stroke="#0F8B8D"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="43" cy="43" r="9" fill="#0F8B8D" stroke="#FFFFFF" strokeWidth="2.5" />
        <path
          d="M39.5 43.2L41.8 45.5L46.8 40.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <div style={{ lineHeight: 1.1 }}>
          <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: '-0.03em', color: '#0F172A' }}>
            Biller
          </div>
          <div
            style={{
              fontSize: 9.5,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#0F8B8D',
              marginTop: 1,
            }}
          >
            GST BILLING
          </div>
        </div>
      )}
    </div>
  );
}
