/* Kinds of map: skies, biomes and how they are laid out. Who lives there is in foes.js */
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
  arctic: { title: 'Arctic', words: /\b(snow\w*|ice|icy|arctic|polar|penguins?|winter|frozen|christmas|igloos?)\b/, skies: ['Moonlit', 'Sunset', 'Golden', 'Midday', 'Eerie green', 'Blood-moon', 'Whiteout'], crowd: 'soldiers, bears and dinosaurs', one: 'polar bear', den: 'igloo', dens: 'igloos',
    ground: [0.92, 0.95, 1], alt: [0.92, 0.95, 1], rock: [0.36, 0.42, 0.53], grain: 0, dust: [0.95, 0.97, 1], bounce: [0.72, 0.78, 0.88], top: [0.93, 0.96, 1], track: [0.76, 0.82, 0.93], ball: [0.96, 0.98, 1], splat: ['#fff', '#dbe7f7'],
    flora: ['pines', 'pines', 'pines', 'crystals', 'snowmen', 'stones'], second: 'pines', edge: 'pines', wall: 'block', trees: 1, motes: [1, [1, 1, 1], 1, 1] },
  desert: { title: 'Desert town', words: /\b(deserts?|sand\w*|cactus|cacti|cowboys?|west\w*|snakes?|armadillos?|dunes?|texas|hot)\b/, skies: ['High-noon', 'High-noon', 'Dust-storm', 'Red-dusk', 'Starlit'], crowd: 'soldiers, scorpions and dinosaurs', one: 'machine gunner', den: 'burrow', dens: 'adobe huts',
    ground: [0.87, 0.67, 0.42], alt: [0.78, 0.52, 0.31], rock: [0.62, 0.32, 0.2], grain: 0.16, dust: [0.86, 0.7, 0.48], bounce: [0.74, 0.58, 0.38], top: [0.9, 0.72, 0.48], track: [0.66, 0.47, 0.28], ball: [0.55, 0.42, 0.3], splat: ['#e2bd85', '#b98a52'],
    flora: ['cactus', 'cactus', 'hoodoo', 'dead'], second: 'cactus', edge: 'hoodoo', wall: 'adobe', trees: 0.7, blocks: [[0.8, 0.55, 0.36], [0.86, 0.68, 0.48], [0.72, 0.44, 0.3], [0.88, 0.78, 0.62]], leaf: [0.24, 0.34, 0.4, 0.3], motes: [0.35, [0.88, 0.72, 0.5], 0.25, 4] },
  forest: { title: 'Forest', words: /\b(forests?|woods?|woodland|trees?|bears?|owls?|cougars?|camping|squirrels?|autumn)\b/, skies: ['Misty', 'Midday', 'Golden', 'Autumn', 'Autumn', 'Moonlit'], crowd: 'soldiers, wolves and dinosaurs', one: 'velociraptor', den: 'cabin', dens: 'log cabins',
    ground: [0.34, 0.46, 0.2], alt: [0.42, 0.33, 0.2], rock: [0.38, 0.37, 0.34], grain: 0.3, dust: [0.48, 0.38, 0.24], bounce: [0.32, 0.38, 0.22], top: [0.36, 0.5, 0.2], track: [0.27, 0.2, 0.13], ball: [0.5, 0.3, 0.12], splat: ['#7a5a34', '#513a20'],
    flora: ['pines', 'oaks', 'oaks', 'birches', 'toadstools'], second: 'pines', edge: 'pines', wall: 'log', trees: 2, blocks: [[0.4, 0.27, 0.17], [0.34, 0.23, 0.16], [0.46, 0.34, 0.24]], leaf: [0.24, 0.36, 0.42, 0.22], motes: [0.2, [0.85, 0.5, 0.16], 0.45, 1] },
  tropics: { title: 'Tropical island', words: /\b(tropic\w*|islands?|beach\w*|jungles?|lagoons?|palms?|hawaii|caribbean|pirates?|parrots?|coconuts?|holidays?|swamps?|bogs?|marsh\w*|frogs?|gators?|alligators?|crocodiles?|bayou|mud\w*|florida|shrek)\b/, skies: ['Paradise', 'Paradise', 'Paradise', 'Midday', 'Golden', 'Tropic dusk'], crowd: 'soldiers, crocodiles and dinosaurs', one: 'spinosaurus', den: 'beach hut', dens: 'beach huts',
    ground: [0.95, 0.85, 0.6], alt: [0.44, 0.7, 0.26], rock: [0.62, 0.56, 0.46], grain: 0.14, dust: [0.94, 0.85, 0.62], bounce: [0.7, 0.72, 0.5], top: [0.5, 0.74, 0.3], track: [0.78, 0.66, 0.43], ball: [0.5, 0.32, 0.18], splat: ['#f0dba6', '#cfae6c'], wet: true,
    flora: ['palms', 'palms', 'palms', 'ferns'], second: 'ferns', edge: 'palms', wall: 'log', trees: 1.5, blocks: [[0.8, 0.66, 0.4], [0.72, 0.56, 0.34], [0.66, 0.62, 0.36]], leaf: [0.26, 0.36, 0.55, 0.32], motes: [0.1, [1, 0.6, 0.75], 0.3, 1] },
  city: { title: 'City', words: /\b(cit(y|ies)|town|urban|downtown|streets?|skyscrapers?|skyline|london|new york|nyc|manhattan|tokyo|paris|chicago|manchester|taxis?|traffic|subway|metro|neon|offices?|rats?|pigeons?|raccoons?)\b/, skies: ['Neon', 'Neon', 'Rush-hour', 'Overcast', 'Midday', 'Golden'], crowd: 'soldiers, zoo animals and dinosaurs', one: 'riot trooper', den: 'subway entrance', dens: 'subway entrances',
    ground: [0.53, 0.53, 0.55], alt: [0.42, 0.42, 0.44], rock: [0.17, 0.175, 0.19], grain: 0.1, dust: [0.62, 0.61, 0.6], bounce: [0.32, 0.32, 0.36], top: [0.34, 0.52, 0.24], track: [0.05, 0.05, 0.06], ball: [0.1, 0.1, 0.12], splat: ['#4a4d55', '#23252b'],
    flora: ['oaks', 'birches'], second: 'oaks', edge: 'oaks', wall: 'block', trees: 1, blocks: [[0.16, 0.34, 0.26], [0.2, 0.26, 0.4], [0.42, 0.16, 0.14]], leaf: [0.25, 0.33, 0.4, 0.27], motes: [0.3, [0.7, 0.78, 0.9], 0.3, 1] }
};
// All of them at once: a city with a forest, a desert town and the seaside round it. Laid out by world/regions.js. It isn't in the list above, as it takes its parts from the rest
const MIXED = { ...BIOMES.city, title: 'City, forest, desert and seaside', words: /\b(mix\w*|corners?|regions?|everything|everywhere|worlds?|grimsby|cleethorpes|lincolnshire|seaside|funfairs?|piers?|trawlers?)\b/, skies: ['Golden', 'Golden', 'Midday', 'High-noon', 'Sunset', 'Rush-hour', 'Tropic dusk'],
  crowd: 'soldiers, seagulls and dinosaurs', one: 'trained seagull', den: 'den', dens: 'dens', ground: [0.53, 0.53, 0.55], grain: 0.2, bounce: [0.44, 0.42, 0.36], motes: [0.15, [0.9, 0.85, 0.75], 0.3, 1] };

const LAYOUTS = { scatter: 'badlands', rings: 'stone circle', grid: 'maze', lanes: 'trenches', fort: 'fortress', forest: 'forest' };
