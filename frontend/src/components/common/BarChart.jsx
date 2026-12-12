import React from 'react';
import { parseDate } from '../../utils/formatDate';

/**
 * Small daily bar chart. `data` is [{ date, [valueKey]: number }].
 * Labels the first and last day; hover a bar for its exact value. Screen readers
 * get the total plus a hidden table with every day's value.
 */
export default function BarChart({ data, valueKey, label, height = 'h-32', color = 'bg-burgundy/70' }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey] || 0));
  const total = data.reduce((n, d) => n + (d[valueKey] || 0), 0);
  const fmt = (date) => parseDate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <div>
      <div className={`flex ${height} items-end gap-px`} role="img" aria-label={`${label}: ${total} in this period`}>
        {data.map((d) => {
          const v = d[valueKey] || 0;
          return (
            <div key={d.date} className="group relative flex h-full flex-1 items-end">
              <div
                className={`w-full rounded-sm ${v ? color : 'bg-mocha'}`}
                style={{ height: `${Math.max(3, (v / max) * 100)}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-brown-soft px-1.5 py-0.5 text-xs tabular-nums text-white group-hover:block">
                {fmt(d.date)}: {v}
              </span>
            </div>
          );
        })}
      </div>
      {data.length > 0 && (
        <div className="mt-1.5 flex justify-between text-xs text-brown-muted" aria-hidden="true">
          <span>{fmt(data[0].date)}</span>
          <span>{fmt(data[data.length - 1].date)}</span>
        </div>
      )}
      {data.length > 0 && (
        <table className="sr-only">
          <caption>{label} by day</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{label}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.date}>
                <td>{fmt(d.date)}</td>
                <td>{d[valueKey] || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
