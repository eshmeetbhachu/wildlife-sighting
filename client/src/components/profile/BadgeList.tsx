import type { Badge } from '../../types';

const BADGE_INFO: Record<string, { icon: string; label: string; hint: string }> = {
  first_sighting: { icon: '🌱', label: 'First sighting', hint: 'Post your first sighting' },
  ten_species: { icon: '🔭', label: '10 species', hint: 'Log 10 different species' },
  twenty_five_species: { icon: '🏅', label: '25 species', hint: 'Log 25 different species' },
  first_verified: { icon: '✅', label: 'First verified', hint: 'Get a sighting verified' },
  rare_find: { icon: '🦉', label: 'Rare find', hint: 'Spot a sensitive species' },
};

// earned badges in colour, the rest greyed out so people can see what to aim for
export function BadgeList({ badges }: { badges: Badge[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {badges.map(({ code, earned }) => {
        const info = BADGE_INFO[code];
        if (!info) return null;

        return (
          <li
            key={code}
            title={earned ? info.label : `Locked: ${info.hint}`}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              earned
                ? 'border-accent bg-accent-soft'
                : 'border-line text-muted opacity-60 grayscale'
            }`}
          >
            <span aria-hidden>{info.icon}</span>
            {info.label}
            {!earned && <span className="sr-only">(locked: {info.hint})</span>}
          </li>
        );
      })}
    </ul>
  );
}
