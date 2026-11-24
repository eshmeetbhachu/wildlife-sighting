import { birds } from './species/birds.js';
import { insects, others } from './species/insects-other.js';
import { mammals } from './species/mammals.js';
import { amphibians, reptiles } from './species/reptiles-amphibians.js';

export type { SpeciesSeed } from './species/types.js';

// common wildlife across india, edit the files in ./species and re-run `pnpm db:seed`.
// the ml model can only suggest names from this list
export const speciesData = [
  ...birds,
  ...mammals,
  ...reptiles,
  ...amphibians,
  ...insects,
  ...others,
];
