import type { SuggestionsState } from '../../lib/suggestions';
import type { Species } from '../../types';

// below this the model is basically guessing, so it says so instead of showing chips
const MIN_TOP_CONFIDENCE = 0.2;

// hides the long tail ("Brahminy Starling 0%") but always keeps the top guess
const MIN_CHIP_CONFIDENCE = 0.05;

type SuggestionChipsProps = {
  state: SuggestionsState;
  selectedId?: number;
  onPick: (species: Species) => void;
};

export function SuggestionChips({ state, selectedId, onPick }: SuggestionChipsProps) {
  if (state.status === 'idle') return null;

  if (state.status === 'loading') {
    return <p className="animate-pulse text-xs text-muted">Looking at your photo…</p>;
  }

  if (state.status === 'unavailable') {
    return <p className="text-xs text-muted">Species suggestions aren't available right now.</p>;
  }

  const [top] = state.suggestions;

  if (!top || top.confidence < MIN_TOP_CONFIDENCE) {
    return <p className="text-xs text-muted">Not sure about this one. Try picking it yourself.</p>;
  }

  const chips = state.suggestions.filter((s, i) => i === 0 || s.confidence >= MIN_CHIP_CONFIDENCE);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted">Looks like:</span>
      {chips.map(({ species, confidence }) => {
        const selected = species.id === selectedId;
        return (
          <button
            key={species.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onPick(species)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              selected
                ? 'border-accent bg-accent text-accent-ink'
                : 'border-line hover:bg-accent-soft'
            }`}
          >
            {species.commonName}{' '}
            <span className={selected ? '' : 'text-muted'}>{Math.round(confidence * 100)}%</span>
          </button>
        );
      })}
    </div>
  );
}
