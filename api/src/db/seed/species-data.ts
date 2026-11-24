type SpeciesSeed = {
  commonName: string;
  scientificName: string;
  group: 'bird' | 'mammal' | 'reptile' | 'amphibian' | 'insect' | 'other';
  isSensitive?: boolean;
};

// common wildlife around chandigarh, edit freely and re-run `pnpm db:seed`
// sensitive = poached, trafficked or easily disturbed, so their exact location stays hidden
export const speciesData: SpeciesSeed[] = [
  // birds
  { commonName: 'House Sparrow', scientificName: 'Passer domesticus', group: 'bird' },
  { commonName: 'Common Myna', scientificName: 'Acridotheres tristis', group: 'bird' },
  { commonName: 'Bank Myna', scientificName: 'Acridotheres ginginianus', group: 'bird' },
  { commonName: 'Brahminy Starling', scientificName: 'Sturnia pagodarum', group: 'bird' },
  { commonName: 'Asian Pied Starling', scientificName: 'Gracupica contra', group: 'bird' },
  { commonName: 'Rose-ringed Parakeet', scientificName: 'Psittacula krameri', group: 'bird' },
  { commonName: 'Alexandrine Parakeet', scientificName: 'Psittacula eupatria', group: 'bird' },
  { commonName: 'Plum-headed Parakeet', scientificName: 'Psittacula cyanocephala', group: 'bird' },
  {
    commonName: 'Indian Peafowl',
    scientificName: 'Pavo cristatus',
    group: 'bird',
    isSensitive: true,
  },
  { commonName: 'Grey Francolin', scientificName: 'Ortygornis pondicerianus', group: 'bird' },
  { commonName: 'Red-vented Bulbul', scientificName: 'Pycnonotus cafer', group: 'bird' },
  { commonName: 'Himalayan Bulbul', scientificName: 'Pycnonotus leucogenys', group: 'bird' },
  { commonName: 'White-throated Kingfisher', scientificName: 'Halcyon smyrnensis', group: 'bird' },
  { commonName: 'Pied Kingfisher', scientificName: 'Ceryle rudis', group: 'bird' },
  { commonName: 'Common Kingfisher', scientificName: 'Alcedo atthis', group: 'bird' },
  { commonName: 'Asian Koel', scientificName: 'Eudynamys scolopaceus', group: 'bird' },
  { commonName: 'Greater Coucal', scientificName: 'Centropus sinensis', group: 'bird' },
  { commonName: 'Black Kite', scientificName: 'Milvus migrans', group: 'bird' },
  { commonName: 'Shikra', scientificName: 'Accipiter badius', group: 'bird' },
  { commonName: 'Cattle Egret', scientificName: 'Bubulcus ibis', group: 'bird' },
  { commonName: 'Little Egret', scientificName: 'Egretta garzetta', group: 'bird' },
  { commonName: 'Indian Pond Heron', scientificName: 'Ardeola grayii', group: 'bird' },
  { commonName: 'Little Cormorant', scientificName: 'Microcarbo niger', group: 'bird' },
  { commonName: 'Indian Spot-billed Duck', scientificName: 'Anas poecilorhyncha', group: 'bird' },
  {
    commonName: 'White-breasted Waterhen',
    scientificName: 'Amaurornis phoenicurus',
    group: 'bird',
  },
  { commonName: 'Red-wattled Lapwing', scientificName: 'Vanellus indicus', group: 'bird' },
  { commonName: 'Indian Grey Hornbill', scientificName: 'Ocyceros birostris', group: 'bird' },
  { commonName: 'Coppersmith Barbet', scientificName: 'Psilopogon haemacephalus', group: 'bird' },
  { commonName: 'Brown-headed Barbet', scientificName: 'Psilopogon zeylanicus', group: 'bird' },
  { commonName: 'Black-rumped Flameback', scientificName: 'Dinopium benghalense', group: 'bird' },
  { commonName: 'Eurasian Hoopoe', scientificName: 'Upupa epops', group: 'bird' },
  { commonName: 'Asian Green Bee-eater', scientificName: 'Merops orientalis', group: 'bird' },
  { commonName: 'Purple Sunbird', scientificName: 'Cinnyris asiaticus', group: 'bird' },
  { commonName: 'Oriental Magpie-Robin', scientificName: 'Copsychus saularis', group: 'bird' },
  { commonName: 'Indian Robin', scientificName: 'Copsychus fulicatus', group: 'bird' },
  { commonName: 'Black Drongo', scientificName: 'Dicrurus macrocercus', group: 'bird' },
  { commonName: 'Jungle Babbler', scientificName: 'Argya striata', group: 'bird' },
  { commonName: 'Ashy Prinia', scientificName: 'Prinia socialis', group: 'bird' },
  { commonName: 'Common Tailorbird', scientificName: 'Orthotomus sutorius', group: 'bird' },
  { commonName: 'Rufous Treepie', scientificName: 'Dendrocitta vagabunda', group: 'bird' },
  { commonName: 'House Crow', scientificName: 'Corvus splendens', group: 'bird' },
  { commonName: 'Large-billed Crow', scientificName: 'Corvus macrorhynchos', group: 'bird' },
  { commonName: 'Rock Pigeon', scientificName: 'Columba livia', group: 'bird' },
  { commonName: 'Laughing Dove', scientificName: 'Spilopelia senegalensis', group: 'bird' },
  { commonName: 'Eurasian Collared Dove', scientificName: 'Streptopelia decaocto', group: 'bird' },
  { commonName: 'Spotted Owlet', scientificName: 'Athene brama', group: 'bird', isSensitive: true },
  { commonName: 'Barn Owl', scientificName: 'Tyto alba', group: 'bird', isSensitive: true },
  {
    commonName: 'Indian Eagle-Owl',
    scientificName: 'Bubo bengalensis',
    group: 'bird',
    isSensitive: true,
  },

  // mammals
  { commonName: 'Rhesus Macaque', scientificName: 'Macaca mulatta', group: 'mammal' },
  {
    commonName: 'Northern Plains Grey Langur',
    scientificName: 'Semnopithecus entellus',
    group: 'mammal',
  },
  { commonName: 'Northern Palm Squirrel', scientificName: 'Funambulus pennantii', group: 'mammal' },
  { commonName: 'Indian Flying Fox', scientificName: 'Pteropus medius', group: 'mammal' },
  { commonName: 'Indian Hare', scientificName: 'Lepus nigricollis', group: 'mammal' },
  { commonName: 'Indian Grey Mongoose', scientificName: 'Urva edwardsii', group: 'mammal' },
  { commonName: 'Golden Jackal', scientificName: 'Canis aureus', group: 'mammal' },
  { commonName: 'Nilgai', scientificName: 'Boselaphus tragocamelus', group: 'mammal' },
  { commonName: 'Wild Boar', scientificName: 'Sus scrofa', group: 'mammal' },
  { commonName: 'Indian Crested Porcupine', scientificName: 'Hystrix indica', group: 'mammal' },
  { commonName: 'Sambar', scientificName: 'Rusa unicolor', group: 'mammal', isSensitive: true },
  { commonName: 'Leopard', scientificName: 'Panthera pardus', group: 'mammal', isSensitive: true },
  {
    commonName: 'Indian Pangolin',
    scientificName: 'Manis crassicaudata',
    group: 'mammal',
    isSensitive: true,
  },

  // reptiles
  { commonName: 'Oriental Garden Lizard', scientificName: 'Calotes versicolor', group: 'reptile' },
  {
    commonName: 'Yellow-bellied House Gecko',
    scientificName: 'Hemidactylus flaviviridis',
    group: 'reptile',
  },
  { commonName: 'Indian Rat Snake', scientificName: 'Ptyas mucosa', group: 'reptile' },
  { commonName: 'Spectacled Cobra', scientificName: 'Naja naja', group: 'reptile' },
  { commonName: 'Common Krait', scientificName: 'Bungarus caeruleus', group: 'reptile' },
  { commonName: "Russell's Viper", scientificName: 'Daboia russelii', group: 'reptile' },
  {
    commonName: 'Bengal Monitor',
    scientificName: 'Varanus bengalensis',
    group: 'reptile',
    isSensitive: true,
  },
  {
    commonName: 'Indian Flapshell Turtle',
    scientificName: 'Lissemys punctata',
    group: 'reptile',
    isSensitive: true,
  },

  // amphibians
  {
    commonName: 'Asian Common Toad',
    scientificName: 'Duttaphrynus melanostictus',
    group: 'amphibian',
  },
  { commonName: 'Indian Bullfrog', scientificName: 'Hoplobatrachus tigerinus', group: 'amphibian' },
  { commonName: 'Skittering Frog', scientificName: 'Euphlyctis cyanophlyctis', group: 'amphibian' },

  // insects
  { commonName: 'Plain Tiger', scientificName: 'Danaus chrysippus', group: 'insect' },
  { commonName: 'Common Crow (butterfly)', scientificName: 'Euploea core', group: 'insect' },
  { commonName: 'Common Jezebel', scientificName: 'Delias eucharis', group: 'insect' },
  { commonName: 'Lime Butterfly', scientificName: 'Papilio demoleus', group: 'insect' },
  { commonName: 'Common Mormon', scientificName: 'Papilio polytes', group: 'insect' },
  { commonName: 'Blue Pansy', scientificName: 'Junonia orithya', group: 'insect' },
  { commonName: 'Common Grass Yellow', scientificName: 'Eurema hecabe', group: 'insect' },
  { commonName: 'Giant Honey Bee', scientificName: 'Apis dorsata', group: 'insect' },
  { commonName: 'Ground Skimmer', scientificName: 'Diplacodes trivialis', group: 'insect' },
  { commonName: 'Pied Paddy Skimmer', scientificName: 'Neurothemis tullia', group: 'insect' },
  {
    commonName: 'Seven-spotted Ladybird',
    scientificName: 'Coccinella septempunctata',
    group: 'insect',
  },
];
