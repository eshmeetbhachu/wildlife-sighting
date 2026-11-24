import type { Sighting } from '../../types';

export function StatusBadge({ status }: { status: Sighting['status'] }) {
  return status === 'verified' ? (
    <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold tracking-wide text-accent-ink uppercase">
      Verified ✓
    </span>
  ) : (
    <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
      Needs ID
    </span>
  );
}
