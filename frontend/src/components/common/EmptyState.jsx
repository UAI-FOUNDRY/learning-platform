import React from 'react';

export default function EmptyState({ title = 'Nothing here yet', description, action, icon }) {
  return (
    <div className="text-center py-12 px-4">
      {icon && (
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-mocha-surface text-brown-muted">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-brown-soft">{title}</h3>
      {description && <p className="mt-1 text-sm text-brown-muted max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
