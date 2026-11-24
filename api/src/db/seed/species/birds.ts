import type { SpeciesSeed } from './types.js';

const bird = (
  commonName: string,
  scientificName: string,
  description: string,
  isSensitive = false,
): SpeciesSeed => ({ commonName, scientificName, group: 'bird', description, isSensitive });

export const birds: SpeciesSeed[] = [
  // town and garden birds
  bird(
    'House Sparrow',
    'Passer domesticus',
    'A small brown bird that lives alongside people. Males have a grey crown and black bib, females are plain brown. Look around houses, markets and grain shops, though numbers have dropped in big cities.',
  ),
  bird(
    'Russet Sparrow',
    'Passer cinnamomeus',
    'A Himalayan cousin of the House Sparrow. Males have a bright chestnut back and crown. Found in hill villages and terraced fields, coming lower in winter.',
  ),
  bird(
    'Chestnut-shouldered Bush Sparrow',
    'Gymnoris xanthocollis',
    'A slim, plain sparrow of dry open woodland with a small yellow throat patch. Often heard chirping from tall trees in summer and nests in tree holes.',
  ),
  bird(
    'Common Myna',
    'Acridotheres tristis',
    'Brown with a black head, yellow bill and a bare yellow patch around the eye. Walks rather than hops and shows white wing patches in flight. Common in towns, parks and farmland.',
  ),
  bird(
    'Bank Myna',
    'Acridotheres ginginianus',
    'Greyer than the Common Myna, with a brick-red patch of bare skin behind the eye. Nests in holes in riverbanks and is common in north Indian towns and around livestock.',
  ),
  bird(
    'Jungle Myna',
    'Acridotheres fuscus',
    'A dark grey myna with a small tuft of feathers above the bill and a pale iris. Prefers wooded areas and hill towns more than its common cousin.',
  ),
  bird(
    'Common Hill Myna',
    'Gracula religiosa',
    'A glossy black myna with bright yellow wattles on the head and an orange bill. Lives in forest canopy and is an excellent mimic, which makes it a target of the pet trade.',
    true,
  ),
  bird(
    'Brahminy Starling',
    'Sturnia pagodarum',
    'A grey and orange starling with a black crest that it raises when calling. Seen in small groups in open country, gardens and on flowering trees.',
  ),
  bird(
    'Chestnut-tailed Starling',
    'Sturnia malabarica',
    'A grey starling with a rusty belly and tail. Gathers in noisy flocks on flowering silk-cotton and coral trees in late winter and spring.',
  ),
  bird(
    'Asian Pied Starling',
    'Gracupica contra',
    'A black and white starling with an orange-yellow eye patch. Feeds on wet grass and fields, often near cattle, and builds large untidy nests.',
  ),
  bird(
    'Rosy Starling',
    'Pastor roseus',
    'A winter visitor in large flocks. Adults are pink with a black head and wings, young birds are dull brown. Often seen on fruiting trees and over farmland.',
  ),
  bird(
    'Rose-ringed Parakeet',
    'Psittacula krameri',
    "India's most common parrot: bright green with a long tail. Males have a thin black and rose neck ring. Noisy flocks visit gardens, fields and city trees.",
  ),
  bird(
    'Alexandrine Parakeet',
    'Psittacula eupatria',
    'Like a large Rose-ringed Parakeet with a heavier red bill and a maroon patch on each shoulder. Lives in old wooded areas and is often caught for the pet trade.',
  ),
  bird(
    'Plum-headed Parakeet',
    'Psittacula cyanocephala',
    'A slim parakeet; males have a plum-red to purple head, females a grey head. Prefers wooded areas and gives a softer call than other parakeets.',
  ),
  bird(
    'Vernal Hanging Parrot',
    'Loriculus vernalis',
    'A tiny green parrot with a red rump that sleeps hanging upside down like a bat. Found in forests of the Western Ghats and the north-east, feeding on nectar and figs.',
  ),
  bird(
    'Red-vented Bulbul',
    'Pycnonotus cafer',
    'A dark bulbul with a short black crest and a bright red patch under the tail. One of the most common garden birds, cheerful and noisy.',
  ),
  bird(
    'Red-whiskered Bulbul',
    'Pycnonotus jocosus',
    'A bulbul with a tall pointed black crest, white cheeks and a small red whisker patch. Common in gardens and forest edges in the south and north-east.',
  ),
  bird(
    'Himalayan Bulbul',
    'Pycnonotus leucogenys',
    'A brown bulbul with white cheeks, a forward-curling crest and a yellow vent. Common in the Himalayan foothills and towns like Chandigarh in winter.',
  ),
  bird(
    'White-browed Bulbul',
    'Pycnonotus luteolus',
    'A plain olive bulbul with a white eyebrow. Skulks in dry scrub and hedges, and is more often heard than seen with its loud bubbling song.',
  ),
  bird(
    'Oriental Magpie-Robin',
    'Copsychus saularis',
    'A black and white bird that cocks its tail upright. Males sing beautifully from rooftops at dawn. Common in gardens across India.',
  ),
  bird(
    'Indian Robin',
    'Copsychus fulicatus',
    'A small dark bird that holds its tail cocked to show a rusty patch underneath. Males are glossy black, females brown. Hops about dry open ground and village edges.',
  ),
  bird(
    'Black Redstart',
    'Phoenicurus ochruros',
    'A winter visitor that constantly shivers its orange tail. Males are dark with an orange belly, females brown. Perches low on walls and bushes in open country.',
  ),
  bird(
    'Bluethroat',
    'Luscinia svecica',
    'A shy winter visitor of reed beds and wet fields. Males have a striking blue throat with a rusty spot. Look for it creeping at the edge of wetlands.',
  ),
  bird(
    'Jungle Babbler',
    'Argya striata',
    'Scruffy brown birds that move in noisy groups of about seven, often called "seven sisters". Common in gardens and light woodland.',
  ),
  bird(
    'Large Grey Babbler',
    'Argya malcolmi',
    'A grey-brown babbler with white outer tail feathers. Lives in groups in dry open country and village edges, chattering constantly.',
  ),
  bird(
    'Common Babbler',
    'Argya caudata',
    'A small streaky babbler with a long tail that runs through low bushes like a mouse. Found in dry scrub and field edges in small groups.',
  ),
  bird(
    'Yellow-billed Babbler',
    'Argya affinis',
    'A pale grey babbler with a creamy bill and pale eye, the southern counterpart of the Jungle Babbler. Common in gardens and scrub in peninsular India.',
  ),
  bird(
    'Puff-throated Babbler',
    'Pellorneum ruficeps',
    'A brown babbler with a spotted breast and rufous cap. Forages in leaf litter in forests and is best found by its loud whistled song.',
  ),
  bird(
    'Streaked Laughingthrush',
    'Trochalopteron lineatum',
    'A brown, finely streaked bird of Himalayan hill stations. Hops about gardens and hedges in pairs and is quite tame around people.',
  ),
  bird(
    'Ashy Prinia',
    'Prinia socialis',
    'A small warbler with a long cocked tail, grey above and buff below. Its loud "zit-zit" call is common in gardens and grassy patches.',
  ),
  bird(
    'Plain Prinia',
    'Prinia inornata',
    'A dull brown prinia with a long tail and pale eyebrow. Lives in tall grass and reeds, where it sings a buzzing, insect-like song.',
  ),
  bird(
    'Zitting Cisticola',
    'Cisticola juncidis',
    'A tiny streaky bird of grasslands and paddy fields. Easiest to notice in its bouncing display flight with a sharp "zit... zit" call.',
  ),
  bird(
    'Common Tailorbird',
    'Orthotomus sutorius',
    'A small green warbler with a rufous cap and a cocked tail. Stitches leaves together to make its nest. Very common in gardens, often heard before seen.',
  ),
  bird(
    'Common Chiffchaff',
    'Phylloscopus collybita',
    'A small dull warbler that visits in winter and constantly dips its tail. Look in bushes and low trees near water.',
  ),
  bird(
    'Greenish Warbler',
    'Phylloscopus trochiloides',
    'A small leaf warbler, greenish above with a pale eyebrow and a thin wing bar. A common winter visitor to wooded parks across India.',
  ),
  bird(
    'Indian White-eye',
    'Zosterops palpebrosus',
    'A tiny yellow-green bird with a white ring around the eye. Moves through trees in small flocks, feeding on insects and nectar.',
  ),
  bird(
    'Cinereous Tit',
    'Parus cinereus',
    'A grey and white tit with a black head, white cheeks and a black stripe down the belly. Common in wooded areas and hill stations.',
  ),
  bird(
    'Indian Yellow Tit',
    'Machlolophus aplonotus',
    'A crested tit, bright yellow with black markings. Found in open forests of peninsular and central India, often in mixed flocks.',
  ),
  bird(
    'Velvet-fronted Nuthatch',
    'Sitta frontalis',
    'A small blue nuthatch with a red bill and black forehead that creeps up and down tree trunks. Lives in forests and well-wooded areas.',
  ),
  bird(
    'Purple Sunbird',
    'Cinnyris asiaticus',
    'A tiny nectar feeder with a curved bill. Breeding males are glossy purple-black, females olive and yellow. Visits flowering shrubs in gardens.',
  ),
  bird(
    'Purple-rumped Sunbird',
    'Leptocoma zeylonica',
    'A sunbird of peninsular India; males have a maroon back, green crown and yellow belly. Very common in gardens and on hibiscus and other flowers.',
  ),
  bird(
    "Loten's Sunbird",
    'Cinnyris lotenius',
    'Similar to the Purple Sunbird but with a noticeably longer, curved bill. Found in southern India and Sri Lanka in gardens and coconut groves.',
  ),
  bird(
    'Pale-billed Flowerpecker',
    'Dicaeum erythrorhynchos',
    "One of India's smallest birds: plain olive-grey with a pale pink bill. Feeds on mistletoe berries high in trees.",
  ),
  bird(
    'Thick-billed Flowerpecker',
    'Dicaeum agile',
    'A tiny, streaky flowerpecker with a stout bill that flicks its tail from side to side. Lives in wooded areas and gardens with fruiting mistletoe.',
  ),
  bird(
    'Golden-fronted Leafbird',
    'Chloropsis aurifrons',
    'A leaf-green bird with a golden forehead and black throat. Blends into the canopy and is a skilled mimic of other birds.',
  ),
  bird(
    "Jerdon's Leafbird",
    'Chloropsis jerdoni',
    'An all-green leafbird; males have a black throat with a blue streak. Found in wooded gardens and forest edges across peninsular India.',
  ),
  bird(
    'Common Iora',
    'Aegithina tiphia',
    'A small yellow and green bird with white wing bars. Hunts insects in leafy trees and gives a long whistled call in gardens and groves.',
  ),
  bird(
    'Black Drongo',
    'Dicrurus macrocercus',
    'A glossy black bird with a long forked tail. Perches on wires and often rides on cattle to catch insects they disturb. Bold enough to chase crows and raptors.',
  ),
  bird(
    'Ashy Drongo',
    'Dicrurus leucophaeus',
    'A slate-grey drongo with a deep forked tail and red eye. Mostly seen in winter in wooded parks and forests.',
  ),
  bird(
    'Greater Racket-tailed Drongo',
    'Dicrurus paradiseus',
    'A black forest drongo with two long bare tail shafts ending in twisted rackets. An excellent mimic, often leading mixed flocks of birds.',
  ),
  bird(
    'Indian Golden Oriole',
    'Oriolus kundoo',
    'Males are brilliant yellow with a black eye stripe, females greener. Has a fluty whistle and stays hidden in leafy canopy, mainly in summer in the north.',
  ),
  bird(
    'Black-hooded Oriole',
    'Oriolus xanthornus',
    'A bright yellow oriole with a fully black head and pink bill. Lives in forests and wooded gardens and gives a liquid whistle.',
  ),
  bird(
    'Indian Paradise Flycatcher',
    'Terpsiphone paradisi',
    'Adult males have tail streamers up to twice their body length and come in white or rufous forms. Found in shady groves and gardens, usually near water.',
  ),
  bird(
    'White-throated Fantail',
    'Rhipidura albicollis',
    'A dark bird that constantly fans its tail and twists from side to side while hunting insects. Common in wooded gardens.',
  ),
  bird(
    "Tickell's Blue Flycatcher",
    'Cyornis tickelliae',
    'A blue flycatcher with an orange throat and breast. Sits quietly in shady undergrowth and sings a sweet, tinkling song.',
  ),
  bird(
    'Verditer Flycatcher',
    'Eumyias thalassinus',
    'An all turquoise-blue flycatcher. Breeds in the Himalaya and spreads across the plains in winter, often perching high on bare branches.',
  ),
  bird(
    'Taiga Flycatcher',
    'Ficedula albicilla',
    'A small winter visitor that flicks its tail to show white sides. Males in spring have an orange throat. Common in parks and gardens.',
  ),
  bird(
    'Long-tailed Shrike',
    'Lanius schach',
    'A shrike with a black mask, grey back and rufous sides. Perches on wires and bushes watching for insects and lizards, which it sometimes spikes on thorns.',
  ),
  bird(
    'Bay-backed Shrike',
    'Lanius vittatus',
    'A small shrike with a maroon back, black mask and white rump. Common in dry scrub and farmland, often perched on fences.',
  ),
  bird(
    'Small Minivet',
    'Pericrocotus cinnamomeus',
    'A small grey and orange bird that moves through treetops in busy flocks. Found in open woodland and wooded gardens.',
  ),
  bird(
    'Scarlet Minivet',
    'Pericrocotus speciosus',
    'Males are glowing scarlet and black, females yellow and grey. Flocks move through forest canopy calling softly.',
  ),
  bird(
    'Barn Swallow',
    'Hirundo rustica',
    'A glossy blue swallow with a red throat and long tail streamers. Mostly a winter visitor in India, gathering on wires and hunting over fields and water.',
  ),
  bird(
    'Wire-tailed Swallow',
    'Hirundo smithii',
    'A shiny blue swallow with a chestnut cap, white underparts and two very thin tail wires. Usually seen over rivers, canals and ponds.',
  ),
  bird(
    'Red-rumped Swallow',
    'Cecropis daurica',
    'A swallow with a rusty rump and collar and a deeply forked tail. Builds bottle-shaped mud nests under bridges and building ledges.',
  ),
  bird(
    'Dusky Crag Martin',
    'Ptyonoprogne concolor',
    'A dark brown martin with pale spots in the tail. Nests on buildings and cliffs and hunts insects around old monuments and city blocks.',
  ),
  bird(
    'Little Swift',
    'Apus affinis',
    'A small black swift with a white rump and square tail. Lives in noisy colonies under bridges and building eaves and almost never perches.',
  ),
  bird(
    'Asian Palm Swift',
    'Cypsiurus balasiensis',
    'A slim, grey-brown swift with a forked tail. Nests on palm leaves and flies fast around palms in towns and villages.',
  ),
  bird(
    'White-browed Wagtail',
    'Motacilla maderaspatensis',
    "India's largest wagtail, black and white with a white eyebrow. Lives along rivers and lakes all year and sings from rooftops near water.",
  ),
  bird(
    'White Wagtail',
    'Motacilla alba',
    'A grey, black and white wagtail that bobs its tail constantly. A common winter visitor along rivers, lakes and even city lawns.',
  ),
  bird(
    'Western Yellow Wagtail',
    'Motacilla flava',
    'A winter visitor with yellow underparts and a grey or olive back. Feeds in flocks on wet fields, often around grazing cattle.',
  ),
  bird(
    'Citrine Wagtail',
    'Motacilla citreola',
    'Males have a bright lemon-yellow head and grey back. A winter visitor to marshes and lake edges.',
  ),
  bird(
    'Grey Wagtail',
    'Motacilla cinerea',
    'A slim wagtail with a grey back, yellow underside and very long tail. Likes fast streams and shady paths, mostly in winter.',
  ),
  bird(
    'Paddyfield Pipit',
    'Anthus rufulus',
    'A streaky brown bird of short grass, fields and open ground. Runs on the ground and flies up with a thin "chip" call.',
  ),
  bird(
    'Ashy-crowned Sparrow-Lark',
    'Eremopterix griseus',
    'A small, stubby lark; males are black underneath with an ash-grey crown. Sits on bare fields and gives a song-flight over dry open country.',
  ),
  bird(
    'Crested Lark',
    'Galerida cristata',
    'A sandy lark with a spiky crest. Found in dry open country and fields in northern and western India.',
  ),
  bird(
    'Indian Bushlark',
    'Mirafra erythroptera',
    'A small lark with rufous wing patches. Sings in a fluttering display flight over scrub and dry grassland.',
  ),
  bird(
    'Oriental Skylark',
    'Alauda gulgula',
    'A streaky brown lark of grassland and fields. Hovers high in the sky while singing a long, sweet song.',
  ),
  bird(
    'Grey Bushchat',
    'Saxicola ferreus',
    'A Himalayan chat; males are grey with a dark mask, females brown. Comes down to foothill towns and scrub in winter.',
  ),
  bird(
    'Pied Bushchat',
    'Saxicola caprata',
    'Males are black with white wing and rump patches, females brown. Perches on bush tops and fence posts in open country.',
  ),
  bird(
    'Siberian Stonechat',
    'Saxicola maurus',
    'A winter visitor; males have a dark head and orange breast. Sits upright on reeds and grass stems in open fields.',
  ),
  bird(
    'Blue Rock Thrush',
    'Monticola solitarius',
    'Males are dark blue, females brown and scaly. A winter visitor to rocky hills, quarries and old buildings.',
  ),
  bird(
    'Orange-headed Thrush',
    'Geokichla citrina',
    'A thrush with a bright orange head and underparts. Shy, turning over leaf litter in shady gardens and forests.',
  ),
  bird(
    'Indian Blackbird',
    'Turdus simillimus',
    'An all dark thrush with an orange bill and eye-ring. Lives in hill forests of southern and western India and sings beautifully.',
  ),
  bird(
    'Malabar Whistling Thrush',
    'Myophonus horsfieldii',
    'A dark blue-black thrush with shiny blue shoulders. Lives along forest streams in the Western Ghats and is known for its whistling song at dawn.',
  ),
  bird(
    'Blue Whistling Thrush',
    'Myophonus caeruleus',
    'A large dark blue thrush with spangled feathers. Hops along Himalayan streams and gives a loud, human-like whistle.',
  ),
  bird(
    'Indian Pitta',
    'Pitta brachyura',
    'A plump, brightly coloured bird with green, blue, buff and a red vent. A shy summer visitor in the north that calls with a loud double whistle at dawn and dusk.',
  ),
  bird(
    'Baya Weaver',
    'Ploceus philippinus',
    'Breeding males have a bright yellow crown. Colonies weave hanging, retort-shaped nests from grass, often on palms over water.',
  ),
  bird(
    'Scaly-breasted Munia',
    'Lonchura punctulata',
    'A small brown finch with a scaled pattern on its breast. Moves in flocks through grass and gardens, feeding on seeds.',
  ),
  bird(
    'Tricoloured Munia',
    'Lonchura malacca',
    'A munia with a black head, chestnut back and white belly. Found in reed beds and paddy fields.',
  ),
  bird(
    'Indian Silverbill',
    'Euodice malabarica',
    'A pale brown finch with a silvery bill and dark pointed tail. Lives in small flocks in dry scrub and farmland.',
  ),
  bird(
    'Red Avadavat',
    'Amandava amandava',
    'A tiny finch; breeding males are bright red with white spots. Lives in tall grass near water and is often trapped for the pet trade.',
  ),
  bird(
    'Common Rosefinch',
    'Carpodacus erythrinus',
    'A sparrow-sized finch; males have a rosy red head and breast. A winter visitor to the plains, feeding in fields and bushes.',
  ),
  bird(
    'Rufous Treepie',
    'Dendrocitta vagabunda',
    'A long-tailed member of the crow family, rufous with a sooty head. Has loud, musical calls and raids gardens for fruit, insects and eggs.',
  ),
  bird(
    'Grey Treepie',
    'Dendrocitta formosae',
    'A grey and black treepie of the Himalayan foothills and north-east, with a long grey tail. Noisy, often in small groups.',
  ),
  bird(
    'Red-billed Blue Magpie',
    'Urocissa erythroryncha',
    'A spectacular blue magpie with a red bill and very long white-tipped tail. Found in Himalayan forests and hill stations.',
  ),
  bird(
    'House Crow',
    'Corvus splendens',
    'A grey-necked crow that lives wherever people do. Clever and noisy, it scavenges in towns, markets and railway stations.',
  ),
  bird(
    'Large-billed Crow',
    'Corvus macrorhynchos',
    'An all black crow with a heavy, arched bill and a deeper call than the House Crow. Common in villages, forests and hill stations.',
  ),

  // pigeons, doves, game birds
  bird(
    'Rock Pigeon',
    'Columba livia',
    'The familiar city pigeon, grey with an iridescent neck. Wild birds nest on cliffs and old forts, but most are feral birds living on buildings.',
  ),
  bird(
    'Yellow-footed Green Pigeon',
    'Treron phoenicopterus',
    'A green and grey pigeon with yellow-olive underparts and bright yellow feet. Flocks feed quietly on fruiting fig trees and are hard to spot in the leaves.',
  ),
  bird(
    'Laughing Dove',
    'Spilopelia senegalensis',
    'A small, rosy-brown dove with a chequered neck patch. Common in dry towns and gardens, giving a soft bubbling coo.',
  ),
  bird(
    'Spotted Dove',
    'Spilopelia chinensis',
    'A dove with a black neck patch covered in white spots. Common in gardens and wooded areas.',
  ),
  bird(
    'Eurasian Collared Dove',
    'Streptopelia decaocto',
    'A pale grey-brown dove with a thin black half-collar on the back of the neck. Common in dry open country and villages.',
  ),
  bird(
    'Red Collared Dove',
    'Streptopelia tranquebarica',
    'A small dove; males are brick-red with a grey head and black collar. Seen in open country and farmland.',
  ),
  bird(
    'Oriental Turtle Dove',
    'Streptopelia orientalis',
    'A dove with scaly, rufous-edged wing feathers and a striped neck patch. A winter visitor to wooded areas in the plains.',
  ),
  bird(
    'Indian Peafowl',
    'Pavo cristatus',
    "India's national bird. Males have a shimmering blue neck and a long train of eyespots that they fan out in display, mostly in the rains. Common near villages and farmland.",
    true,
  ),
  bird(
    'Red Junglefowl',
    'Gallus gallus',
    'The wild ancestor of the chicken. Males are red and gold with a long arching tail. Lives in forests of northern and central India and crows at dawn.',
  ),
  bird(
    'Grey Junglefowl',
    'Gallus sonneratii',
    'A junglefowl of peninsular India; males have grey, finely patterned feathers with yellow spots. Heard crowing in forests of the south.',
  ),
  bird(
    'Kalij Pheasant',
    'Lophura leucomelanos',
    'A pheasant of Himalayan forests; males are dark blue-black with a drooping crest. Often seen on forest roads in the early morning.',
  ),
  bird(
    'Grey Francolin',
    'Ortygornis pondicerianus',
    'A finely barred brown partridge with a buff throat. Runs between bushes in dry scrub and fields and calls loudly at dawn.',
  ),
  bird(
    'Jungle Bush Quail',
    'Perdicula asiatica',
    'A tiny, round quail that lives in groups in dry scrub and grassland. Bursts into flight from underfoot all at once.',
  ),

  // cuckoos, nightjars and other near-passerines
  bird(
    'Asian Koel',
    'Eudynamys scolopaceus',
    'Males are glossy black with a red eye, females spotted brown. Its loud "ku-oo" call rings out in summer. Lays its eggs in crow nests.',
  ),
  bird(
    'Greater Coucal',
    'Centropus sinensis',
    'A large black bird with chestnut wings and a red eye. Walks through undergrowth and gives a deep, booming "hoop-hoop" call.',
  ),
  bird(
    'Common Hawk-Cuckoo',
    'Hierococcyx varius',
    'Looks like a Shikra but is a cuckoo. Known as the "brain-fever bird" for its rising, repeated call in summer.',
  ),
  bird(
    'Pied Cuckoo',
    'Clamator jacobinus',
    'A black and white crested cuckoo. Its arrival in north India is said to announce the monsoon.',
  ),
  bird(
    'Indian Nightjar',
    'Caprimulgus asiaticus',
    'A night bird whose patterned feathers make it look like a dead leaf on the ground. Its call sounds like a pebble skipping on ice.',
  ),
  bird(
    'Indian Roller',
    'Coracias benghalensis',
    'Looks dull when perched but flashes brilliant blue wings in flight. Sits on wires along roads and fields, dropping onto insects.',
  ),
  bird(
    'Asian Green Bee-eater',
    'Merops orientalis',
    'A small green bird with a thin curved bill and long central tail pins. Hunts bees and dragonflies from wires in open country.',
  ),
  bird(
    'Blue-tailed Bee-eater',
    'Merops philippinus',
    'A larger bee-eater with a chestnut throat and blue tail. Hunts over water and often nests in colonies in sandy riverbanks.',
  ),
  bird(
    'Chestnut-headed Bee-eater',
    'Merops leschenaulti',
    'A bee-eater with a chestnut head and back and a yellow throat. Found near streams and forest edges.',
  ),
  bird(
    'Eurasian Hoopoe',
    'Upupa epops',
    'A pinkish-buff bird with a fan-shaped crest and black and white wings. Probes lawns and open ground with its long curved bill.',
  ),
  bird(
    'White-throated Kingfisher',
    'Halcyon smyrnensis',
    'A bright blue kingfisher with a chocolate head and a red bill. Often found away from water, hunting lizards and insects from wires.',
  ),
  bird(
    'Pied Kingfisher',
    'Ceryle rudis',
    'A black and white kingfisher that hovers over water before diving for fish. Common at lakes and rivers.',
  ),
  bird(
    'Common Kingfisher',
    'Alcedo atthis',
    'A small, jewel-like kingfisher, blue above and orange below. Darts low over ponds and streams and perches on twigs over water.',
  ),
  bird(
    'Stork-billed Kingfisher',
    'Pelargopsis capensis',
    'A large kingfisher with a huge red bill and a pale brown head. Lives along shaded rivers and mangroves.',
  ),
  bird(
    'Indian Grey Hornbill',
    'Ocyceros birostris',
    'A grey hornbill with a curved bill and casque. Flies with deep wing beats between fig trees in towns and woodland.',
  ),
  bird(
    'Malabar Pied Hornbill',
    'Anthracoceros coronatus',
    'A large black and white hornbill with a big yellow casque. Found in forests of the Western Ghats and central India.',
  ),
  bird(
    'Oriental Pied Hornbill',
    'Anthracoceros albirostris',
    'A black and white hornbill of the Himalayan foothills and north-east. Feeds on fruit and is often seen in noisy pairs.',
  ),
  bird(
    'Great Hornbill',
    'Buceros bicornis',
    'A huge hornbill with a yellow and black casque, found in the Western Ghats and north-eastern forests. Hunted for its casque and feathers, it needs large old trees to nest.',
    true,
  ),
  bird(
    'Coppersmith Barbet',
    'Psilopogon haemacephalus',
    'A small green barbet with a red forehead and yellow throat. Named for its "tuk-tuk-tuk" call, like a coppersmith hammering metal.',
  ),
  bird(
    'Brown-headed Barbet',
    'Psilopogon zeylanicus',
    'A large green barbet with a streaky brown head and orange eye patch. Its loud "kutroo-kutroo" call is a summer sound in many towns.',
  ),
  bird(
    'White-cheeked Barbet',
    'Psilopogon viridis',
    'A green barbet with a white cheek stripe, found in the Western Ghats and southern India. Calls loudly from fruiting trees.',
  ),
  bird(
    'Lineated Barbet',
    'Psilopogon lineatus',
    'A green barbet with a streaky head and breast. Found in the Himalayan foothills and the north-east.',
  ),
  bird(
    'Great Barbet',
    'Psilopogon virens',
    'The largest barbet, with a blue head and large pale bill. Its mournful calls echo through Himalayan forests.',
  ),
  bird(
    'Black-rumped Flameback',
    'Dinopium benghalense',
    'A woodpecker with a golden back, a red crest and a black rump. Common in gardens, groves and roadside trees.',
  ),
  bird(
    'Greater Flameback',
    'Chrysocolaptes guttacristatus',
    'A large woodpecker with a golden-red back and a long bill. Found in mature forests.',
  ),
  bird(
    'Yellow-crowned Woodpecker',
    'Leiopicus mahrattensis',
    'A small black and white woodpecker with a yellowish crown. Found in dry open woodland and scrub.',
  ),
  bird(
    'Brown-capped Pygmy Woodpecker',
    'Yungipicus nanus',
    "One of India's smallest woodpeckers, brown and white barred. Often joins mixed flocks in gardens and woodland.",
  ),

  // water birds
  bird(
    'Cattle Egret',
    'Bubulcus ibis',
    'A small white egret with a yellow bill that follows cattle and tractors for insects. Gets orange plumes on the head in the breeding season.',
  ),
  bird(
    'Little Egret',
    'Egretta garzetta',
    'A slim white egret with a black bill, black legs and yellow feet. Wades in shallow water at lakes and ponds.',
  ),
  bird(
    'Intermediate Egret',
    'Ardea intermedia',
    'A medium-sized white egret with a shorter yellow bill and a rounder head than the Great Egret. Found in wetlands and paddy fields.',
  ),
  bird(
    'Great Egret',
    'Ardea alba',
    'The largest white egret, with a long kinked neck and a yellow bill. Stands patiently in shallow water waiting for fish.',
  ),
  bird(
    'Grey Heron',
    'Ardea cinerea',
    'A tall grey heron with a black stripe over the eye. Stands motionless at the water edge before striking at fish.',
  ),
  bird(
    'Purple Heron',
    'Ardea purpurea',
    'A slender heron with a rusty, snake-like neck. Hides in reed beds and is often seen only when it flies.',
  ),
  bird(
    'Indian Pond Heron',
    'Ardeola grayii',
    'A brown, streaky heron that is easy to miss until it flies and shows bright white wings. Found at any pond, ditch or lake.',
  ),
  bird(
    'Black-crowned Night Heron',
    'Nycticorax nycticorax',
    'A stocky heron with a black cap and back and a red eye. Roosts in trees by day and feeds at dusk.',
  ),
  bird(
    'Painted Stork',
    'Mycteria leucocephala',
    'A large white stork with a yellow bill and pink feathers near the tail. Nests in colonies on trees in lakes and wetlands.',
  ),
  bird(
    'Asian Openbill',
    'Anastomus oscitans',
    'A grey-white stork with a gap between its bill halves, used to hold snails. Common in wetlands and paddy fields.',
  ),
  bird(
    'Woolly-necked Stork',
    'Ciconia episcopus',
    'A dark stork with a fluffy white neck. Found in wet fields and marshes, often in pairs.',
  ),
  bird(
    'Black-headed Ibis',
    'Threskiornis melanocephalus',
    'A white ibis with a bare black head and curved black bill. Probes mud in wetlands and fields.',
  ),
  bird(
    'Red-naped Ibis',
    'Pseudibis papillosa',
    'A dark ibis with a red patch on the back of its head. Feeds in dry fields and is often seen near villages.',
  ),
  bird(
    'Glossy Ibis',
    'Plegadis falcinellus',
    'A dark ibis that shines bronze and green in sunlight. Feeds in flocks in marshes and flooded fields.',
  ),
  bird(
    'Eurasian Spoonbill',
    'Platalea leucorodia',
    'A white wading bird with a long, spoon-shaped bill that it sweeps from side to side through shallow water.',
  ),
  bird(
    'Greater Flamingo',
    'Phoenicopterus roseus',
    'A tall pink-white bird with a bent pink bill. Gathers in large flocks in saline lakes, salt pans and coastal mudflats in winter.',
  ),
  bird(
    'Spot-billed Pelican',
    'Pelecanus philippensis',
    'A large greyish pelican with spots along its bill. Fishes in groups at large lakes and nests in colonies on tall trees.',
  ),
  bird(
    'Little Cormorant',
    'Microcarbo niger',
    'A small black cormorant that swims low in the water and dives for fish. Dries its wings on perches near any pond.',
  ),
  bird(
    'Great Cormorant',
    'Phalacrocorax carbo',
    'A large cormorant with a white cheek patch. Found at big lakes and rivers, especially in winter.',
  ),
  bird(
    'Oriental Darter',
    'Anhinga melanogaster',
    'Also called the snakebird: swims with only its thin neck above the water. Spears fish with its pointed bill.',
  ),
  bird(
    'Little Grebe',
    'Tachybaptus ruficollis',
    'A small, round water bird that dives often and pops up somewhere else. Found on ponds and lakes with plenty of plants.',
  ),
  bird(
    'Lesser Whistling Duck',
    'Dendrocygna javanica',
    'A brown duck that gives a whistling call in flight. Gathers in flocks on ponds and lakes with floating plants.',
  ),
  bird(
    'Indian Spot-billed Duck',
    'Anas poecilorhyncha',
    'A large brown duck with a yellow-tipped black bill and a red spot at its base. Common on lakes all year.',
  ),
  bird(
    'Bar-headed Goose',
    'Anser indicus',
    'A pale grey goose with two black bars on its white head. Flies over the Himalaya to spend winter on rivers and lakes in India.',
  ),
  bird(
    'Ruddy Shelduck',
    'Tadorna ferruginea',
    'An orange-brown duck with a paler head, also called the Brahminy Duck. Winters in pairs along rivers and lakes.',
  ),
  bird(
    'Northern Pintail',
    'Anas acuta',
    'A slender, elegant duck; males have a chocolate head and a long pointed tail. A common winter visitor to large wetlands.',
  ),
  bird(
    'Northern Shoveler',
    'Spatula clypeata',
    'A duck with a large spoon-shaped bill used to filter water. Males have a green head and chestnut sides. Winters on lakes.',
  ),
  bird(
    'Common Teal',
    'Anas crecca',
    'A small duck; males have a chestnut and green head. Gathers in large winter flocks on shallow wetlands.',
  ),
  bird(
    'Cotton Pygmy Goose',
    'Nettapus coromandelianus',
    'A tiny duck, mostly white with a dark cap. Found on ponds covered with water lilies.',
  ),
  bird(
    'Knob-billed Duck',
    'Sarkidiornis melanotos',
    'A large black and white duck; males have a big knob on the bill. Found on wetlands with trees nearby.',
  ),
  bird(
    'Eurasian Coot',
    'Fulica atra',
    'A black water bird with a white bill and forehead shield. Swims in large flocks on lakes in winter.',
  ),
  bird(
    'Grey-headed Swamphen',
    'Porphyrio poliocephalus',
    'A large purple-blue rail with a red bill and shield. Walks on floating plants at lake edges.',
  ),
  bird(
    'Common Moorhen',
    'Gallinula chloropus',
    'A dark water bird with a red and yellow bill that flicks its tail while swimming. Found in reedy ponds.',
  ),
  bird(
    'White-breasted Waterhen',
    'Amaurornis phoenicurus',
    'A dark grey rail with a white face and breast. Walks at the edge of ponds and ditches, giving loud croaking calls at dusk.',
  ),
  bird(
    'Pheasant-tailed Jacana',
    'Hydrophasianus chirurgus',
    'A jacana with a long curved tail in the breeding season. Walks on lily pads using its very long toes.',
  ),
  bird(
    'Bronze-winged Jacana',
    'Metopidius indicus',
    'A jacana with bronze-green wings and a white eyebrow. Walks over floating plants in ponds and lakes.',
  ),
  bird(
    'Black-winged Stilt',
    'Himantopus himantopus',
    'A black and white wader with very long pink legs. Common in shallow wetlands and salt pans.',
  ),
  bird(
    'Red-wattled Lapwing',
    'Vanellus indicus',
    'A wader with a red wattle and black and white face. Calls a loud "did-he-do-it" when disturbed. Found on open ground near water.',
  ),
  bird(
    'Little Ringed Plover',
    'Charadrius dubius',
    'A small plover with a black breast band and yellow eye-ring. Runs and stops on muddy and sandy shores.',
  ),
  bird(
    'Common Sandpiper',
    'Actitis hypoleucos',
    'A brown and white wader that bobs its tail constantly. Found along river banks and lake edges in winter.',
  ),
  bird(
    'Wood Sandpiper',
    'Tringa glareola',
    'A slim, spotted brown wader with pale legs. Feeds in small flocks in marshes and flooded fields in winter.',
  ),
  bird(
    'Green Sandpiper',
    'Tringa ochropus',
    'A dark wader with a white rump that shows when it flies up calling. Found at small ponds and ditches in winter.',
  ),
  bird(
    'Common Redshank',
    'Tringa totanus',
    'A wader with bright orange-red legs. Found on coastal mudflats and wetlands in winter.',
  ),
  bird(
    'Black-tailed Godwit',
    'Limosa limosa',
    'A tall wader with a long, straight bill and black tail band. Forms large flocks on wetlands in winter.',
  ),
  bird(
    'River Tern',
    'Sterna aurantia',
    'A grey and white tern with a yellow bill and black cap. Dives for fish along large rivers.',
  ),
  bird(
    'Brown-headed Gull',
    'Chroicocephalus brunnicephalus',
    'A winter gull with a brown hood in breeding season. Gathers at lakes, rivers and coasts, and is common at many ghats.',
  ),
  bird(
    'Sarus Crane',
    'Antigone antigone',
    "The world's tallest flying bird, grey with a red head. Lives in pairs in wetlands and farmland in north India and is easily disturbed at nests.",
    true,
  ),
  bird(
    'Demoiselle Crane',
    'Grus virgo',
    'A small, elegant grey crane with black neck feathers. Winters in large flocks in Rajasthan and Gujarat.',
  ),

  // birds of prey
  bird(
    'Black Kite',
    'Milvus migrans',
    'A brown raptor with a forked tail that circles over cities. Scavenges at dumps, markets and roads.',
  ),
  bird(
    'Black-winged Kite',
    'Elanus caeruleus',
    'A small pale grey hawk with black shoulders and red eyes. Hovers over grassland and fields hunting rodents.',
  ),
  bird(
    'Brahminy Kite',
    'Haliastur indus',
    'A chestnut raptor with a white head and breast. Common along coasts, rivers and harbours.',
  ),
  bird(
    'Shikra',
    'Accipiter badius',
    'A small grey hawk with a barred breast. Hunts birds and lizards in gardens and gives a loud "ti-tui" call.',
  ),
  bird(
    'Crested Serpent Eagle',
    'Spilornis cheela',
    'A dark eagle with a bold black and white crest and yellow face. Circles over forests calling loudly and hunts snakes.',
  ),
  bird(
    'Changeable Hawk-Eagle',
    'Nisaetus cirrhatus',
    'A large forest eagle that comes in pale and dark forms. Sits quietly in tall trees watching for prey.',
  ),
  bird(
    'Oriental Honey Buzzard',
    'Pernis ptilorhynchus',
    'A raptor with a small head and long neck that raids bee and wasp nests. Plumage varies a lot from pale to dark.',
  ),
  bird(
    'Western Marsh Harrier',
    'Circus aeruginosus',
    'A winter harrier that glides low over marshes and reed beds with wings held in a shallow V.',
  ),
  bird(
    'Steppe Eagle',
    'Aquila nipalensis',
    'A large brown eagle that spends winter in north India, often near rubbish dumps and carcasses.',
  ),
  bird(
    'Osprey',
    'Pandion haliaetus',
    'A fish-eating raptor with a white belly and dark eye stripe. Hovers over lakes and rivers before plunging feet first.',
  ),
  bird(
    'Common Kestrel',
    'Falco tinnunculus',
    'A small falcon that hovers in one spot over open ground. Mostly a winter visitor to the plains.',
  ),
  bird(
    'Peregrine Falcon',
    'Falco peregrinus',
    'The fastest bird in a dive, with a dark hood and barred chest. Sometimes nests on cliffs and tall buildings.',
    true,
  ),
  bird(
    'Egyptian Vulture',
    'Neophron percnopterus',
    'A small white vulture with a yellow face. Scavenges near villages and dumps. Endangered and easily disturbed at nests.',
    true,
  ),
  bird(
    'White-rumped Vulture',
    'Gyps bengalensis',
    'A dark vulture with a white rump patch. Once very common, now critically endangered after being poisoned by a cattle painkiller.',
    true,
  ),
  bird(
    'Indian Vulture',
    'Gyps indicus',
    'A large pale vulture that nests on cliffs and old forts. Critically endangered; every sighting matters.',
    true,
  ),
  bird(
    'Himalayan Griffon',
    'Gyps himalayensis',
    'A huge, pale vulture of the Himalaya that soars on mountain winds. Some come down to the northern plains in winter.',
    true,
  ),

  // owls
  bird(
    'Spotted Owlet',
    'Athene brama',
    'A small, white-spotted owl that lives in old trees and buildings, even in cities. Often seen at dusk calling in noisy pairs.',
    true,
  ),
  bird(
    'Jungle Owlet',
    'Glaucidium radiatum',
    'A small owl with fine barring all over. Active at dawn and dusk in forests and gives a rhythmic, rising call.',
    true,
  ),
  bird(
    'Indian Scops Owl',
    'Otus bakkamoena',
    'A small owl with ear tufts and bark-like camouflage. Roosts in tree holes and dense foliage in gardens and woods.',
    true,
  ),
  bird(
    'Barn Owl',
    'Tyto alba',
    'A pale owl with a heart-shaped white face. Hunts rats at night over fields and roosts in old buildings.',
    true,
  ),
  bird(
    'Indian Eagle-Owl',
    'Bubo bengalensis',
    'A large owl with ear tufts and orange eyes. Lives on rocky outcrops and ravines. Often killed or traded because of superstition.',
    true,
  ),
  bird(
    'Brown Fish Owl',
    'Ketupa zeylonensis',
    'A big owl with ear tufts that lives near rivers and lakes and hunts fish and frogs at night.',
    true,
  ),
  bird(
    'Mottled Wood Owl',
    'Strix ocellata',
    'A large owl with a finely patterned face and no ear tufts. Lives in groves of old trees around villages.',
    true,
  ),

  // grassland birds
  bird(
    'Great Indian Bustard',
    'Ardeotis nigriceps',
    'A very large, heavy grassland bird now found mainly in Rajasthan. Critically endangered with only a few hundred left.',
    true,
  ),
];
