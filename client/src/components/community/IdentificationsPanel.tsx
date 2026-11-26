import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/auth-context';
import { useIdentifications, useVote } from '../../lib/queries';
import type { Sighting, Species } from '../../types';
import { SpeciesPicker } from '../sightings/SpeciesPicker';
import { Button } from '../ui/Button';
import { FormError } from '../ui/FormError';

export function IdentificationsPanel({ sighting }: { sighting: Sighting }) {
  const { user } = useAuth();
  const { data: identifications = [] } = useIdentifications(sighting.id);
  const vote = useVote(sighting.id);

  const [suggesting, setSuggesting] = useState(false);
  const [picked, setPicked] = useState<Species | null>(null);

  const myVote = user ? identifications.find((i) => i.user.id === user.id) : undefined;
  const current = sighting.species;
  const modelGuess = sighting.modelSuggestion?.species;

  function submit(speciesId: number | null) {
    vote.mutate(speciesId, {
      onSuccess: () => {
        setSuggesting(false);
        setPicked(null);
      },
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">
        Identifications{identifications.length > 0 && ` (${identifications.length})`}
      </h2>

      {identifications.length === 0 ? (
        <p className="text-sm text-muted">No ID yet. Know what it is?</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {identifications.map((identification) => (
            <li key={identification.id} className="flex items-baseline justify-between gap-3">
              <Link
                to={`/u/${identification.user.username}`}
                className="shrink-0 font-medium hover:underline"
              >
                @{identification.user.username}
              </Link>
              <span className="truncate text-right">
                {identification.species.commonName}
                {identification.isPoster && (
                  <span className="ml-1.5 text-xs text-muted">poster</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!user ? (
        <p className="text-sm text-muted">
          <Link to="/login" className="font-medium text-accent hover:underline">
            Log in
          </Link>{' '}
          to help identify this sighting.
        </p>
      ) : !user.emailVerified ? (
        <p className="text-sm text-muted">Confirm your email to help identify this sighting.</p>
      ) : suggesting ? (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <SpeciesPicker value={picked} onChange={setPicked} />

          {/* one tap to back the model's guess when it differs from the current id */}
          {modelGuess && modelGuess.id !== current?.id && !picked && (
            <button
              type="button"
              onClick={() => setPicked(modelGuess)}
              className="text-xs font-medium text-accent hover:underline"
            >
              Use the model&apos;s guess: {modelGuess.commonName}
            </button>
          )}

          <div className="flex gap-2">
            <Button disabled={!picked} loading={vote.isPending} onClick={() => submit(picked!.id)}>
              Submit ID
            </Button>
            <Button variant="ghost" onClick={() => setSuggesting(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {current && myVote?.species.id !== current.id && (
            <Button loading={vote.isPending} onClick={() => submit(current.id)}>
              ✓ Agree
            </Button>
          )}
          <Button variant="ghost" onClick={() => setSuggesting(true)}>
            {myVote ? 'Change my ID' : current ? 'Suggest another species' : 'Suggest a species'}
          </Button>
          {myVote && (
            <Button variant="ghost" className="text-muted" onClick={() => submit(null)}>
              Withdraw my ID
            </Button>
          )}
        </div>
      )}

      {vote.error && <FormError message={vote.error.message} />}
    </section>
  );
}
