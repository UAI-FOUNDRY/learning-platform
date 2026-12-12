import React, { useState } from 'react';

// Muted, print-like colors that sit well on the cream background.
const SWATCHES = [
  { bg: '#722F37', fg: '#F6E7D8' },
  { bg: '#2F4A3F', fg: '#E3EEDF' },
  { bg: '#3B4A5C', fg: '#E2E8F0' },
  { bg: '#8A5A2B', fg: '#F8EBD8' },
  { bg: '#4A3B52', fg: '#EDE4F2' },
  { bg: '#5B4636', fg: '#F2E6DA' },
];

function hash(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Course image. Shows the uploaded thumbnail when there is one; otherwise a plain
 * colored cover with the title's initial, so a card never looks broken.
 */
export default function CourseThumbnail({ course, className = '' }) {
  const [broken, setBroken] = useState(false);
  const src = course?.thumbnail || course?.thumbnail_url || course?.image;

  if (src && !broken) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const swatch = SWATCHES[hash(course?.id || course?.title || '') % SWATCHES.length];
  const initial = (course?.title || '?').trim().charAt(0).toUpperCase();

  // The title is already printed under the cover, so the cover only carries its initial.
  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ backgroundColor: swatch.bg, color: swatch.fg }}
      aria-hidden="true"
    >
      <span className="absolute -bottom-6 right-3 select-none font-serif text-[7.5rem] font-semibold leading-none opacity-25">
        {initial}
      </span>
    </div>
  );
}
