import React from 'react';
import Card from './Card';

export default function StatCard({ label, value, hint }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-brown-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-brown-soft">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-brown-muted">{hint}</p>}
    </Card>
  );
}
