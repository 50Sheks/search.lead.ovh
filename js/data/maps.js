/* Kinds of map, and who lives there: skies, biomes, ordinary enemies and giants */
'use strict';

/* ================= The arena ================= */

// fog, horizon, zenith, sunlight, light from below, light from above, then stars, fog thickness, how much drifts in the air
const SKIES = {
  'Moonlit': [[0.43, 0.54, 0.7], [0.21, 0.31, 0.48], [0.07, 0.115, 0.21], [0.5, 0.44, 0.33], [0.34, 0.4, 0.55], [0.5, 0.57, 0.71], 1, 1, 0.7],
  'Sunset': [[0.86, 0.62, 0.56], [0.72, 0.42, 0.5], [0.2, 0.17, 0.38], [0.78, 0.42, 0.22], [0.4, 0.35, 0.5], [0.5, 0.45, 0.61], 0.5, 1, 0.5],
  'Golden': [[0.88, 0.78, 0.64], [0.66, 0.68, 0.72], [0.26, 0.42, 0.64], [0.7, 0.55, 0.32], [0.4, 0.42, 0.52], [0.48, 0.52, 0.64], 0, 1, 0.4],
  'Midday': [[0.72, 0.82, 0.92], [0.42, 0.63, 0.86], [0.13, 0.34, 0.66], [0.56, 0.52, 0.44], [0.4, 0.46, 0.58], [0.47, 0.54, 0.66], 0, 0.9, 0.35],
  'Eerie green': [[0.46, 0.62, 0.53], [0.2, 0.39, 0.34], [0.05, 0.14, 0.14], [0.46, 0.52, 0.34], [0.31, 0.43, 0.43], [0.45, 0.59, 0.58], 0.8, 1.2, 0.6],
  'Blood-moon': [[0.5, 0.29, 0.32], [0.3, 0.12, 0.18], [0.09, 0.04, 0.09], [0.72, 0.34, 0.26], [0.34, 0.28, 0.38], [0.5, 0.42, 0.5], 1, 1.1, 0.6],
  'Whiteout': [[0.74, 0.79, 0.85], [0.68, 0.74, 0.81], [0.52, 0.6, 0.7], [0.28, 0.27, 0.25], [0.45, 0.49, 0.56], [0.56, 0.6, 0.67], 0, 2.1, 1],
  'High-noon': [[0.93, 0.84, 0.68], [0.6, 0.76, 0.88], [0.16, 0.42, 0.74], [0.72, 0.62, 0.44], [0.46, 0.38, 0.3], [0.46, 0.5, 0.56], 0, 0.75, 0.15],
  'Dust-storm': [[0.86, 0.68, 0.45], [0.82, 0.64, 0.42], [0.6, 0.5, 0.4], [0.5, 0.4, 0.26], [0.46, 0.36, 0.26], [0.54, 0.46, 0.36], 0, 1.9, 1],
  'Red-dusk': [[0.95, 0.6, 0.36], [0.86, 0.4, 0.3], [0.25, 0.16, 0.36], [0.82, 0.44, 0.2], [0.4, 0.3, 0.34], [0.46, 0.4, 0.5], 0.4, 0.9, 0.2],
  'Starlit': [[0.3, 0.34, 0.46], [0.14, 0.2, 0.36], [0.04, 0.07, 0.16], [0.44, 0.42, 0.4], [0.3, 0.3, 0.38], [0.44, 0.46, 0.58], 1, 0.9, 0.1],
  'Misty': [[0.7, 0.77, 0.74], [0.6, 0.71, 0.72], [0.4, 0.54, 0.62], [0.42, 0.4, 0.32], [0.38, 0.42, 0.38], [0.54, 0.6, 0.58], 0, 1.7, 0.4],
  'Autumn': [[0.9, 0.76, 0.56], [0.66, 0.7, 0.72], [0.28, 0.44, 0.62], [0.72, 0.54, 0.3], [0.4, 0.36, 0.32], [0.5, 0.5, 0.52], 0, 1, 1],
  'Paradise': [[0.8, 0.92, 0.97], [0.36, 0.74, 0.94], [0.06, 0.42, 0.82], [0.78, 0.7, 0.5], [0.46, 0.48, 0.46], [0.54, 0.62, 0.7], 0, 0.65, 0.4],
  'Tropic dusk': [[1, 0.74, 0.58], [0.98, 0.56, 0.52], [0.36, 0.3, 0.62], [0.86, 0.52, 0.3], [0.48, 0.4, 0.44], [0.56, 0.5, 0.58], 0.2, 0.75, 0.6],
  'Neon': [[0.27, 0.19, 0.38], [0.4, 0.15, 0.4], [0.05, 0.05, 0.15], [0.34, 0.34, 0.52], [0.36, 0.3, 0.44], [0.42, 0.4, 0.6], 0.5, 0.8, 1],
  'Overcast': [[0.66, 0.7, 0.75], [0.55, 0.6, 0.67], [0.42, 0.48, 0.57], [0.36, 0.36, 0.37], [0.42, 0.43, 0.46], [0.6, 0.63, 0.68], 0, 1, 1],
  'Rush-hour': [[1, 0.72, 0.5], [0.94, 0.55, 0.44], [0.3, 0.32, 0.56], [0.88, 0.55, 0.32], [0.44, 0.38, 0.42], [0.54, 0.5, 0.58], 0.15, 0.9, 0.2]
};
// Where a search takes place. Certain words in it settle the matter; otherwise it's down to the seed.
const BIOMES = {
  arctic: { title: 'Arctic', words: /\b(snow\w*|ice|icy|arctic|polar|penguins?|winter|frozen|christmas|igloos?)\b/, skies: ['Moonlit', 'Sunset', 'Golden', 'Midday', 'Eerie green', 'Blood-moon', 'Whiteout'], locals: 'Penguins', crowd: 'penguins', one: 'penguin', den: 'igloo', dens: 'igloos',
    ground: [0.92, 0.95, 1], alt: [0.92, 0.95, 1], rock: [0.36, 0.42, 0.53], grain: 0, dust: [0.95, 0.97, 1], bounce: [0.72, 0.78, 0.88], top: [0.93, 0.96, 1], track: [0.76, 0.82, 0.93], ball: [0.96, 0.98, 1], splat: ['#fff', '#dbe7f7'],
    flora: ['pines', 'pines', 'pines', 'crystals', 'snowmen', 'stones'], second: 'pines', edge: 'pines', wall: 'block', trees: 1, motes: [1, [1, 1, 1], 1, 1] },
  desert: { title: 'Desert town', words: /\b(deserts?|sand\w*|cactus|cacti|cowboys?|west\w*|snakes?|armadillos?|dunes?|texas|hot)\b/, skies: ['High-noon', 'High-noon', 'Dust-storm', 'Red-dusk', 'Starlit'], locals: 'Townsfolk', crowd: 'desert critters', one: 'armadillo', den: 'burrow', dens: 'adobe huts',
    ground: [0.87, 0.67, 0.42], alt: [0.78, 0.52, 0.31], rock: [0.62, 0.32, 0.2], grain: 0.16, dust: [0.86, 0.7, 0.48], bounce: [0.74, 0.58, 0.38], top: [0.9, 0.72, 0.48], track: [0.66, 0.47, 0.28], ball: [0.55, 0.42, 0.3], splat: ['#e2bd85', '#b98a52'],
    flora: ['cactus', 'cactus', 'hoodoo', 'dead'], second: 'cactus', edge: 'hoodoo', wall: 'adobe', trees: 0.7, blocks: [[0.8, 0.55, 0.36], [0.86, 0.68, 0.48], [0.72, 0.44, 0.3], [0.88, 0.78, 0.62]], leaf: [0.24, 0.34, 0.4, 0.3], motes: [0.35, [0.88, 0.72, 0.5], 0.25, 4],
    bosses: ['dillo', 'snake', 'scorpion'], giants: { narwhal: { title: w => `${w} the Lost Narwhal`, does: 'bursts up from under the sand', coat: [0.72, 0.5, 0.32] }, yeti: { title: w => `${w} the Dune Ape`, coat: [0.82, 0.64, 0.42] }, mammoth: { coat: [0.55, 0.36, 0.22] } } },
  forest: { title: 'Forest', words: /\b(forests?|woods?|woodland|trees?|bears?|owls?|cougars?|camping|squirrels?|autumn)\b/, skies: ['Misty', 'Midday', 'Golden', 'Autumn', 'Autumn', 'Moonlit'], locals: 'Locals', crowd: 'woodland creatures', one: 'squirrel', den: 'cabin', dens: 'log cabins',
    ground: [0.34, 0.46, 0.2], alt: [0.42, 0.33, 0.2], rock: [0.38, 0.37, 0.34], grain: 0.3, dust: [0.48, 0.38, 0.24], bounce: [0.32, 0.38, 0.22], top: [0.36, 0.5, 0.2], track: [0.27, 0.2, 0.13], ball: [0.5, 0.3, 0.12], splat: ['#7a5a34', '#513a20'],
    flora: ['pines', 'oaks', 'oaks', 'birches', 'toadstools'], second: 'pines', edge: 'pines', wall: 'log', trees: 2, blocks: [[0.4, 0.27, 0.17], [0.34, 0.23, 0.16], [0.46, 0.34, 0.24]], leaf: [0.24, 0.36, 0.42, 0.22], motes: [0.2, [0.85, 0.5, 0.16], 0.45, 1],
    bosses: ['bear', 'cat', 'critter'], giants: { narwhal: { title: w => `${w} the Mole Narwhal`, does: 'bursts up from under the leaves', coat: [0.34, 0.26, 0.22] }, yeti: { title: w => `${w} the Bigfoot`, coat: [0.36, 0.23, 0.14] } } },
  tropics: { title: 'Tropical island', words: /\b(tropic\w*|islands?|beach\w*|jungles?|lagoons?|palms?|hawaii|caribbean|pirates?|parrots?|coconuts?|holidays?|swamps?|bogs?|marsh\w*|frogs?|gators?|alligators?|crocodiles?|bayou|mud\w*|florida|shrek)\b/, skies: ['Paradise', 'Paradise', 'Paradise', 'Midday', 'Golden', 'Tropic dusk'], locals: 'Islanders', crowd: 'island critters', one: 'frog', den: 'beach hut', dens: 'beach huts',
    ground: [0.95, 0.85, 0.6], alt: [0.44, 0.7, 0.26], rock: [0.62, 0.56, 0.46], grain: 0.14, dust: [0.94, 0.85, 0.62], bounce: [0.7, 0.72, 0.5], top: [0.5, 0.74, 0.3], track: [0.78, 0.66, 0.43], ball: [0.5, 0.32, 0.18], splat: ['#f0dba6', '#cfae6c'], wet: true,
    flora: ['palms', 'palms', 'palms', 'ferns'], second: 'ferns', edge: 'palms', wall: 'log', trees: 1.5, blocks: [[0.8, 0.66, 0.4], [0.72, 0.56, 0.34], [0.66, 0.62, 0.36]], leaf: [0.26, 0.36, 0.55, 0.32], motes: [0.1, [1, 0.6, 0.75], 0.3, 1],
    bosses: ['gator', 'frog', 'turtle'], giants: { narwhal: { title: w => `${w} the Lagoon Narwhal`, does: 'bursts up from under the sand', coat: [0.2, 0.55, 0.62] }, yeti: { title: w => `${w} the Jungle Ape`, coat: [0.34, 0.24, 0.16] }, mammoth: { coat: [0.5, 0.36, 0.22] } } },
  city: { title: 'City', words: /\b(cit(y|ies)|town|urban|downtown|streets?|skyscrapers?|skyline|london|new york|nyc|manhattan|tokyo|paris|chicago|manchester|taxis?|traffic|subway|metro|neon|offices?|rats?|pigeons?|raccoons?)\b/, skies: ['Neon', 'Neon', 'Rush-hour', 'Overcast', 'Midday', 'Golden'], locals: 'Locals', crowd: 'city pests', one: 'rat', den: 'subway entrance', dens: 'subway entrances',
    ground: [0.53, 0.53, 0.55], alt: [0.42, 0.42, 0.44], rock: [0.17, 0.175, 0.19], grain: 0.1, dust: [0.62, 0.61, 0.6], bounce: [0.32, 0.32, 0.36], top: [0.34, 0.52, 0.24], track: [0.05, 0.05, 0.06], ball: [0.1, 0.1, 0.12], splat: ['#4a4d55', '#23252b'],
    flora: ['oaks', 'birches'], second: 'oaks', edge: 'oaks', wall: 'block', trees: 1, blocks: [[0.16, 0.34, 0.26], [0.2, 0.26, 0.4], [0.42, 0.16, 0.14]], leaf: [0.25, 0.33, 0.4, 0.27], motes: [0.3, [0.7, 0.78, 0.9], 0.3, 1],
    bosses: ['bin', 'cat', 'critter'], giants: { narwhal: { title: w => `${w} the Sewer Narwhal`, does: 'bursts up through the road', coat: [0.34, 0.44, 0.3] }, yeti: { title: w => `${w} the Rooftop Ape`, coat: [0.2, 0.17, 0.17] }, mammoth: { coat: [0.4, 0.4, 0.44] } } }
};
// All of them at once: a city with a forest, a desert town and the seaside round it. Laid out by world/regions.js. It isn't in the list above, as it takes its parts from the rest
const MIXED = { ...BIOMES.city, title: 'City, forest, desert and seaside', words: /\b(mix\w*|corners?|regions?|everything|everywhere|worlds?|grimsby|cleethorpes|lincolnshire|seaside|funfairs?|piers?|trawlers?)\b/, skies: ['Golden', 'Golden', 'Midday', 'High-noon', 'Sunset', 'Rush-hour', 'Tropic dusk'],
  locals: 'Locals', crowd: 'local wildlife', one: 'gull', den: 'den', dens: 'dens', ground: [0.53, 0.53, 0.55], grain: 0.2, bounce: [0.44, 0.42, 0.36], motes: [0.15, [0.9, 0.85, 0.75], 0.3, 1], bosses: ['cat', 'dillo', 'crab', 'bear'],
  giants: { narwhal: { title: w => `${w} the Seaside Narwhal`, does: 'bursts up from underneath you', coat: [0.2, 0.55, 0.62] }, yeti: { title: w => `${w} the Forest Ape`, coat: [0.36, 0.23, 0.14] } } };

const LAYOUTS = { scatter: 'badlands', rings: 'stone circle', grid: 'maze', lanes: 'trenches', fort: 'fortress', forest: 'forest' };
// What each kind of penguin is called, does, and is worth
const KINDS = {
  peck: { noun: 'Waddler', does: 'pecks', speed: 4.2, worth: 100, moves: [] },
  lob: { noun: 'Lobber', does: 'throws things', speed: 3.6, worth: 125, moves: ['throw'] },
  slide: { noun: 'Slider', does: 'belly-slides', speed: 4.4, worth: 150, moves: ['slide'] },
  hop: { noun: 'Hopper', does: 'leaps', speed: 3.9, worth: 150, moves: ['hop'] },
  boom: { noun: 'Popper', does: 'explodes', speed: 5, worth: 125, moves: [] }
};
// The rest of the Arctic. mid is the height of the body's middle, girth its half-width.
const WILD = {
  fox: { noun: 'Fox', does: 'snipes from range', body: 'fox', hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.4], scale: [1.05, 1.4], rest: [2.5, 4.5] },
  bear: { noun: 'Bear', does: 'soaks up damage and charges', body: 'bear', hp: 520, speed: 3.4, worth: 400, dmg: 28, moves: ['slide'], share: [0.18, 0.42], scale: [1.05, 1.5], rest: [3, 5] },
  owl: { noun: 'Owl', does: 'swoops from the sky', body: 'owl', hp: 60, speed: 10, worth: 200, dmg: 6, moves: [], share: [0.2, 0.5], scale: [0.95, 1.5], rest: [4, 7] },
  postie: { noun: 'Postie', title: 'Nigel the Postie', does: 'delivers himself, explosively. Shoot the dynamite', body: 'walrus', boom: true, trigger: 2.9, reach: 6.8, fuse: 0.95, hp: 130, speed: 4.7, worth: 300, dmg: 30, moves: [], share: [0.22, 0.45], scale: [1.05, 1.2], rest: [3, 5] }
};
// Newcomers, on their own random stream. pack = how many turn up together.
const PACK = {
  chick: { noun: 'Chick', does: 'mobs you in packs', body: 'penguin', hp: 22, speed: 7.2, worth: 40, dmg: 5, moves: [], share: [0.45, 0.7], scale: [0.5, 0.62], rest: [2, 3], pack: 6, coat: [0.5, 0.53, 0.58] },
  wolf: { noun: 'Wolf', does: 'circles, then lunges', body: 'wolf', hp: 90, speed: 7.4, worth: 200, dmg: 13, moves: ['hop'], share: [0.3, 0.5], scale: [1.05, 1.35], rest: [1.3, 2.4], pack: 3 },
  hare: { noun: 'Hare', does: 'zigzags and boxes', body: 'hare', hp: 45, speed: 6.8, worth: 150, dmg: 8, moves: [], share: [0.3, 0.5], scale: [1, 1.3], rest: [2, 3], pack: 3 },
  snowman: { noun: 'Snowman', does: 'splits into little ones', body: 'snowman', hp: 170, speed: 3.6, worth: 250, dmg: 13, moves: ['throw'], share: [0.2, 0.36], scale: [1.05, 1.35], rest: [2, 3.4], splits: 3, coat: [0.93, 0.95, 1] },
  crab: { noun: 'Crab', does: 'is bulletproof from the front', body: 'crab', hp: 190, speed: 5, worth: 300, dmg: 15, moves: [], share: [0.16, 0.3], scale: [1.1, 1.5], rest: [2, 3], armour: 0.3 },
  seal: { noun: 'Seal', does: 'drops mortars on you', body: 'seal', hp: 130, speed: 3.6, worth: 300, dmg: 22, moves: [], share: [0.1, 0.18], scale: [1.1, 1.4], rest: [3, 4.6] }
};
const FEW = { postie: 3, fox: 2, bear: 4, seal: 3, crab: 5, owl: 5 };          // most alive at once
const FRAME = { penguin: { mid: 0.75, girth: 0.42, nose: 0.46 }, fox: { mid: 0.65, girth: 0.4, nose: 0.9 }, bear: { mid: 0.95, girth: 0.72, nose: 1.65 }, owl: { mid: 0, girth: 0.45, nose: 0.7 }, walrus: { mid: 0.9, girth: 0.52, nose: 0.6 }, wolf: { mid: 0.75, girth: 0.4, nose: 0.95 }, hare: { mid: 0.55, girth: 0.3, nose: 0.4 }, snowman: { mid: 0.85, girth: 0.52, nose: 0.6 }, crab: { mid: 0.5, girth: 0.75, nose: 0.8 }, seal: { mid: 0.55, girth: 0.5, nose: 0.8 },
  snake: { mid: 0.3, girth: 0.34, nose: 0.75, crown: [0.78, 0.62] }, dillo: { mid: 0.42, girth: 0.4, nose: 0.75, crown: [0.72, 0.62] }, scorpion: { mid: 0.4, girth: 0.6, nose: 0.9, crown: [0.62, 0.35] }, cactus: { mid: 0.9, girth: 0.42, nose: 0.5 }, critter: { mid: 0.5, girth: 0.3, nose: 0.4, crown: [1.28, 0.08] },
  cat: { mid: 0.75, girth: 0.42, nose: 1.1, crown: [1.27, 0.68] }, bin: { mid: 0.65, girth: 0.44, nose: 0.5, crown: [1.42, 0.05] }, cone: { mid: 0.6, girth: 0.36, nose: 0.4 }, meter: { mid: 0.9, girth: 0.32, nose: 0.4 }, frog: { mid: 0.4, girth: 0.42, nose: 0.55, crown: [0.95, 0.1] }, gator: { mid: 0.36, girth: 0.55, nose: 1.5, crown: [0.68, 0.72] }, turtle: { mid: 0.5, girth: 0.62, nose: 0.9, crown: [0.86, 0.85] } };
// Who lives outside the Arctic. `kind` borrows another animal's behaviour; `common` ones make up the swarms.
const NATIVES = {
  desert: {
    dillo: { noun: 'Armadillo', does: 'rolls at you', body: 'dillo', common: 1, hp: 130, speed: 4.4, worth: 150, dmg: 12, moves: ['slide'], share: [0.9, 1.4], scale: [0.95, 1.35], rest: [1.6, 2.8], armour: 0.5, coat: [0.6, 0.46, 0.36], belly: [0.86, 0.7, 0.58] },
    snake: { noun: 'Rattlesnake', does: 'rattles, then strikes', body: 'snake', common: 1, hp: 60, speed: 5.6, worth: 125, dmg: 12, moves: ['hop'], share: [0.8, 1.3], scale: [1.2, 1.7], rest: [1.4, 2.6], pack: 2, coat: [0.66, 0.5, 0.26], belly: [0.34, 0.22, 0.12] },
    meerkat: { noun: 'Meerkat', does: 'mobs you in gangs', body: 'critter', skin: 'meerkat', common: 1, hp: 26, speed: 7, worth: 45, dmg: 5, moves: [], share: [0.4, 0.65], scale: [0.75, 0.95], rest: [2, 3], pack: 5, coat: [0.76, 0.58, 0.38], belly: [0.93, 0.84, 0.68] },
    scorpion: { noun: 'Scorpion', does: 'flings venom', body: 'scorpion', kind: 'lob', common: 1, hp: 120, speed: 4.6, worth: 200, dmg: 12, moves: ['throw'], share: [0.4, 0.7], scale: [1.1, 1.5], rest: [2, 3.2], coat: [0.36, 0.16, 0.1], belly: [0.62, 0.3, 0.14] },
    cactus: { noun: 'Cactus', does: 'hugs you, explosively', body: 'cactus', common: 1, boom: true, hp: 90, speed: 4.8, worth: 150, dmg: 12, moves: [], share: [0.3, 0.6], scale: [0.95, 1.3], rest: [2, 3], coat: [0.26, 0.5, 0.24], belly: [0.7, 0.36, 0.22] },
    coyote: { noun: 'Coyote', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 85, speed: 7.4, worth: 200, dmg: 12, moves: ['hop'], share: [0.3, 0.5], scale: [0.95, 1.2], rest: [1.3, 2.4], pack: 3, coat: [0.72, 0.56, 0.38], belly: [0.9, 0.8, 0.66] },
    fennec: { noun: 'Fennec', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1, 1.3], rest: [2.5, 4.5], coat: [0.9, 0.76, 0.54], belly: [0.98, 0.94, 0.86] },
    vulture: { noun: 'Vulture', does: 'swoops from the sky', body: 'owl', skin: 'vulture', few: 5, hp: 75, speed: 9.5, worth: 200, dmg: 7, moves: [], share: [0.2, 0.42], scale: [1.2, 1.7], rest: [4, 7], coat: [0.15, 0.12, 0.12], belly: [0.24, 0.2, 0.19] }
  },
  forest: {
    squirrel: { noun: 'Squirrel', does: 'mobs you in gangs', body: 'critter', skin: 'squirrel', common: 1, hp: 24, speed: 7.4, worth: 40, dmg: 5, moves: [], share: [0.45, 0.7], scale: [0.65, 0.85], rest: [2, 3], pack: 6, coat: [0.66, 0.32, 0.14], belly: [0.94, 0.84, 0.7] },
    nutter: { noun: 'Acorn Lobber', does: 'throws acorns', body: 'critter', skin: 'squirrel', kind: 'lob', common: 1, hp: 80, speed: 4.6, worth: 125, dmg: 9, moves: ['throw'], share: [0.6, 1], scale: [1.05, 1.35], rest: [1.6, 2.8], coat: [0.44, 0.42, 0.42], belly: [0.9, 0.88, 0.84] },
    cougar: { noun: 'Cougar', does: 'pounces', body: 'cat', common: 1, hp: 150, speed: 6.4, worth: 225, dmg: 15, moves: ['hop'], share: [0.6, 1], scale: [1.05, 1.35], rest: [1.5, 2.6], coat: [0.74, 0.5, 0.28], belly: [0.94, 0.86, 0.74] },
    skunk: { noun: 'Skunk', does: 'goes off', body: 'critter', skin: 'skunk', common: 1, boom: true, hp: 70, speed: 5.2, worth: 125, dmg: 12, moves: [], share: [0.35, 0.65], scale: [0.95, 1.2], rest: [2, 3], coat: [0.07, 0.07, 0.08], belly: [0.95, 0.95, 0.95] },
    grizzly: { noun: 'Bear', does: 'soaks up damage and charges', body: 'bear', few: 5, hp: 520, speed: 3.6, worth: 400, dmg: 28, moves: ['slide'], share: [0.25, 0.5], scale: [1.05, 1.5], rest: [2.6, 4.4], coat: [0.33, 0.2, 0.12], belly: [0.62, 0.45, 0.3] },
    hooter: { noun: 'Owl', does: 'swoops from the trees', body: 'owl', few: 6, hp: 60, speed: 10, worth: 200, dmg: 6, moves: [], share: [0.3, 0.55], scale: [1, 1.5], rest: [3.5, 6], coat: [0.42, 0.3, 0.2], belly: [0.82, 0.7, 0.52] },
    redfox: { noun: 'Fox', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1.05, 1.35], rest: [2.5, 4.5], coat: [0.8, 0.32, 0.08], belly: [0.97, 0.93, 0.88] },
    timber: { noun: 'Wolf', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 95, speed: 7.4, worth: 200, dmg: 13, moves: ['hop'], share: [0.3, 0.5], scale: [1.05, 1.35], rest: [1.3, 2.4], pack: 3, coat: [0.4, 0.38, 0.38], belly: [0.8, 0.78, 0.75] }
  },
  tropics: {
    frog: { noun: 'Tree Frog', does: 'leaps at you in gangs', body: 'frog', common: 1, hp: 40, speed: 5.6, worth: 75, dmg: 8, moves: ['hop'], share: [0.6, 0.9], scale: [0.9, 1.3], rest: [1, 2], pack: 4, coat: [0.2, 0.78, 0.2], belly: [1, 0.72, 0.25] },
    gator: { noun: 'Crocodile', does: 'lunges, jaws first', body: 'gator', common: 1, hp: 210, speed: 4.4, worth: 250, dmg: 19, moves: ['slide'], share: [0.6, 1], scale: [0.95, 1.4], rest: [1.6, 2.8], coat: [0.36, 0.52, 0.22], belly: [0.88, 0.84, 0.56] },
    toad: { noun: 'Cane Toad', does: 'swells up and bursts', body: 'frog', skin: 'toad', common: 1, boom: true, hp: 80, speed: 5, worth: 125, dmg: 12, moves: [], share: [0.35, 0.65], scale: [1.2, 1.6], rest: [2, 3], coat: [0.72, 0.5, 0.24], belly: [0.95, 0.85, 0.56] },
    moccasin: { noun: 'Jungle Snake', does: 'spits venom', body: 'snake', kind: 'lob', common: 1, hp: 65, speed: 5, worth: 150, dmg: 10, moves: ['throw'], share: [0.5, 0.8], scale: [1.2, 1.7], rest: [1.8, 3], coat: [0.2, 0.7, 0.4], belly: [0.98, 0.85, 0.2] },
    turtle: { noun: 'Sea Turtle', does: 'is bulletproof from the front', body: 'turtle', few: 6, hp: 230, speed: 3.6, worth: 300, dmg: 17, moves: [], share: [0.2, 0.36], scale: [1.1, 1.5], rest: [2, 3], armour: 0.3, coat: [0.24, 0.52, 0.42], belly: [0.46, 0.34, 0.18] },
    parrot: { noun: 'Parrot', does: 'swoops from the palms', body: 'owl', few: 7, hp: 45, speed: 10.5, worth: 125, dmg: 5, moves: [], share: [0.3, 0.5], scale: [0.85, 1.2], rest: [2.8, 5], pack: 2, coat: [0.88, 0.14, 0.12], belly: [0.98, 0.78, 0.15] },
    beachcrab: { noun: 'Beach Crab', does: 'is bulletproof from the front', body: 'crab', kind: 'crab', common: 1, few: 6, hp: 150, speed: 5, worth: 225, dmg: 13, moves: [], share: [0.3, 0.5], scale: [0.95, 1.4], rest: [2, 3], armour: 0.3, coat: [0.95, 0.38, 0.16], belly: [1, 0.86, 0.66] },
    raccoon: { noun: 'Mongoose', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1.05, 1.35], rest: [2.5, 4.5], coat: [0.68, 0.5, 0.3], belly: [0.96, 0.9, 0.76] }
  },
  city: {
    rat: { noun: 'Rat', does: 'mobs you in packs', body: 'critter', skin: 'rat', common: 1, hp: 24, speed: 7.4, worth: 40, dmg: 5, moves: [], share: [0.5, 0.75], scale: [0.65, 0.85], rest: [2, 3], pack: 7, coat: [0.36, 0.33, 0.34], belly: [0.72, 0.62, 0.6] },
    trash: { noun: 'Raccoon', does: 'throws bin bags', body: 'critter', skin: 'raccoon', kind: 'lob', common: 1, hp: 85, speed: 4.8, worth: 125, dmg: 9, moves: ['throw'], share: [0.5, 0.9], scale: [1.05, 1.4], rest: [1.6, 2.8], coat: [0.46, 0.46, 0.5], belly: [0.84, 0.83, 0.82] },
    wheelie: { noun: 'Wheelie Bin', does: 'rolls at you, lid first', body: 'bin', common: 1, hp: 170, speed: 4.6, worth: 200, dmg: 14, moves: ['slide'], share: [0.6, 1], scale: [1, 1.4], rest: [1.6, 2.8], armour: 0.5, coat: [0.12, 0.42, 0.24], belly: [0.1, 0.3, 0.18] },
    alley: { noun: 'Alley Cat', does: 'pounces', body: 'cat', common: 1, hp: 80, speed: 6.8, worth: 150, dmg: 11, moves: ['hop'], share: [0.5, 0.9], scale: [0.8, 1.05], rest: [1.4, 2.4], pack: 2, coat: [0.86, 0.5, 0.2], belly: [0.97, 0.88, 0.76] },
    cone: { noun: 'Traffic Cone', does: 'goes off', body: 'cone', common: 1, boom: true, hp: 70, speed: 5.2, worth: 125, dmg: 12, moves: [], share: [0.35, 0.65], scale: [1, 1.35], rest: [2, 3], pack: 2, coat: [1, 0.36, 0.05], belly: [0.95, 0.95, 0.93] },
    meter: { noun: 'Parking Meter', does: 'throws its change at you', body: 'meter', kind: 'lob', common: 1, hp: 120, speed: 4.2, worth: 200, dmg: 12, moves: ['throw'], toss: [1, 0.76, 0.2], share: [0.35, 0.6], scale: [1.05, 1.35], rest: [2, 3.2], coat: [0.46, 0.5, 0.56], belly: [0.2, 0.22, 0.26] },
    stray: { noun: 'Stray Dog', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 90, speed: 7.4, worth: 200, dmg: 12, moves: ['hop'], share: [0.3, 0.5], scale: [0.95, 1.25], rest: [1.3, 2.4], pack: 3, coat: [0.5, 0.38, 0.27], belly: [0.85, 0.76, 0.62] },
    cityfox: { noun: 'Urban Fox', does: 'snipes from range', body: 'fox', kind: 'fox', few: 2, hp: 75, speed: 5.5, worth: 250, dmg: 24, moves: [], share: [0.18, 0.36], scale: [1.05, 1.35], rest: [2.5, 4.5], coat: [0.74, 0.34, 0.14], belly: [0.93, 0.9, 0.87] },
    pigeon: { noun: 'Pigeon', does: 'swoops for your chips', body: 'owl', skin: 'pigeon', few: 7, hp: 40, speed: 10, worth: 100, dmg: 5, moves: [], share: [0.35, 0.6], scale: [0.85, 1.2], rest: [2.8, 5], pack: 3, coat: [0.48, 0.51, 0.58], belly: [0.62, 0.64, 0.7] },
    drone: { noun: 'Delivery Drone', does: 'drops parcels on you', body: 'owl', skin: 'drone', drops: true, few: 4, hp: 90, speed: 9, worth: 200, dmg: 9, moves: [], toss: [0.72, 0.5, 0.3], share: [0.18, 0.34], scale: [1.1, 1.4], rest: [2.4, 4], coat: [0.9, 0.91, 0.94], belly: [0.72, 0.5, 0.3] }
  }
};
NATIVES.coast = {
  gull: { noun: 'Seagull', does: 'swoops for your chips', body: 'owl', skin: 'pigeon', few: 8, hp: 55, speed: 10.5, worth: 125, dmg: 6, moves: [], share: [0.5, 0.8], scale: [1.2, 1.6], rest: [2.6, 4.6], pack: 2, coat: [0.93, 0.94, 0.95], belly: [0.62, 0.66, 0.72] },
  pincher: { ...NATIVES.tropics.beachcrab, noun: 'Pier Crab', share: [0.6, 0.9] },
  sealion: { ...PACK.seal, noun: 'Donna Nook Seal', kind: 'seal', few: 3, coat: [0.46, 0.45, 0.44], belly: [0.78, 0.76, 0.72] },
  soggy: { noun: 'Soggy Dog', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', common: 1, hp: 85, speed: 7.2, worth: 175, dmg: 11, moves: ['hop'], share: [0.5, 0.8], scale: [0.95, 1.2], rest: [1.4, 2.6], pack: 3, coat: [0.62, 0.45, 0.26], belly: [0.9, 0.82, 0.68] }
};
// A few from each for the map with everything on it. They keep to their own part of it
NATIVES.mix = Object.fromEntries(Object.entries({ city: ['rat', 'trash', 'wheelie', 'pigeon', 'cityfox'], forest: ['squirrel', 'cougar', 'grizzly', 'hooter'], desert: ['dillo', 'snake', 'scorpion', 'cactus', 'vulture'], coast: ['gull', 'pincher', 'sealion', 'soggy'] }).flatMap(([land, ids]) => ids.map(id => [id, { ...NATIVES[land][id], land }])));
// Giants that wander the map whatever round it is. Sizes are in metres; `odds` is how often each is the one that turns up.
const GIANTS = {
  slop: { body: 'robot', title: () => 'Slopulus Maximus', does: 'an 11 m bin lorry that stands up', hp: 12000, worth: 5000, dmg: 34, sight: 85, odds: 0.34, mid: 6, girth: 2.3, nose: 2.5, scarf: [0.55, 0.95, 0.15], coat: [0.36, 0.44, 0.16] },
  mammoth: { body: 'mammoth', title: w => `${w} the Mammoth`, does: 'charges', hp: 5200, worth: 2500, dmg: 30, sight: 60, odds: 0.22, mid: 2.4, girth: 1.7, nose: 3, scarf: [0.75, 0.4, 0.15], coat: [0.34, 0.2, 0.12] },
  yeti: { body: 'yeti', title: w => `${w} the Yeti`, does: 'leaps and throws boulders', hp: 3800, worth: 2200, dmg: 24, sight: 65, odds: 0.22, mid: 2.4, girth: 1.2, nose: 1.3, scarf: [0.4, 0.75, 1], coat: [0.82, 0.89, 0.96] },
  narwhal: { body: 'narwhal', title: w => `${w} the Narwhal`, does: 'bursts up from under the snow', hp: 3200, worth: 2200, dmg: 26, sight: 70, odds: 0.22, mid: 0.9, girth: 1.1, nose: 2, scarf: [0.7, 0.5, 1], coat: [0.36, 0.44, 0.56] },
  baron: { body: 'ram', title: () => 'Baa-ron Goldfleece', does: 'a ram in a sheepskin coat who throws his jewellery', hp: 4600, worth: 3000, dmg: 26, sight: 75, odds: 0.3, mid: 2.2, girth: 1.25, nose: 1.4, scarf: [1, 0.78, 0.2], coat: [0.78, 0.29, 0.07] }
};
const MOODS = ['Grumpy', 'Furious', 'Smug', 'Feral', 'Jaded', 'Peckish', 'Sleepless', 'Rowdy', 'Bitter', 'Unpaid', 'Greasy', 'Haunted', 'Posh', 'Damp', 'Caffeinated', 'Vengeful', 'Suspicious', 'Overdue'];
const HATS = ['none', 'none', 'beanie', 'party', 'top', 'horns', 'band'];
const RANKS = ['Emperor', 'Empress', 'Baron', 'Professor', 'Grand Duke', 'Admiral', 'Supreme Leader', 'Saint', 'Doctor', 'Chief Executive'];
