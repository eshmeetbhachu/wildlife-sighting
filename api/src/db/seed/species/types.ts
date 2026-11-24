export type SpeciesSeed = {
  commonName: string;
  scientificName: string;
  group: 'bird' | 'mammal' | 'reptile' | 'amphibian' | 'insect' | 'other';
  // 2-3 sentences shown in the side panel: what it looks like, where it lives, when to look
  description: string;
  // poached, trafficked or easily disturbed, so the exact location stays hidden
  isSensitive?: boolean;
};
