import React from 'react';

export function MuhidQrSvg({ muhid, size = 144 }: { muhid: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-label={`MUHID QR Code for ${muhid}`}
      className="text-light-on-surface"
    >
      <rect width="36" height="36" fill="white" />
      <rect x="2" y="2" width="10" height="10" stroke="currentColor" strokeWidth="2" />
      <rect x="5" y="5" width="4" height="4" fill="currentColor" />
      <rect x="24" y="2" width="10" height="10" stroke="currentColor" strokeWidth="2" />
      <rect x="27" y="5" width="4" height="4" fill="currentColor" />
      <rect x="2" y="24" width="10" height="10" stroke="currentColor" strokeWidth="2" />
      <rect x="5" y="27" width="4" height="4" fill="currentColor" />
      <rect x="15" y="4" width="2" height="2" fill="currentColor" />
      <rect x="19" y="4" width="2" height="4" fill="currentColor" />
      <rect x="15" y="8" width="2" height="4" fill="currentColor" />
      <rect x="4" y="15" width="4" height="2" fill="currentColor" />
      <rect x="10" y="15" width="4" height="2" fill="currentColor" />
      <rect x="16" y="15" width="4" height="4" fill="currentColor" />
      <rect x="22" y="15" width="2" height="2" fill="currentColor" />
      <rect x="26" y="15" width="6" height="2" fill="currentColor" />
      <rect x="15" y="21" width="2" height="6" fill="currentColor" />
      <rect x="19" y="21" width="4" height="2" fill="currentColor" />
      <rect x="25" y="21" width="2" height="4" fill="currentColor" />
      <rect x="29" y="21" width="3" height="2" fill="currentColor" />
      <rect x="19" y="26" width="4" height="4" fill="currentColor" />
      <rect x="26" y="28" width="6" height="4" fill="currentColor" />
    </svg>
  );
}
