import React from 'react';

export default function Card({ children, className = '', padded = true, as: Tag = 'div', ...props }) {
  return (
    <Tag className={`bg-white border border-mocha-border rounded-xl ${padded ? 'p-5' : ''} ${className}`} {...props}>
      {children}
    </Tag>
  );
}
