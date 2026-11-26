import type { Species } from '../../types';

// the species' short description, or just a wikipedia link for species that don't have one yet
export function SpeciesAbout({
  species,
  className = '',
}: {
  species: Species;
  className?: string;
}) {
  const link = species.wikipediaUrl && (
    <a
      href={species.wikipediaUrl}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-accent hover:underline"
    >
      {species.description ? 'Read more on Wikipedia' : 'About this species on Wikipedia'} ↗
    </a>
  );

  if (!species.description && !link) return null;

  return (
    <div className={`space-y-1 text-sm leading-relaxed ${className}`}>
      {species.description && <p>{species.description}</p>}
      {link && <p>{link}</p>}
    </div>
  );
}
