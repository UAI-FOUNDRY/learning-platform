import React, { useState } from 'react';

/**
 * Course picture.
 * - If `course.image` is set (a URL or /images/xyz.jpg in /public) it shows that photo.
 * - Otherwise it draws unique "AI-art" style artwork from the course category + id,
 *   so every card always has a picture with no external files.
 */
const THEMES = {
    'Artificial Intelligence': { a: '#8B5CF6', b: '#EC4899', c: '#22D3EE', icon: 'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z' },
    'Cloud Engineering': { a: '#0EA5E9', b: '#6366F1', c: '#2DD4BF', icon: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z' },
    'Software Engineering': { a: '#6366F1', b: '#06B6D4', c: '#A78BFA', icon: 'm16 18 6-6-6-6M8 6l-6 6 6 6' },
    Cybersecurity: { a: '#10B981', b: '#0EA5E9', c: '#A3E635', icon: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z' },
    'Design & Accessibility': { a: '#F472B6', b: '#F59E0B', c: '#818CF8', icon: 'm12 19 7-7 3 3-7 7-3-3zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5zM2 2l7.586 7.586' },
    'Mobile Development': { a: '#F59E0B', b: '#EF4444', c: '#8B5CF6', icon: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM12 18h.01' },
    'Computer Science': { a: '#3B82F6', b: '#A855F7', c: '#22D3EE', icon: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 9h6v6H9zM15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2' },
};
const FALLBACK = { a: '#6366F1', b: '#A855F7', c: '#22D3EE', icon: 'M12 3 2 8l10 5 10-5-10-5zM6 10.5V15c0 1.5 3 3 6 3s6-1.5 6-3v-4.5' };

function hash(str = '') {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
}

export default function CourseThumbnail({ course, className = '' }) {
    const [broken, setBroken] = useState(false);

    if (course?.image && !broken) {
        return (
            <img
                src={course.image}
                alt={course.title || 'Course'}
                loading="lazy"
                onError={() => setBroken(true)}
                className={`w-full h-full object-cover ${className}`}
            />
        );
    }

    const t = THEMES[course?.category] || FALLBACK;
    const seed = hash(course?.id || course?.title || 'x');
    const id = `g${seed}`;
    // deterministic variation per course
    const r = (n, min, max) => min + (((seed >> n) & 255) / 255) * (max - min);
    const o1 = { x: r(1, 40, 140), y: r(3, 30, 110), s: r(5, 70, 110) };
    const o2 = { x: r(2, 200, 320), y: r(4, 60, 150), s: r(6, 60, 100) };
    const rot = r(7, -18, 18);

    return (
        <svg
            viewBox="0 0 400 220"
            preserveAspectRatio="xMidYMid slice"
            className={`w-full h-full ${className}`}
            role="img"
            aria-label={`${course?.category || 'Course'} artwork`}
        >
            <defs>
                <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#0B1030" />
                    <stop offset="1" stopColor="#151040" />
                </linearGradient>
                <radialGradient id={`${id}-a`}>
                    <stop offset="0" stopColor={t.a} stopOpacity=".95" />
                    <stop offset="1" stopColor={t.a} stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${id}-b`}>
                    <stop offset="0" stopColor={t.b} stopOpacity=".9" />
                    <stop offset="1" stopColor={t.b} stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${id}-c`}>
                    <stop offset="0" stopColor={t.c} stopOpacity=".7" />
                    <stop offset="1" stopColor={t.c} stopOpacity="0" />
                </radialGradient>
                <pattern id={`${id}-grid`} width="22" height="22" patternUnits="userSpaceOnUse">
                    <path d="M22 0H0V22" fill="none" stroke="#fff" strokeOpacity=".07" />
                </pattern>
                <linearGradient id={`${id}-ic`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff" />
                    <stop offset="1" stopColor="#fff" stopOpacity=".55" />
                </linearGradient>
            </defs>

            <rect width="400" height="220" fill={`url(#${id}-bg)`} />
            <circle cx={o1.x} cy={o1.y} r={o1.s * 1.6} fill={`url(#${id}-a)`} />
            <circle cx={o2.x} cy={o2.y} r={o2.s * 1.7} fill={`url(#${id}-b)`} />
            <circle cx="210" cy="190" r="110" fill={`url(#${id}-c)`} />
            <rect width="400" height="220" fill={`url(#${id}-grid)`} />

            {/* orbit rings */}
            <g fill="none" stroke="#fff" strokeOpacity=".18" transform={`rotate(${rot} 200 110)`}>
                <ellipse cx="200" cy="110" rx="150" ry="46" />
                <ellipse cx="200" cy="110" rx="105" ry="30" strokeOpacity=".28" />
            </g>
            <circle cx={200 + 150 * Math.cos(seed % 6)} cy={110 + 40 * Math.sin(seed % 6)} r="4" fill="#fff" opacity=".9" />

            {/* glass icon tile */}
            <g transform="translate(200 110)">
                <rect x="-38" y="-38" width="76" height="76" rx="22" fill="#fff" fillOpacity=".12" stroke="#fff" strokeOpacity=".35" />
                <g transform="translate(-20 -20) scale(1.67)" fill="none" stroke={`url(#${id}-ic)`} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d={t.icon} />
                </g>
            </g>
        </svg>
    );
}
