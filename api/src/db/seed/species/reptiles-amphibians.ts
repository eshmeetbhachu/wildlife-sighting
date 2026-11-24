import type { SpeciesSeed } from './types.js';

const reptile = (
  commonName: string,
  scientificName: string,
  description: string,
  isSensitive = false,
): SpeciesSeed => ({ commonName, scientificName, group: 'reptile', description, isSensitive });

const amphibian = (
  commonName: string,
  scientificName: string,
  description: string,
): SpeciesSeed => ({ commonName, scientificName, group: 'amphibian', description });

export const reptiles: SpeciesSeed[] = [
  // lizards
  reptile(
    'Oriental Garden Lizard',
    'Calotes versicolor',
    'A common lizard with a spiny crest. Breeding males get a red head and throat. Seen basking on fences and hedges.',
  ),
  reptile(
    'Fan-throated Lizard',
    'Sitana ponticeriana',
    'A small ground lizard; males flash a bright blue, black and orange throat fan. Lives in dry open ground and scrub.',
  ),
  reptile(
    'Yellow-bellied House Gecko',
    'Hemidactylus flaviviridis',
    'A pale gecko common on house walls, catching insects around lights at night. Clicks loudly.',
  ),
  reptile(
    'Common House Gecko',
    'Hemidactylus frenatus',
    'A small, smooth grey-brown gecko found on walls and ceilings across India, especially in the south.',
  ),
  reptile(
    'Keeled Indian Mabuya',
    'Eutropis carinata',
    'A shiny brown skink with bronze stripes along the sides. Basks on rocks and leaf litter in gardens and forests.',
  ),
  reptile(
    'Bengal Monitor',
    'Varanus bengalensis',
    'A large lizard up to 1.5 m long with a forked tongue. Lives in farmland and forests. Hunted for its skin and meat.',
    true,
  ),
  reptile(
    'Indian Chameleon',
    'Chamaeleo zeylanicus',
    'A slow, green to brown lizard with independently moving eyes and a gripping tail. Lives in shrubs in dry forests.',
    true,
  ),
  reptile(
    'Indian Spiny-tailed Lizard',
    'Saara hardwickii',
    'A stout desert lizard with a club-like spiny tail. Lives in burrows in the Thar desert and is poached for oil.',
    true,
  ),

  // snakes
  reptile(
    'Indian Rat Snake',
    'Ptyas mucosa',
    'A long, fast, non-venomous snake, often seen hunting rats in fields and around houses. Harmless to people.',
  ),
  reptile(
    'Checkered Keelback',
    'Fowlea piscator',
    'A non-venomous water snake with a chequered pattern. Very common in ponds, ditches and paddy fields.',
  ),
  reptile(
    'Common Wolf Snake',
    'Lycodon aulicus',
    'A small, brown non-venomous snake with pale bands, often mistaken for a krait. Lives in houses and gardens.',
  ),
  reptile(
    'Common Bronzeback Tree Snake',
    'Dendrelaphis tristis',
    'A slim, bronze-brown tree snake that moves fast through shrubs. Non-venomous.',
  ),
  reptile(
    'Green Vine Snake',
    'Ahaetulla nasuta',
    'A very thin green snake with a pointed snout and horizontal pupils. Hides in bushes. Mildly venomous, harmless to people.',
  ),
  reptile(
    'Banded Racer',
    'Argyrogena fasciolata',
    'A non-venomous snake with pale bands on the front of its body. Hunts in dry scrub and fields.',
  ),
  reptile(
    'Brahminy Blind Snake',
    'Indotyphlops braminus',
    'A tiny, shiny black snake that looks like an earthworm. Lives in soil and flower pots and is harmless.',
  ),
  reptile(
    'Spectacled Cobra',
    'Naja naja',
    'A venomous snake that raises a hood with a spectacle mark when threatened. Common near farms and villages. Keep your distance.',
  ),
  reptile(
    'Common Krait',
    'Bungarus caeruleus',
    'A glossy black snake with thin white bands. Highly venomous and active at night. Never handle.',
  ),
  reptile(
    "Russell's Viper",
    'Daboia russelii',
    'A thick-bodied viper with chain-like brown spots. Hisses loudly. Highly venomous, found in fields and grassland.',
  ),
  reptile(
    'Saw-scaled Viper',
    'Echis carinatus',
    'A small, sandy viper that rubs its scales together to make a hissing sound. Venomous, found in dry rocky areas.',
  ),
  reptile(
    'King Cobra',
    'Ophiophagus hannah',
    "The world's longest venomous snake, eating other snakes. Lives in forests of the Western Ghats, north-east and Himalayan foothills.",
    true,
  ),
  reptile(
    'Indian Rock Python',
    'Python molurus',
    'A large, heavy python with brown blotches. Lives in forests and near water. Protected and often persecuted.',
    true,
  ),
  reptile(
    'Common Sand Boa',
    'Eryx conicus',
    'A thick, slow, blotched snake that lives in sandy soil. Harmless, but illegally traded because of superstitions.',
    true,
  ),
  reptile(
    'Red Sand Boa',
    'Eryx johnii',
    'A reddish-brown, blunt-tailed boa that burrows in sand. Harmless and heavily trafficked.',
    true,
  ),

  // turtles and crocodiles
  reptile(
    'Indian Flapshell Turtle',
    'Lissemys punctata',
    'A soft-shelled freshwater turtle with flaps that cover its legs. Lives in ponds and canals. Often caught for food.',
    true,
  ),
  reptile(
    'Indian Roofed Turtle',
    'Pangshura tecta',
    'A small freshwater turtle with a peaked, roof-like shell. Basks on logs in rivers and ponds in the north. Traded as a pet.',
    true,
  ),
  reptile(
    'Indian Star Tortoise',
    'Geochelone elegans',
    'A tortoise with star-shaped yellow patterns on its domed shell. Lives in dry scrub. One of the most smuggled tortoises.',
    true,
  ),
  reptile(
    'Mugger Crocodile',
    'Crocodylus palustris',
    'A broad-snouted crocodile of rivers, lakes and reservoirs. Basks on banks. Keep a safe distance.',
    true,
  ),
  reptile(
    'Gharial',
    'Gavialis gangeticus',
    'A crocodile with a very long, thin snout for catching fish. Critically endangered, found in a few northern rivers like the Chambal.',
    true,
  ),
];

export const amphibians: SpeciesSeed[] = [
  amphibian(
    'Asian Common Toad',
    'Duttaphrynus melanostictus',
    'A warty brown toad with black-tipped ridges on its head. Comes out at night around houses and street lights.',
  ),
  amphibian(
    'Indian Bullfrog',
    'Hoplobatrachus tigerinus',
    'A large frog; breeding males turn bright yellow with blue vocal sacs in the monsoon. Found in ponds and paddy fields.',
  ),
  amphibian(
    'Skittering Frog',
    'Euphlyctis cyanophlyctis',
    'A frog that skips across the water surface when disturbed. Common in ponds and ditches.',
  ),
  amphibian(
    'Common Indian Tree Frog',
    'Polypedates maculatus',
    'A brown tree frog with sticky toe pads. Found on walls, windows and bathrooms in the monsoon.',
  ),
  amphibian(
    'Ornate Narrow-mouthed Frog',
    'Microhyla ornata',
    'A tiny frog with a small pointed head and a dark pattern on its back. Calls loudly from puddles after rain.',
  ),
  amphibian(
    'Indian Burrowing Frog',
    'Sphaerotheca breviceps',
    'A small, round frog that digs backwards into soil. Appears in large numbers after the first monsoon rains.',
  ),
  amphibian(
    'Marbled Balloon Frog',
    'Uperodon systoma',
    'A round, marbled frog that puffs itself up. Spends most of the year underground and comes out after heavy rain.',
  ),
  amphibian(
    'Indian Painted Frog',
    'Uperodon taprobanicus',
    'A colourful frog with red-brown and dark patches. Hides in tree holes and leaf litter and calls after rain.',
  ),
  amphibian(
    'Malabar Gliding Frog',
    'Rhacophorus malabaricus',
    'A bright green frog with orange webbed feet that it uses to glide between trees. Found in Western Ghats rainforests.',
  ),
  amphibian(
    'Bicolored Frog',
    'Clinotarsus curtipes',
    'A frog of Western Ghats streams with a dark lower half and pale upper half. Its large tadpoles gather in shoals.',
  ),
];
