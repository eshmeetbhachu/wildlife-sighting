import { birds } from './species/birds.js';
import { inaturalistSpecies, wikipediaPages } from './species/inaturalist.js';
import { insects, others } from './species/insects-other.js';
import { mammals } from './species/mammals.js';
import { amphibians, reptiles } from './species/reptiles-amphibians.js';

export type { SpeciesSeed } from './species/types.js';

// common wildlife across india, edit the files in ./species and re-run `pnpm db:seed`.
// the ml model can only suggest names from this list.
// the hand-written lists come first (they have descriptions), then the most-observed species
// from inaturalist that aren't already in them
const handWritten = [...birds, ...mammals, ...reptiles, ...amphibians, ...insects, ...others].map(
  (s) => ({ ...s, wikipediaUrl: wikipediaPages[s.scientificName] ?? null }),
);

export const speciesData = [...handWritten, ...inaturalistSpecies];
