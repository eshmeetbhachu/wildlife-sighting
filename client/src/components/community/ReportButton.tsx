import { useState } from 'react';
import { useReport } from '../../lib/queries';
import type { ReportReason } from '../../types';
import { Button } from '../ui/Button';
import { FormError } from '../ui/FormError';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'not_wildlife', label: 'Not wildlife' },
  { value: 'inappropriate', label: 'Inappropriate' },
  { value: 'spam', label: 'Spam' },
  { value: 'wrong_location', label: 'Wrong location' },
];

type ReportButtonProps = {
  sightingId: string;
  commentId?: string;
  className?: string;
};

// a small "Report" link that opens the reasons right below it
export function ReportButton({ sightingId, commentId, className = '' }: ReportButtonProps) {
  const report = useReport();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('not_wildlife');

  const what = commentId ? 'comment' : 'sighting';

  if (report.isSuccess) {
    return <span className={`text-xs text-muted ${className}`}>Reported. Thanks.</span>;
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className={`text-xs text-muted hover:text-danger hover:underline ${className}`}
      >
        ⚑ Report
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-line p-3">
      <p className="text-sm font-medium">Report this {what}</p>

      <fieldset className="space-y-1">
        <legend className="sr-only">Reason</legend>
        {REASONS.map((r) => (
          <label key={r.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name={`reason-${commentId ?? sightingId}`}
              value={r.value}
              checked={reason === r.value}
              onChange={() => setReason(r.value)}
              className="accent-accent"
            />
            {r.label}
          </label>
        ))}
      </fieldset>

      <div className="flex gap-2">
        <Button
          variant="danger"
          loading={report.isPending}
          onClick={() => report.mutate({ sightingId, commentId, reason })}
        >
          Report
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>

      {report.error && <FormError message={report.error.message} />}
    </div>
  );
}
