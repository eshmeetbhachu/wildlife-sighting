import { FILTER_GROUPS } from '../../lib/filters';

export function MapLegend() {
  return (
    <div className="rounded-xl border border-line bg-surface/95 px-3 py-2 text-xs shadow-lg">
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {FILTER_GROUPS.map(({ value, label }) => (
          <li key={value} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: `var(--g-${value})` }} />
            {label}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border border-dashed border-ink" />
          Approximate
        </li>
      </ul>
    </div>
  );
}
