import type { SpeciesSeed } from './types.js';

const mammal = (
  commonName: string,
  scientificName: string,
  description: string,
  isSensitive = false,
): SpeciesSeed => ({ commonName, scientificName, group: 'mammal', description, isSensitive });

export const mammals: SpeciesSeed[] = [
  // primates
  mammal(
    'Rhesus Macaque',
    'Macaca mulatta',
    'A brown monkey with a reddish face and rump, common in north India. Lives in troops around temples, towns and forests. Keep food out of sight.',
  ),
  mammal(
    'Bonnet Macaque',
    'Macaca radiata',
    'A macaque of southern India with a cap of hair parted in the middle like a bonnet. Common around temples, roadsides and forests.',
  ),
  mammal(
    'Lion-tailed Macaque',
    'Macaca silenus',
    'A black macaque with a silver mane and a tufted tail, found only in rainforests of the Western Ghats. Endangered.',
    true,
  ),
  mammal(
    'Northern Plains Grey Langur',
    'Semnopithecus entellus',
    'A long-tailed grey monkey with a black face. Troops move through forests, temples and villages, feeding on leaves.',
  ),
  mammal(
    'Southern Plains Grey Langur',
    'Semnopithecus dussumieri',
    'A grey langur of central and southern India with a black face and long tail. Often seen near forest roads and temples.',
  ),

  // squirrels, bats and small mammals
  mammal(
    'Northern Palm Squirrel',
    'Funambulus pennantii',
    'A small squirrel with five pale stripes on its back. Very common in north Indian towns, chattering loudly from trees.',
  ),
  mammal(
    'Three-striped Palm Squirrel',
    'Funambulus palmarum',
    'A small squirrel with three pale back stripes, common in southern India. Lives in gardens, palms and trees near houses.',
  ),
  mammal(
    'Indian Giant Squirrel',
    'Ratufa indica',
    'A huge, colourful squirrel in maroon, cream and black. Leaps between tall forest trees in central and southern India.',
    true,
  ),
  mammal(
    'Indian Flying Fox',
    'Pteropus medius',
    "One of the world's largest bats. Hangs by day in noisy colonies on big trees and flies out at dusk to feed on fruit.",
  ),
  mammal(
    'Greater Short-nosed Fruit Bat',
    'Cynopterus sphinx',
    'A small fruit bat with a dog-like face and pale-edged ears. Roosts under palm leaves and in buildings in gardens.',
  ),
  mammal(
    'Indian Pipistrelle',
    'Pipistrellus coromandra',
    'A tiny insect-eating bat that flutters around street lights and houses at dusk.',
  ),
  mammal(
    'Asian House Shrew',
    'Suncus murinus',
    'A grey shrew with a pointed snout and a musky smell. Runs along walls at night hunting insects and gives a high clicking squeak.',
  ),
  mammal(
    'Indian Gerbil',
    'Tatera indica',
    'A large-eyed rodent with long hind legs and a long tufted tail. Lives in burrows in dry fields and scrub and comes out at night.',
  ),
  mammal(
    'Lesser Bandicoot Rat',
    'Bandicota bengalensis',
    'A large dark rat common in fields, drains and around houses. Digs deep burrows.',
  ),
  mammal(
    'Indian Hedgehog',
    'Paraechinus micropus',
    'A small spiny hedgehog with a dark face mask. Found in dry scrub and desert edges of north-west and peninsular India, mostly at night.',
  ),
  mammal(
    'Indian Hare',
    'Lepus nigricollis',
    'A brown hare with long ears and a dark patch on the neck. Seen in fields and scrub at dawn and dusk.',
  ),
  mammal(
    'Indian Crested Porcupine',
    'Hystrix indica',
    'A large rodent covered in long black and white quills. Comes out at night in scrub and forest edges, leaving dropped quills behind.',
  ),
  mammal(
    'Indian Pangolin',
    'Manis crassicaudata',
    'A scaly, ant-eating mammal that rolls into a ball when threatened. Mostly nocturnal. One of the most trafficked animals in the world.',
    true,
  ),

  // carnivores
  mammal(
    'Indian Grey Mongoose',
    'Urva edwardsii',
    'A grizzled grey mongoose with a long tail. Runs across roads and gardens and is famous for tackling snakes.',
  ),
  mammal(
    'Small Indian Mongoose',
    'Urva auropunctata',
    'A small, slender golden-brown mongoose. Found in gardens, farmland and scrub.',
  ),
  mammal(
    'Small Indian Civet',
    'Viverricula indica',
    'A cat-like animal with dark stripes and spots and a ringed tail. Active at night in farmland and village edges.',
  ),
  mammal(
    'Common Palm Civet',
    'Paradoxurus hermaphroditus',
    'A dark, cat-like animal with a masked face. Often lives in roofs and attics, coming out at night to eat fruit.',
  ),
  mammal(
    'Jungle Cat',
    'Felis chaus',
    'A tall, plain sandy cat with long legs and short tail. Hunts rodents in wetlands, reed beds and farmland, often in daylight.',
  ),
  mammal(
    'Golden Jackal',
    'Canis aureus',
    'A golden-grey wild dog that howls in groups at dusk. Lives near villages, farmland and forest edges.',
  ),
  mammal(
    'Indian Fox',
    'Vulpes bengalensis',
    'A small, slim fox with a black-tipped bushy tail. Lives in dry grassland and scrub and dens in burrows.',
  ),
  mammal(
    'Indian Grey Wolf',
    'Canis lupus pallipes',
    'A lean wolf of dry grasslands and scrub in central and western India. Rarely seen and often in conflict with herders.',
    true,
  ),
  mammal(
    'Dhole',
    'Cuon alpinus',
    'A rusty-red wild dog that hunts in packs. Found in forests of central India, the Western Ghats and the north-east.',
    true,
  ),
  mammal(
    'Striped Hyena',
    'Hyaena hyaena',
    'A shaggy grey animal with black stripes and a sloping back. Scavenges at night in dry, rocky country.',
    true,
  ),
  mammal(
    'Smooth-coated Otter',
    'Lutrogale perspicillata',
    'A large otter that lives in family groups along rivers and wetlands. Easily disturbed and targeted for its fur.',
    true,
  ),
  mammal(
    'Sloth Bear',
    'Melursus ursinus',
    'A shaggy black bear with a pale V on its chest. Digs out termite mounds in forests and rocky scrub. Can be dangerous when surprised.',
    true,
  ),
  mammal(
    'Asiatic Black Bear',
    'Ursus thibetanus',
    'A black bear with a white V on its chest, found in Himalayan and north-eastern forests.',
    true,
  ),
  mammal(
    'Leopard',
    'Panthera pardus',
    'A big cat with rosette spots that lives in forests, hills and even city edges. Mostly active at night and very secretive.',
    true,
  ),
  mammal(
    'Bengal Tiger',
    'Panthera tigris',
    "India's national animal, orange with black stripes. Lives in protected forests and grasslands. Never share exact locations.",
    true,
  ),
  mammal(
    'Asiatic Lion',
    'Panthera leo',
    'The only wild lions outside Africa, found in and around Gir in Gujarat. Males have a shorter mane than African lions.',
    true,
  ),

  // hoofed animals
  mammal(
    'Nilgai',
    'Boselaphus tragocamelus',
    "India's largest antelope. Males are blue-grey, females tawny. Common in farmland and scrub across north and central India.",
  ),
  mammal(
    'Blackbuck',
    'Antilope cervicapra',
    'An antelope of open grassland; males are black and white with long spiral horns. Protected and still poached.',
    true,
  ),
  mammal(
    'Chinkara',
    'Gazella bennettii',
    'A small, graceful gazelle of dry desert and scrub in western and central India.',
    true,
  ),
  mammal(
    'Chital',
    'Axis axis',
    'A deer with a bright, white-spotted coat. Herds are common in national parks and often feed near langurs.',
  ),
  mammal(
    'Sambar',
    'Rusa unicolor',
    "India's largest deer, dark brown with big rounded ears. Lives in forested hills and comes to water at night.",
    true,
  ),
  mammal(
    'Hog Deer',
    'Axis porcinus',
    'A small, stocky deer of tall grasslands in the north and north-east. Runs with its head low like a pig.',
    true,
  ),
  mammal(
    'Northern Red Muntjac',
    'Muntiacus vaginalis',
    'A small deer, also called the barking deer, for the dog-like bark it gives when alarmed. Found in forests.',
  ),
  mammal(
    'Indian Spotted Chevrotain',
    'Moschiola indica',
    'A tiny deer-like animal with white spots and stripes. Lives on forest floors and is mostly active at night.',
    true,
  ),
  mammal(
    'Wild Boar',
    'Sus scrofa',
    'A dark, bristly wild pig with tusks. Raids crops at night and is common at forest edges and farmland.',
  ),
  mammal(
    'Gaur',
    'Bos gaurus',
    'The largest wild cattle, dark with white "socks" and a big shoulder hump. Lives in forests of central and southern India.',
  ),
  mammal(
    'Asian Elephant',
    'Elephas maximus',
    'The largest land animal in Asia. Herds move through forests in the south, north-east and Himalayan foothills.',
    true,
  ),
  mammal(
    'Indian Rhinoceros',
    'Rhinoceros unicornis',
    'A one-horned rhino with folded, armour-like skin. Lives in grasslands of Assam, West Bengal and the Terai. Heavily poached.',
    true,
  ),
  mammal(
    'Ganges River Dolphin',
    'Platanista gangetica',
    "India's national aquatic animal. Almost blind, it finds food by sound in muddy rivers. Surfaces briefly to breathe.",
    true,
  ),
];
