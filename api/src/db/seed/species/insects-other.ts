import type { SpeciesSeed } from './types.js';

const insect = (
  commonName: string,
  scientificName: string,
  description: string,
  isSensitive = false,
): SpeciesSeed => ({ commonName, scientificName, group: 'insect', description, isSensitive });

const other = (
  commonName: string,
  scientificName: string,
  description: string,
  isSensitive = false,
): SpeciesSeed => ({ commonName, scientificName, group: 'other', description, isSensitive });

export const insects: SpeciesSeed[] = [
  // butterflies
  insect(
    'Plain Tiger',
    'Danaus chrysippus',
    'An orange butterfly with black and white wing tips. Flies slowly because it is poisonous to birds. Common in gardens and fields.',
  ),
  insect(
    'Common Tiger',
    'Danaus genutia',
    'An orange butterfly with bold black veins and white spots on the wing tips. Visits flowers in gardens and open forest.',
  ),
  insect(
    'Blue Tiger',
    'Tirumala limniace',
    'A dark butterfly with pale blue streaks and spots. Gathers in large numbers during migration in southern India.',
  ),
  insect(
    'Glassy Tiger',
    'Parantica aglea',
    'A butterfly with translucent, glassy pale blue patches crossed by black veins. Found in forests and gardens.',
  ),
  insect(
    'Common Crow (butterfly)',
    'Euploea core',
    'A dark brown butterfly with white spots along the wing edges. Flies slowly because it tastes bad to predators.',
  ),
  insect(
    'Common Jezebel',
    'Delias eucharis',
    'White above, with a bright yellow and red pattern on the underwings. Flutters high around trees in gardens.',
  ),
  insect(
    'Common Gull',
    'Cepora nerissa',
    'A white butterfly with dark-lined veins underneath. Common in dry areas and gardens, often in large numbers after rains.',
  ),
  insect(
    'Psyche',
    'Leptosia nina',
    'A small, delicate white butterfly with a black spot on each forewing. Flutters weakly close to the ground in shady places.',
  ),
  insect(
    'White Orange Tip',
    'Ixias marianne',
    'A white butterfly with orange and black tips on its forewings. Found in dry scrub and open country.',
  ),
  insect(
    'Common Emigrant',
    'Catopsilia pomona',
    'A pale yellow-green butterfly that flies fast and migrates in large numbers. Common in gardens.',
  ),
  insect(
    'Mottled Emigrant',
    'Catopsilia pyranthe',
    'A pale green-white butterfly with fine mottling underneath. Flies fast over open ground and gardens.',
  ),
  insect(
    'Common Grass Yellow',
    'Eurema hecabe',
    'A small, bright yellow butterfly with black wing edges. Flies low over grass and fields.',
  ),
  insect(
    'Lime Butterfly',
    'Papilio demoleus',
    'A large swallowtail with yellow and black patterns. Its caterpillars feed on citrus leaves in gardens.',
  ),
  insect(
    'Common Mormon',
    'Papilio polytes',
    'A black swallowtail; some females copy the colours of poisonous rose butterflies. Common around citrus plants.',
  ),
  insect(
    'Blue Mormon',
    'Papilio polymnestor',
    'A large black swallowtail with bright blue patches. The state butterfly of Maharashtra, found in the Western Ghats and south.',
  ),
  insect(
    'Common Rose',
    'Pachliopta aristolochiae',
    'A black swallowtail with a red body and white wing patches. Poisonous to birds and flies slowly.',
  ),
  insect(
    'Crimson Rose',
    'Pachliopta hector',
    'A black swallowtail with bright crimson spots on the hindwings. Found in southern and eastern India.',
  ),
  insect(
    'Southern Birdwing',
    'Troides minos',
    "India's largest butterfly, black and golden yellow. Found in the Western Ghats and protected by law.",
    true,
  ),
  insect(
    'Blue Pansy',
    'Junonia orithya',
    'A butterfly with deep blue hindwings and orange-ringed eyespots. Basks on bare ground in sunny places.',
  ),
  insect(
    'Peacock Pansy',
    'Junonia almana',
    'An orange butterfly with large peacock-like eyespots. Common near wet ground and gardens.',
  ),
  insect(
    'Lemon Pansy',
    'Junonia lemonias',
    'A brown butterfly with small lemon-yellow spots and eyespots. Basks low on paths and lawns.',
  ),
  insect(
    'Chocolate Pansy',
    'Junonia iphita',
    'A plain chocolate-brown butterfly with faint markings. Found in shady forest edges.',
  ),
  insect(
    'Yellow Pansy',
    'Junonia hierta',
    'A bright yellow butterfly with black patches and a blue spot. Found in dry open country.',
  ),
  insect(
    'Great Eggfly',
    'Hypolimnas bolina',
    'Males are black with white spots ringed in blue. Females are browner. Found in gardens and forest edges.',
  ),
  insect(
    'Danaid Eggfly',
    'Hypolimnas misippus',
    'Females copy the Plain Tiger. Males are black with large white patches. Common in open areas.',
  ),
  insect(
    'Common Castor',
    'Ariadne merione',
    'An orange-brown butterfly with wavy dark lines. Found near castor plants and gardens.',
  ),
  insect(
    'Tawny Coster',
    'Acraea terpsicore',
    'A tawny orange butterfly with black spots that flies slowly near the ground. Common in grassland and scrub.',
  ),
  insect(
    'Common Leopard',
    'Phalanta phalantha',
    'An orange butterfly with many black spots. Visits flowers in sunny gardens.',
  ),
  insect(
    'Painted Lady',
    'Vanessa cardui',
    'An orange, black and white butterfly that migrates very long distances. Visits flowers in open country.',
  ),
  insect(
    'Common Evening Brown',
    'Melanitis leda',
    'A brown butterfly that looks like a dry leaf when resting. Most active at dusk in shady areas.',
  ),
  insect(
    'Common Five-ring',
    'Ypthima baldus',
    'A small brown butterfly with five yellow-ringed eyespots underneath. Flies low in grass.',
  ),
  insect(
    'Common Sailer',
    'Neptis hylas',
    'A black and white butterfly that glides with flat wings. Found in gardens and forest edges.',
  ),
  insect(
    'Common Pierrot',
    'Castalius rosimon',
    'A small white butterfly with black spots and short tails. Flies low around shrubs.',
  ),
  insect(
    'Pea Blue',
    'Lampides boeticus',
    'A small blue butterfly with thin tails. Its caterpillars feed on peas and beans in gardens and fields.',
  ),

  // moths
  insect(
    'Indian Moon Moth',
    'Actias selene',
    'A large, pale green moth with long tails on its hindwings. Comes to lights in hill forests.',
  ),
  insect(
    'Atlas Moth',
    'Attacus atlas',
    'One of the largest moths in the world, with reddish-brown wings and clear windows. Found in north-eastern forests.',
  ),

  // dragonflies and damselflies
  insect(
    'Ground Skimmer',
    'Diplacodes trivialis',
    'A small blue-grey dragonfly that perches on the ground and on low twigs near water.',
  ),
  insect(
    'Pied Paddy Skimmer',
    'Neurothemis tullia',
    'A dragonfly with black and white wings. Common in paddy fields and grassy wetlands.',
  ),
  insect(
    'Crimson Marsh Glider',
    'Trithemis aurora',
    'Males are bright pink-crimson with pink-veined wings. Perches near ponds and streams.',
  ),
  insect(
    'Green Marsh Hawk',
    'Orthetrum sabina',
    'A green dragonfly with black stripes and a swollen base to its abdomen. Hunts other insects near ponds.',
  ),
  insect(
    'Wandering Glider',
    'Pantala flavescens',
    'A golden dragonfly that migrates across the Indian Ocean. Swarms over open ground before the monsoon.',
  ),
  insect(
    'Ditch Jewel',
    'Brachythemis contaminata',
    'A small dragonfly; males are orange with orange wing patches. Very common near polluted ponds and ditches.',
  ),
  insect(
    'Coromandel Marsh Dart',
    'Ceriagrion coromandelianum',
    'A bright yellow damselfly with green eyes. Common on plants at the edge of ponds.',
  ),

  // bees, bugs and beetles
  insect(
    'Giant Honey Bee',
    'Apis dorsata',
    'A large honey bee that builds big open combs under tall buildings, trees and water tanks. Can be aggressive if disturbed.',
  ),
  insect(
    'Indian Honey Bee',
    'Apis cerana',
    'A small honey bee that nests in tree holes and walls. Also kept in boxes by beekeepers.',
  ),
  insect(
    'Asian Weaver Ant',
    'Oecophylla smaragdina',
    'An orange ant that builds nests by stitching leaves together with silk from its larvae. Bites hard when disturbed.',
  ),
  insect(
    'Red Cotton Bug',
    'Dysdercus koenigii',
    'A red and black bug that gathers in groups on cotton and silk-cotton plants.',
  ),
  insect(
    'Coconut Rhinoceros Beetle',
    'Oryctes rhinoceros',
    'A large black beetle with a horn on its head. Damages coconut palms and flies to lights at night.',
  ),
  insect(
    'Painted Grasshopper',
    'Poekilocerus pictus',
    'A brightly coloured grasshopper in yellow, green and blue. Feeds on milkweed (aak) plants and is poisonous to predators.',
  ),
  insect(
    'Seven-spotted Ladybird',
    'Coccinella septempunctata',
    'A red beetle with seven black spots. Eats aphids on plants and crops.',
  ),
];

export const others: SpeciesSeed[] = [
  other(
    'Giant Wood Spider',
    'Nephila pilipes',
    'A large spider with long black and yellow legs. Builds huge golden webs between trees in forests and gardens.',
  ),
  other(
    'Signature Spider',
    'Argiope anasuja',
    'A spider with a yellow and silver body that adds a zigzag "signature" of silk to its web. Common in gardens.',
  ),
  other(
    'Indian Ornamental Tarantula',
    'Poecilotheria regalis',
    'A large, beautifully patterned tree tarantula of southern India. Venomous and illegally collected for the pet trade.',
    true,
  ),
  other(
    'Indian Red Scorpion',
    'Hottentotta tamulus',
    'A reddish-brown scorpion with a strong sting. Hides under stones and in houses in western and southern India.',
  ),
  other(
    'Giant African Land Snail',
    'Lissachatina fulica',
    'A large snail with a long, cone-shaped brown shell. An invasive species that comes out in gardens during the monsoon.',
  ),
];
