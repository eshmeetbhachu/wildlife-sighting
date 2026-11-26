import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/auth-context';
import { timeAgo } from '../../lib/format';
import { useAddComment, useComments, useDeleteComment } from '../../lib/queries';
import { Button } from '../ui/Button';
import { FormError } from '../ui/FormError';
import { ReportButton } from './ReportButton';

const MAX_LENGTH = 1000;

export function CommentsPanel({ sightingId }: { sightingId: string }) {
  const { user } = useAuth();
  const { data: comments = [] } = useComments(sightingId);
  const addComment = useAddComment(sightingId);
  const deleteComment = useDeleteComment(sightingId);
  const [body, setBody] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;

    addComment.mutate(body, { onSuccess: () => setBody('') });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">
        Comments{comments.length > 0 && ` (${comments.length})`}
      </h2>

      {comments.length > 0 && (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="text-sm">
              <div className="text-xs text-muted">
                <Link
                  to={`/u/${comment.user.username}`}
                  className="font-medium text-ink hover:underline"
                >
                  @{comment.user.username}
                </Link>{' '}
                · {timeAgo(comment.createdAt)}
                {comment.user.id === user?.id && (
                  <button
                    onClick={() => deleteComment.mutate(comment.id)}
                    className="ml-2 hover:text-danger hover:underline"
                  >
                    Delete
                  </button>
                )}
                {user?.emailVerified && comment.user.id !== user.id && (
                  <ReportButton sightingId={sightingId} commentId={comment.id} className="ml-2" />
                )}
              </div>
              <p className="mt-0.5 whitespace-pre-line">{comment.body}</p>
            </li>
          ))}
        </ul>
      )}

      {user && !user.emailVerified ? (
        <p className="text-sm text-muted">Confirm your email to join the conversation.</p>
      ) : user ? (
        <form onSubmit={handleSubmit} className="space-y-2">
          <textarea
            rows={2}
            maxLength={MAX_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a comment…"
            aria-label="Write a comment"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={!body.trim()} loading={addComment.isPending}>
              Post
            </Button>
          </div>
          {addComment.error && <FormError message={addComment.error.message} />}
        </form>
      ) : (
        <p className="text-sm text-muted">
          <Link to="/login" className="font-medium text-accent hover:underline">
            Log in
          </Link>{' '}
          to join the conversation.
        </p>
      )}
    </section>
  );
}
