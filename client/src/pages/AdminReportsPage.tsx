import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/auth-context';
import { Button } from '../components/ui/Button';
import { FormError } from '../components/ui/FormError';
import { PageLoader } from '../components/ui/PageLoader';
import { timeAgo } from '../lib/format';
import { useModerate, useModerationQueue } from '../lib/queries';
import type { ReportCount } from '../types';
import { usePageTitle } from '../hooks/usePageTitle';

const REASON_LABELS: Record<ReportCount['reason'], string> = {
  not_wildlife: 'not wildlife',
  inappropriate: 'inappropriate',
  spam: 'spam',
  wrong_location: 'wrong location',
};

export function AdminReportsPage() {
  usePageTitle('Reports');
  const { user } = useAuth();

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  return <ReportsQueue />;
}

function ReportsQueue() {
  const { data, error, isPending } = useModerationQueue();
  const moderate = useModerate();

  if (isPending) return <PageLoader />;
  if (error) return <FormError message={error.message} />;

  const total = data.sightings.length + data.comments.length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Reports</h1>
        <p className="text-sm text-muted">
          {total === 0 ? 'Nothing to review. All clear.' : `${total} to review`}
        </p>
      </div>

      {moderate.error && <FormError message={moderate.error.message} />}

      {data.sightings.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Sightings</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {data.sightings.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-4 p-4">
                <Link to={`/sightings/${item.id}`} className="shrink-0">
                  <img
                    src={item.thumbnailUrl}
                    alt=""
                    className="size-16 rounded-lg border border-line object-cover"
                  />
                </Link>

                <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                  <p className="font-medium">
                    {item.speciesName ?? 'Unknown species'} by @{item.user.username}
                    {item.hidden && <HiddenTag />}
                  </p>
                  <ReportSummary reports={item.reports} />
                  {item.photoFlag && (
                    <p className="text-xs text-muted">⚠ Model: looks like {item.photoFlag}</p>
                  )}
                  <p className="text-xs text-muted">Posted {timeAgo(item.createdAt)}</p>
                </div>

                <Actions
                  busy={moderate.isPending && moderate.variables?.id === item.id}
                  onRestore={() =>
                    moderate.mutate({ kind: 'sightings', id: item.id, action: 'restore' })
                  }
                  onDelete={() =>
                    moderate.mutate({ kind: 'sightings', id: item.id, action: 'delete' })
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.comments.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Comments</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {data.comments.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-0.5 text-sm">
                  <p className="font-medium">
                    @{item.user.username} on{' '}
                    <Link
                      to={`/sightings/${item.sightingId}`}
                      className="text-accent hover:underline"
                    >
                      {item.speciesName ?? 'a sighting'}
                    </Link>
                    {item.hidden && <HiddenTag />}
                  </p>
                  <p className="line-clamp-2 text-muted">“{item.body}”</p>
                  <ReportSummary reports={item.reports} />
                </div>

                <Actions
                  busy={moderate.isPending && moderate.variables?.id === item.id}
                  onRestore={() =>
                    moderate.mutate({ kind: 'comments', id: item.id, action: 'restore' })
                  }
                  onDelete={() =>
                    moderate.mutate({ kind: 'comments', id: item.id, action: 'delete' })
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function HiddenTag() {
  return (
    <span className="ml-2 rounded-full border border-danger/40 px-2 py-0.5 text-xs font-medium text-danger">
      Hidden
    </span>
  );
}

function ReportSummary({ reports }: { reports: ReportCount[] }) {
  if (reports.length === 0) return null;

  return (
    <p className="text-xs text-muted">
      Reported: {reports.map((r) => `${REASON_LABELS[r.reason]} ×${r.count}`).join(', ')}
    </p>
  );
}

type ActionsProps = { busy: boolean; onRestore: () => void; onDelete: () => void };

function Actions({ busy, onRestore, onDelete }: ActionsProps) {
  return (
    <div className="flex gap-2">
      <Button variant="ghost" disabled={busy} onClick={onRestore}>
        Restore
      </Button>
      <Button
        variant="danger"
        disabled={busy}
        onClick={() => window.confirm('Delete this for good? There is no undo.') && onDelete()}
      >
        Delete
      </Button>
    </div>
  );
}
