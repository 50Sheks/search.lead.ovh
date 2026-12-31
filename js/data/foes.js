/* Everybody you fight, and everything that lives here: the army, its beasts and machines, wildlife, dinosaurs, mini bosses and bosses */
'use strict';

/* What each of them can have. Sizes in metres, before scale:
   does: for the pause menu and the test map. side: army and wild fight each other as well as you; neither of those is only after you.
   from: the first round it's in. share: how common. few: most alive at once. pack: how many turn up together. where: kinds of map, or sites, it needs.
   gun: [which, rounds in a burst, seconds between them, seconds between bursts, how wide it goes]. stay: nearest and furthest it likes to be.
   armour: how much of a shot from the front gets through; plated: from anywhere. weak: hitting its first sphere hurts this many times more.
   kind: what it does with itself (see js/game/troops.js, wild.js and heavy.js). kit: what it wears. moves: a big one's attacks */

const FRAME = {
  soldier: { mid: 1, girth: 0.34, nose: 0.3 }, wolf: { mid: 0.75, girth: 0.4, nose: 0.95 }, fox: { mid: 0.65, girth: 0.34, nose: 0.8 }, bear: { mid: 0.95, girth: 0.72, nose: 1.65 }, cat: { mid: 0.75, girth: 0.42, nose: 1.1 },
  boar: { mid: 0.62, girth: 0.42, nose: 1 }, deer: { mid: 1.05, girth: 0.42, nose: 1.15 }, ape: { mid: 0.9, girth: 0.62, nose: 0.8 }, rat: { mid: 0.32, girth: 0.3, nose: 0.75 }, snake: { mid: 0.3, girth: 0.34, nose: 0.75 }, scorpion: { mid: 0.4, girth: 0.6, nose: 0.9 }, gator: { mid: 0.36, girth: 0.55, nose: 1.5 },
  shark: { mid: 0.1, girth: 0.5, nose: 1.7 }, owl: { mid: 0, girth: 0.45, nose: 0.7 }, walrus: { mid: 0.9, girth: 0.52, nose: 0.6 }, drone: { mid: 0, girth: 0.42, nose: 0.4 }, robodog: { mid: 0.5, girth: 0.36, nose: 0.7 }, mine: { mid: 0.08, girth: 0.25, nose: 0 }, siren: { mid: 1.6, girth: 0.35, nose: 0 },
  truck: { mid: 0.9, girth: 1.1, nose: 2.65 }, sidecar: { mid: 0.75, girth: 0.9, nose: 1.3 }, racer: { mid: 0.7, girth: 1.05, nose: 2.1 },
  // Dinosaurs are modelled with their hips a metre off the ground, then scaled up
  rex: { mid: 1.05, girth: 0.3, nose: 1.25 }, spino: { mid: 1, girth: 0.28, nose: 1.4 }, carno: { mid: 1.05, girth: 0.26, nose: 1.2 }, theri: { mid: 1.15, girth: 0.32, nose: 0.9 }, raptor: { mid: 1, girth: 0.26, nose: 1.15 }, dilo: { mid: 1.05, girth: 0.25, nose: 1.1 }, pachy: { mid: 1.05, girth: 0.28, nose: 0.95 },
  trike: { mid: 0.85, girth: 0.42, nose: 1.5 }, stego: { mid: 0.95, girth: 0.36, nose: 1.3 }, anky: { mid: 0.62, girth: 0.6, nose: 1.25 }, brachio: { mid: 1, girth: 0.34, nose: 1 }, ptero: { mid: 0, girth: 0.4, nose: 0.9 }, mosa: { mid: 0.1, girth: 0.32, nose: 1.6 },
  robot: { mid: 6, girth: 2.3, nose: 2.5 }, heli: { mid: 1.7, girth: 1.7, nose: 3 }, tank: { mid: 1.3, girth: 1.9, nose: 3.4 }, mech: { mid: 4, girth: 1.7, nose: 1.4 }, train: { mid: 2, girth: 1.7, nose: 8 }, gunboat: { mid: 1.2, girth: 1.8, nose: 5 }, bomber: { mid: 0, girth: 2.4, nose: 5 }, mole: { mid: 1.4, girth: 1.6, nose: 4 }, kraken: { mid: 2, girth: 1.6, nose: 1.6 }, haddock: { mid: 1.6, girth: 1.3, nose: 4 }
};

// Soldiers. They hold real guns, take cover, and call things out
const SOLDIER = { side: 'army', body: 'soldier', scale: [0.97, 1.06], speed: 4.6, moves: [], rest: [1.6, 2.6], kind: 'troop' };
const ARMY = {
  rifle: { noun: 'Rifleman', does: 'fires from cover, usually in pairs', gun: ['rifle', 4, 0.11, 1.5, 0.05], stay: [9, 27], cover: true, hp: 100, worth: 160, dmg: 6, from: 1, share: 1.5, pack: 2, kit: { helm: 'helmet', pack: true } },
  rusher: { noun: 'Breacher', does: 'runs straight at you with a shotgun', gun: ['pump', 1, 0, 1.15, 0.05], stay: [2, 5], hp: 125, speed: 6.4, worth: 190, dmg: 20, from: 2, share: 0.8, kit: { helm: 'visor', plates: true } },
  shield: { noun: 'Shield Bearer', does: 'hides behind a ballistic shield: go for the feet, or get behind', gun: ['sidearm', 2, 0.24, 1.3, 0.05], stay: [3, 7], armour: 0.04, hp: 130, speed: 3.6, worth: 260, dmg: 8, from: 3, share: 0.4, few: 4, kit: { helm: 'visor', shield: true } },
  medic: { noun: 'Medic', does: 'gets the fallen back up', gun: ['smg', 5, 0.08, 2, 0.07], stay: [14, 30], cover: true, hp: 100, worth: 240, dmg: 5, from: 2, share: 0.35, few: 3, kit: { helm: 'helmet', medic: true, pack: true } },
  grenadier: { noun: 'Grenadier', does: 'lobs grenades over whatever you hide behind', gun: ['grenade'], lobs: 1, stay: [14, 34], hp: 120, worth: 230, dmg: 26, from: 3, share: 0.45, few: 3, rest: [3.2, 4.6], kit: { helm: 'helmet', pouches: true } },
  sniper: { noun: 'Sniper', does: 'a laser settles on you, then fires a second later', gun: ['bolt'], kind: 'fox', stay: [16, 48], few: 2, hp: 80, speed: 5.5, worth: 300, dmg: 26, from: 2, share: 0.3, rest: [2.5, 4.5], kit: { helm: 'hood', cape: true } },
  officer: { noun: 'Officer', does: 'makes everyone near them bolder', gun: ['revolver', 1, 0, 1.2, 0.03], stay: [16, 32], cover: true, hp: 140, worth: 300, dmg: 16, from: 3, share: 0.25, few: 2, kit: { helm: 'beret', sash: true } },
  handler: { noun: 'Dog Handler', does: 'brings two dogs, which go wild without them', gun: ['smg', 5, 0.08, 1.7, 0.06], stay: [12, 28], cover: true, hp: 110, worth: 220, dmg: 5, from: 2, share: 0.35, few: 2, brings: ['wardog', 2], kit: { helm: 'cap' } },
  gunner: { noun: 'Machine Gunner', does: 'pins you down, but is slow to turn', gun: ['minigun', 20, 0.085, 2.2, 0.065], stay: [14, 40], turn: 0.75, hp: 190, speed: 3.2, worth: 320, dmg: 5, from: 4, share: 0.3, few: 2, kit: { helm: 'helmet', plates: true, belt: true } },
  engineer: { noun: 'Engineer', does: 'lays mines and mends machines', gun: ['smg', 4, 0.08, 1.8, 0.07], stay: [12, 28], cover: true, hp: 110, worth: 240, dmg: 5, from: 4, share: 0.35, few: 2, mines: 3, kit: { helm: 'hardhat', pack: true, tools: true } },
  flamer: { noun: 'Flamethrower Trooper', does: 'burns whatever is near. Shoot the tank on the back', gun: ['flame'], kind: 'flamer', stay: [3, 6], tank: true, hp: 210, speed: 4.4, worth: 320, dmg: 5, reach: 6.5, from: 4, share: 0.3, few: 2, kit: { helm: 'gasmask', tanks: true, plates: true } },
  para: { noun: 'Paratrooper', does: 'drops in mid-fight. Fair game on the way down', gun: ['smg', 5, 0.08, 1.4, 0.06], stay: [8, 24], cover: true, drops: true, hp: 100, worth: 200, dmg: 5, from: 3, share: 0.6, pack: 3, kit: { helm: 'visor', chute: true } },
  jet: { noun: 'Jetpack Trooper', does: 'boost jumps and fires from the air', gun: ['smg', 6, 0.07, 1.3, 0.07], kind: 'jet', stay: [7, 20], hp: 110, speed: 6, worth: 280, dmg: 5, from: 5, share: 0.4, few: 4, kit: { helm: 'pilot', jet: true } },
  radio: { noun: 'Radio Operator', does: 'calls in paratroopers, given time', gun: ['sidearm', 2, 0.2, 1.8, 0.06], stay: [22, 40], cover: true, calls: 8, hp: 95, worth: 280, dmg: 7, from: 3, share: 0.25, few: 1, kit: { helm: 'cap', radio: true } },
  ghillie: { noun: 'Ghillie Ambusher', does: 'lies still in the bushes until you are close', gun: ['marksman', 3, 0.22, 1.5, 0.03], stay: [6, 24], hides: 15, hp: 90, worth: 260, dmg: 11, from: 3, share: 0.4, few: 3, where: ['forest', 'tropics', 'mix'], kit: { helm: 'hood', leaves: true } },
  riot: { noun: 'Riot Trooper', does: 'batons and tear gas', gun: ['bat'], kind: 'baton', lobs: 1, gas: true, stay: [0, 1.2], armour: 0.3, hp: 180, speed: 5.4, worth: 260, dmg: 15, from: 2, share: 0.5, few: 4, where: ['city', 'mix'], rest: [5, 8], kit: { helm: 'visor', plates: true, riot: true } },
  frogman: { noun: 'Frogman', does: 'comes up out of the water', gun: ['burst', 6, 0.07, 1.4, 0.07], stay: [5, 20], wet: true, hp: 105, speed: 5.2, worth: 230, dmg: 5, from: 2, share: 0.5, few: 4, where: ['greatlake'], kit: { helm: 'mask', scuba: true } },
  bombsuit: { noun: 'Bomb Disposal Trooper', does: 'very slow, very heavily armoured', gun: ['sweeper', 3, 0.3, 2, 0.07], stay: [4, 12], plated: 0.45, hp: 420, speed: 2.1, worth: 500, dmg: 13, from: 5, share: 0.2, few: 2, scale: [1.08, 1.14], kit: { helm: 'dome', suit: true } },
  postie: { side: undefined, noun: 'Postie', title: 'Nigel the Postie', does: 'delivers himself, explosively. Shoot the dynamite', body: 'walrus', kind: 'postie', boom: true, trigger: 2.9, reach: 6.8, fuse: 0.95, hp: 130, speed: 4.7, worth: 300, dmg: 30, from: 3, share: 0.14, few: 2, scale: [1.05, 1.2], rest: [3, 5] }
};
// What they bring with them
const BEASTS = {
  wardog: { noun: 'Attack Dog', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 70, speed: 7.6, worth: 130, dmg: 11, moves: ['hop'], from: 1, share: 0.8, pack: 2, few: 8, scale: [0.9, 1.02], rest: [1.3, 2.4], coat: [0.3, 0.2, 0.12], belly: [0.62, 0.43, 0.24], kit: { vest: true } },
  warbear: { noun: 'Armoured Bear', does: 'charges through anything in body armour', body: 'bear', kind: 'bear', hp: 620, speed: 3.6, worth: 550, dmg: 28, moves: ['slide'], armour: 0.4, from: 4, share: 0.25, few: 2, scale: [1.25, 1.5], rest: [2.6, 4.4], coat: [0.26, 0.17, 0.11], belly: [0.45, 0.32, 0.22], kit: { plates: true } },
  warboar: { noun: 'Attack Boar', does: 'charges in a straight line', body: 'boar', kind: 'boar', hp: 160, speed: 5.4, worth: 210, dmg: 17, moves: ['slide'], from: 2, share: 0.4, pack: 2, few: 5, scale: [1.05, 1.25], rest: [1.6, 2.8], coat: [0.22, 0.17, 0.14], belly: [0.34, 0.27, 0.22], kit: { plates: true } },
  wargull: { noun: 'Trained Seagull', does: 'drops grenades for chips', body: 'owl', skin: 'gull', flies: true, drops: 'grenade', hp: 45, speed: 10.5, worth: 170, dmg: 16, from: 2, share: 0.35, pack: 2, few: 5, where: ['mix', 'tropics', 'greatlake'], scale: [1.2, 1.45], rest: [3, 5], coat: [0.93, 0.94, 0.95], belly: [0.6, 0.64, 0.7], kit: { bomb: true } },
  bombdog: { noun: 'Bomb Dog', does: 'a robot that beeps faster the nearer it gets', body: 'robodog', kind: 'bomb', boom: true, trigger: 1.6, reach: 5, fuse: 0.55, hp: 75, speed: 6.4, worth: 190, dmg: 18, from: 3, share: 0.4, few: 4, scale: [0.95, 1.1], rest: [2, 3], coat: [0.13, 0.14, 0.15], belly: [0.85, 0.62, 0.08] },
  scout: { noun: 'Scout Drone', does: 'gives away where you are', body: 'drone', skin: 'scout', flies: true, spots: true, hp: 45, speed: 9, worth: 150, dmg: 4, from: 2, share: 0.35, few: 3, scale: [0.9, 1], rest: [2, 3], coat: [0.22, 0.24, 0.26], belly: [0.3, 1, 0.45] },
  kami: { noun: 'Exploding Drone', does: 'dives at you and goes off', body: 'drone', skin: 'kami', flies: true, boom: true, reach: 4.2, hp: 40, speed: 11, worth: 170, dmg: 13, from: 3, share: 0.4, few: 4, scale: [0.85, 1], rest: [2.4, 4], coat: [0.16, 0.16, 0.17], belly: [1, 0.25, 0.12] },
  swarm: { noun: 'Swarm Drone', does: 'one of a cloud of them', body: 'drone', skin: 'swarm', flies: true, hp: 14, speed: 11.5, worth: 50, dmg: 4, from: 4, share: 0.25, pack: 7, few: 14, scale: [0.42, 0.5], rest: [1.6, 3], coat: [0.12, 0.13, 0.15], belly: [1, 0.55, 0.1] },
  guntruck: { noun: 'Gun Truck', does: 'circles you. Shoot the driver and it is yours', body: 'truck', kind: 'wheels', steals: true, gun: ['minigun', 9, 0.09, 1.7, 0.07], stay: [14, 30], heavy: true, hp: 700, speed: 13, worth: 700, dmg: 6, weak: 3, from: 4, share: 0.14, few: 1, scale: [1, 1], rest: [2, 3] },
  bike: { noun: 'Motorbike and Sidecar', does: 'strafes past. Without its driver it crashes', body: 'sidecar', kind: 'wheels', gun: ['smg', 7, 0.08, 1.5, 0.08], stay: [6, 22], boom: true, reach: 4, hp: 190, speed: 16, worth: 380, dmg: 5, weak: 4, from: 3, share: 0.2, few: 2, scale: [1, 1], rest: [2, 3] }
};
for (const id in ARMY) ARMY[id] = { ...SOLDIER, ...ARMY[id], moves: [] };
for (const id in BEASTS) BEASTS[id] = { side: 'army', moves: [], ...BEASTS[id] };

// Wildlife. shy: runs from you. calm: leaves you alone until you hurt it
const WILDLIFE = {
  wolf: { noun: 'Wolf', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 95, speed: 7.4, worth: 150, dmg: 13, moves: ['hop'], pack: 4, share: 1, scale: [1.05, 1.3], rest: [1.3, 2.4], coat: [0.4, 0.38, 0.38], belly: [0.8, 0.78, 0.75], where: ['arctic', 'forest'] },
  brown: { noun: 'Bear', does: 'soaks up damage and charges', body: 'bear', kind: 'bear', hp: 520, speed: 3.6, worth: 400, dmg: 28, moves: ['slide'], share: 0.5, scale: [1.1, 1.45], rest: [2.6, 4.4], coat: [0.33, 0.2, 0.12], belly: [0.62, 0.45, 0.3], where: ['forest'] },
  polar: { noun: 'Polar Bear', does: 'soaks up damage and charges', body: 'bear', kind: 'bear', hp: 620, speed: 3.6, worth: 450, dmg: 30, moves: ['slide'], share: 0.6, scale: [1.25, 1.6], rest: [2.6, 4.4], coat: [0.92, 0.92, 0.88], belly: [0.8, 0.76, 0.68], where: ['arctic'] },
  fox: { noun: 'Fox', does: 'mostly runs away', body: 'fox', kind: 'wolf', shy: true, hp: 40, speed: 8, worth: 60, dmg: 5, share: 0.5, scale: [0.95, 1.15], rest: [2, 3], coat: [0.8, 0.32, 0.08], belly: [0.97, 0.93, 0.88], where: ['arctic', 'forest', 'city'] },
  boar: { noun: 'Wild Boar', does: 'charges in a straight line', body: 'boar', kind: 'boar', hp: 140, speed: 5.4, worth: 170, dmg: 15, moves: ['slide'], pack: 3, share: 0.6, scale: [1, 1.25], rest: [1.6, 2.8], coat: [0.28, 0.2, 0.15], belly: [0.4, 0.3, 0.22], where: ['forest', 'tropics'] },
  stag: { noun: 'Stag', does: 'runs, unless you corner it', body: 'deer', kind: 'boar', shy: true, hp: 130, speed: 8.4, worth: 90, dmg: 13, pack: 4, share: 0.6, scale: [1.05, 1.25], rest: [2, 3], coat: [0.42, 0.25, 0.14], belly: [0.78, 0.66, 0.5], where: ['arctic', 'forest'] },
  moose: { noun: 'Moose', does: 'calm until you annoy it', body: 'deer', skin: 'moose', kind: 'boar', calm: true, hp: 480, speed: 5.6, worth: 380, dmg: 26, moves: ['slide'], share: 0.35, scale: [1.6, 1.85], rest: [2, 3.4], coat: [0.2, 0.13, 0.09], belly: [0.34, 0.26, 0.2], where: ['arctic', 'forest'] },
  scorpion: { noun: 'Giant Scorpion', does: 'claws first, then the tail', body: 'scorpion', kind: 'wolf', hp: 150, speed: 5, worth: 200, dmg: 15, share: 0.8, pack: 2, scale: [1.2, 1.7], rest: [1.6, 2.6], coat: [0.36, 0.16, 0.1], belly: [0.62, 0.3, 0.14], where: ['desert'] },
  snake: { noun: 'Rattlesnake', does: 'rattles, then strikes', body: 'snake', kind: 'wolf', hp: 60, speed: 5.6, worth: 110, dmg: 13, moves: ['hop'], pack: 2, share: 0.8, scale: [1.3, 1.8], rest: [1.4, 2.6], coat: [0.66, 0.5, 0.26], belly: [0.34, 0.22, 0.12], where: ['desert'] },
  vulture: { noun: 'Vulture', does: 'circles the fallen', body: 'owl', skin: 'vulture', flies: true, hp: 60, speed: 9.5, worth: 130, dmg: 7, pack: 3, share: 0.5, few: 5, scale: [1.3, 1.8], rest: [4, 7], coat: [0.15, 0.12, 0.12], belly: [0.24, 0.2, 0.19], where: ['desert'] },
  gator: { noun: 'Crocodile', does: 'lunges, jaws first', body: 'gator', kind: 'boar', hp: 260, speed: 4.4, worth: 260, dmg: 22, moves: ['slide'], share: 0.7, scale: [1.2, 1.7], rest: [1.6, 2.8], armour: 0.7, coat: [0.3, 0.36, 0.2], belly: [0.8, 0.76, 0.54], where: ['tropics'] },
  gorilla: { noun: 'Gorilla', does: 'calm until you annoy it', body: 'ape', kind: 'boar', calm: true, hp: 420, speed: 5.4, worth: 340, dmg: 26, moves: ['slide', 'hop'], pack: 2, share: 0.5, scale: [1.05, 1.3], rest: [1.6, 2.8], coat: [0.07, 0.07, 0.08], belly: [0.34, 0.35, 0.37], where: ['tropics', 'city'] },
  tiger: { noun: 'Escaped Tiger', does: 'pounces', body: 'cat', skin: 'tiger', kind: 'wolf', hp: 230, speed: 7.2, worth: 280, dmg: 20, moves: ['hop'], share: 0.6, scale: [1.3, 1.5], rest: [1.3, 2.4], coat: [0.82, 0.4, 0.09], belly: [0.94, 0.88, 0.78], where: ['city', 'tropics'] },
  stray: { noun: 'Feral Dog', does: 'circles, then lunges', body: 'wolf', kind: 'wolf', hp: 70, speed: 7.4, worth: 120, dmg: 11, moves: ['hop'], pack: 4, share: 0.9, scale: [0.85, 1.05], rest: [1.3, 2.4], coat: [0.5, 0.38, 0.27], belly: [0.85, 0.76, 0.62], where: ['city', 'desert'] },
  rat: { noun: 'Giant Rat', does: 'comes in swarms', body: 'rat', kind: 'mob', hp: 26, speed: 6.8, worth: 40, dmg: 5, pack: 7, share: 0.8, scale: [1, 1.35], rest: [2, 3], coat: [0.24, 0.21, 0.2], belly: [0.5, 0.42, 0.4], where: ['city'] },
  shark: { noun: 'Shark', does: 'keeps you out of the lake', body: 'shark', kind: 'swims', wet: true, hp: 380, speed: 9, worth: 350, dmg: 32, share: 0.8, few: 3, scale: [1.3, 1.7], rest: [1.6, 2.6], coat: [0.32, 0.37, 0.42], belly: [0.86, 0.88, 0.88], where: ['greatlake'] }
};

/* Dinosaurs. Each comes wild, and bred for war: `war` is what that changes. big ones roam the map like bosses; the rest hunt in packs.
   coat, belly, mark: back, underneath, and stripes */
const DINOS = {
  rex: { noun: 'Tyrannosaurus Rex', does: 'eats everybody', big: true, hp: 5200, worth: 2600, dmg: 44, scale: [2.9, 3.3], walk: 3.4, run: 10.5, turn: 1.5, sight: 62, moves: ['bite', 'charge', 'roar', 'stomp'], coat: [0.33, 0.24, 0.15], belly: [0.66, 0.54, 0.38], mark: [0.15, 0.1, 0.07],
    war: { noun: 'Siege Rex', does: 'two cannons, a rider and very bad breath', rank: 'boss', hp: 8800, worth: 5200, moves: ['bite', 'charge', 'roar', 'stomp', 'shell'], shells: 4, mounts: [[-0.3, 1.52, 0.1, 'cannon'], [0.3, 1.52, 0.1, 'cannon']], gun: ['minigun', 12, 0.09, 2.2, 0.07, 6] } },
  spino: { noun: 'Spinosaurus', does: 'as happy in the lake as out of it', big: true, hp: 5600, worth: 2800, dmg: 40, scale: [2.9, 3.4], walk: 3, run: 9.4, turn: 1.4, sight: 62, moves: ['bite', 'swipe', 'tail', 'roar'], coat: [0.2, 0.3, 0.3], belly: [0.72, 0.66, 0.5], mark: [0.66, 0.2, 0.1],
    war: { noun: 'Dreadnought Spinosaurus', does: 'breathes fire, with help', rank: 'boss', hp: 9200, worth: 5400, moves: ['bite', 'swipe', 'tail', 'fire', 'salvo'], shells: 6, mounts: [[-0.36, 1.18, 0.16, 'pod'], [0.36, 1.18, 0.16, 'pod']], gun: ['minigun', 10, 0.09, 2.4, 0.07, 6] } },
  carno: { noun: 'Carnotaurus', does: 'the fastest of the big ones, horns down', big: true, hp: 2600, worth: 1500, dmg: 30, scale: [2.1, 2.4], walk: 4.4, run: 14, turn: 1.7, sight: 58, moves: ['bite', 'charge', 'charge'], coat: [0.5, 0.16, 0.1], belly: [0.7, 0.5, 0.38], mark: [0.2, 0.06, 0.05],
    war: { noun: 'Shock Carnotaurus', does: 'a battering ram with twin machine guns', rank: 'mini', hp: 3600, worth: 2200, mounts: [[-0.34, 1.2, 0.2, 'gun'], [0.34, 1.2, 0.2, 'gun']], gun: ['minigun', 14, 0.08, 1.8, 0.08, 5] } },
  theri: { noun: 'Therizinosaurus', does: 'metre-long claws, and no patience', big: true, calm: true, hp: 3200, worth: 1700, dmg: 38, scale: [2.4, 2.8], walk: 2.6, run: 8.4, turn: 2.2, sight: 34, moves: ['swipe', 'swipe', 'pounce', 'roar'], coat: [0.2, 0.17, 0.15], belly: [0.55, 0.47, 0.36], mark: [0.52, 0.34, 0.12],
    war: { noun: 'Ripper Therizinosaurus', does: 'claws tipped with steel', rank: 'mini', calm: false, hp: 4300, worth: 2400, sight: 60, moves: ['swipe', 'swipe', 'pounce', 'salvo'], shells: 4, mounts: [[0, 1.62, -0.1, 'pod']] } },
  brachio: { noun: 'Brachiosaurus', does: 'harmless, if you mind its feet', big: true, calm: true, hp: 9000, worth: 2600, dmg: 40, scale: [4.2, 4.8], walk: 2.4, run: 4, turn: 0.6, sight: 30, moves: ['stomp', 'tail'], coat: [0.3, 0.32, 0.28], belly: [0.6, 0.58, 0.48], mark: [0.2, 0.22, 0.2],
    war: { noun: 'Fortress Brachiosaurus', does: 'a gun platform that walks', rank: 'boss', calm: false, hp: 13000, worth: 6500, sight: 85, moves: ['stomp', 'tail', 'shell', 'salvo'], shells: 5, mounts: [[-0.3, 1.45, 0.25, 'cannon'], [0.3, 1.45, 0.25, 'cannon'], [0, 1.5, -0.3, 'pod']], gun: ['minigun', 16, 0.08, 1.6, 0.08, 6] } },
  trike: { noun: 'Triceratops', does: 'calm until shot, then three horns at once', big: true, calm: true, hp: 3600, worth: 1600, dmg: 36, scale: [2, 2.3], walk: 2.4, run: 13, turn: 1.3, sight: 30, armour: 0.35, moves: ['charge', 'charge', 'stomp', 'gore'], coat: [0.36, 0.33, 0.25], belly: [0.6, 0.54, 0.42], mark: [0.6, 0.24, 0.1],
    war: { noun: 'Battle Triceratops', does: 'a steel frill and a turret. Get round the side', rank: 'mini', calm: false, hp: 4600, worth: 2400, sight: 60, armour: 0.15, moves: ['charge', 'charge', 'gore', 'shell'], shells: 2, mounts: [[0, 1.5, -0.15, 'cannon']], gun: ['minigun', 10, 0.09, 2, 0.07, 5] } },
  stego: { noun: 'Stegosaurus', does: 'keep away from the end with the spikes', big: true, calm: true, hp: 3400, worth: 1500, dmg: 38, scale: [2.1, 2.5], walk: 2.2, run: 6.4, turn: 1.6, sight: 30, moves: ['tail', 'tail', 'stomp'], coat: [0.27, 0.34, 0.18], belly: [0.62, 0.6, 0.4], mark: [0.76, 0.36, 0.1],
    war: { noun: 'Missile Stegosaurus', does: 'rockets between its plates', rank: 'mini', calm: false, hp: 4200, worth: 2400, sight: 72, moves: ['tail', 'tail', 'salvo', 'salvo'], shells: 8, mounts: [[-0.36, 1.12, 0, 'pod'], [0.36, 1.12, 0, 'pod']] } },
  anky: { noun: 'Ankylosaurus', does: 'built like a tank, with a wrecking ball', big: true, calm: true, plated: 0.45, hp: 3000, worth: 1600, dmg: 42, scale: [2.1, 2.5], walk: 2.2, run: 6.8, turn: 1.7, sight: 28, moves: ['tail', 'tail', 'stomp'], coat: [0.4, 0.31, 0.2], belly: [0.62, 0.52, 0.38], mark: [0.24, 0.18, 0.12],
    war: { noun: 'Bunker Ankylosaurus', does: 'armour on its armour, and a mortar', rank: 'mini', calm: false, plated: 0.32, hp: 3600, worth: 2500, sight: 66, moves: ['tail', 'tail', 'shell'], shells: 4, mounts: [[0, 1.02, -0.05, 'cannon']], gun: ['minigun', 8, 0.1, 2.2, 0.07, 5] } },
  mosa: { noun: 'Mosasaurus', does: 'owns the lake', big: true, wet: true, hp: 6200, worth: 3000, dmg: 55, scale: [2.8, 3.4], walk: 6, run: 13, turn: 1.6, sight: 60, moves: ['breach'], coat: [0.1, 0.17, 0.24], belly: [0.76, 0.78, 0.74], mark: [0.05, 0.08, 0.12], where: ['greatlake'] },
  raptor: { noun: 'Velociraptor', does: 'hunts in packs, and one of them is always behind you', kind: 'raptor', hp: 120, speed: 8.6, worth: 210, dmg: 15, moves: ['hop'], pack: 4, share: 1.2, scale: [1.05, 1.2], rest: [1.1, 2.1], coat: [0.36, 0.25, 0.13], belly: [0.72, 0.62, 0.45], mark: [0.12, 0.09, 0.07],
    war: { noun: 'Commando Raptor', does: 'body armour, night vision and two machine guns', hp: 190, worth: 330, armour: 0.5, from: 3, share: 0.45, pack: 3, few: 6, mounts: [[-0.24, 1.16, 0.05, 'gun'], [0.24, 1.16, 0.05, 'gun']], gun: ['smg', 5, 0.09, 1.9, 0.09, 4] } },
  dilo: { noun: 'Dilophosaurus', does: 'opens its frill, then spits', kind: 'spitter', hp: 130, speed: 6.6, worth: 200, dmg: 12, moves: ['throw'], toss: [0.3, 0.8, 0.15], pack: 3, share: 0.8, scale: [1, 1.15], rest: [1.8, 3], coat: [0.2, 0.3, 0.16], belly: [0.75, 0.7, 0.42], mark: [0.85, 0.32, 0.1],
    war: { noun: 'Hazmat Dilophosaurus', does: 'the spit comes in tanks now', hp: 190, worth: 300, armour: 0.6, from: 4, share: 0.35, pack: 2, few: 4, shots: 3 } },
  pachy: { noun: 'Pachycephalosaurus', does: 'headbutts first', kind: 'boar', hp: 190, speed: 6.4, worth: 220, dmg: 19, moves: ['slide'], pack: 3, share: 0.8, scale: [1.05, 1.25], rest: [1.4, 2.4], armour: 0.5, coat: [0.44, 0.36, 0.24], belly: [0.78, 0.7, 0.54], mark: [0.2, 0.32, 0.4],
    war: { noun: 'Breacher Pachycephalosaurus', does: 'headbutts through walls, in a helmet', hp: 280, worth: 320, armour: 0.2, from: 3, share: 0.4, pack: 2, few: 4 } },
  ptero: { noun: 'Pteranodon', does: 'swoops and tries to carry you off', flies: true, hp: 100, speed: 11.5, worth: 220, dmg: 12, pack: 2, share: 0.7, few: 5, scale: [1.5, 1.9], rest: [3, 5], coat: [0.36, 0.28, 0.2], belly: [0.76, 0.66, 0.52], mark: [0.72, 0.24, 0.12],
    war: { noun: 'Gunship Pteranodon', does: 'strafes you, then drops a bomb', hp: 170, worth: 380, from: 4, share: 0.35, pack: 2, few: 3, drops: 'grenade', mounts: [[-0.2, -0.14, 0.1, 'gun'], [0.2, -0.14, 0.1, 'gun']], gun: ['smg', 7, 0.08, 2.2, 0.08, 5] } }
};
// The parts of a dinosaur's nature that change with where it lives: a tint for its back
const HIDES = { arctic: [0.62, 0.66, 0.7, 0.35], desert: [0.82, 0.56, 0.32, 0.45], forest: [0.24, 0.32, 0.16, 0.35], tropics: [0.16, 0.42, 0.24, 0.4], city: [0.3, 0.31, 0.34, 0.3], mix: [0.3, 0.32, 0.2, 0.2] };
// What the army wears: cloth, webbing and helmet
const CAMO = { arctic: [[0.66, 0.7, 0.75], [0.4, 0.44, 0.49], [0.8, 0.83, 0.87]], desert: [[0.55, 0.43, 0.28], [0.36, 0.28, 0.18], [0.62, 0.5, 0.33]], forest: [[0.21, 0.24, 0.14], [0.36, 0.3, 0.2], [0.27, 0.29, 0.17]], tropics: [[0.17, 0.25, 0.15], [0.34, 0.3, 0.19], [0.2, 0.3, 0.17]], city: [[0.2, 0.235, 0.32], [0.1, 0.105, 0.12], [0.24, 0.27, 0.33]], mix: [[0.25, 0.26, 0.18], [0.15, 0.14, 0.1], [0.28, 0.29, 0.2]] };

/* Mini bosses, every third round, and bosses, every sixth. All of them roam: they come from far off, and don't hold a round up */
const HARD = { side: 'army', boss: true, roam: true, moves: [], rest: [2, 3], scale: [1, 1] };
const MINIS = {
  jugger: { noun: 'Juggernaut', title: w => `Juggernaut ${w}`, does: 'a minigun, and armour that comes off in pieces', body: 'soldier', kind: 'jugger', gun: ['minigun', 40, 0.07, 2, 0.06, 7], stay: [5, 24], turn: 1.1, hp: 2600, worth: 1800, dmg: 24, walk: 2.4, sight: 60, scale: [1.42, 1.42], kit: { helm: 'dome', suit: true, jugger: true } },
  twins: { noun: 'Twin Snipers', title: w => `Twin Sniper ${w}`, does: 'two of them, covering each other', body: 'soldier', kind: 'twin', count: 2, gun: ['rail'], stay: [22, 50], hp: 700, worth: 900, dmg: 30, walk: 6, sight: 75, scale: [1.1, 1.1], kit: { helm: 'hood', cape: true, visor: true } },
  cavalry: { noun: 'Bear Cavalry', title: w => `Captain ${w}`, does: 'shoot the rider or the bear, whichever you like least', body: 'bear', kind: 'rider', gun: ['smg', 8, 0.08, 1.6, 0.06, 6], hp: 2400, worth: 1700, dmg: 34, walk: 4, run: 12, turn: 2, sight: 60, armour: 0.4, moves: ['bite', 'charge', 'roar'], scale: [1.75, 1.75], coat: [0.2, 0.13, 0.09], belly: [0.4, 0.28, 0.2], kit: { plates: true, rider: 'beret' } },
  mortar: { noun: 'Mortar Team', title: w => `Mortar Team ${w}`, does: 'shells you from a long way off', body: 'soldier', kind: 'mortar', count: 2, gun: ['grenade'], stay: [32, 60], hp: 650, worth: 900, dmg: 34, walk: 3.4, sight: 110, moves: ['shell'], shells: 4, scale: [1.08, 1.08], kit: { helm: 'helmet', plates: true, tube: true } },
  alpha: { side: 'wild', noun: 'Pack Alpha', title: w => `${w} the Alpha`, does: 'a huge wolf that calls the others', body: 'wolf', kind: 'alpha', hp: 1900, worth: 1500, dmg: 30, walk: 5, run: 12, turn: 3, sight: 60, moves: ['bite', 'pounce', 'howl'], scale: [2.3, 2.3], coat: [0.12, 0.12, 0.14], belly: [0.42, 0.42, 0.45] },
  rally: { noun: 'Rally Driver', title: w => `${w} the Rally Driver`, does: 'is trying to run you over. In fifth', body: 'racer', kind: 'racer', hp: 1700, worth: 1600, dmg: 42, walk: 12, run: 27, turn: 1.9, sight: 95, moves: [], weak: 2 },
  trawler: { noun: 'Trawlerman', title: () => 'The Trawlerman', does: 'a harpoon that reels you in', body: 'soldier', kind: 'trawler', gun: ['pump', 1, 0, 1.3, 0.06, 26], stay: [3, 26], hp: 2100, worth: 1700, dmg: 26, walk: 4.2, sight: 60, moves: ['harpoon'], scale: [1.3, 1.3], kit: { helm: 'souwester', oilskin: true, harpoon: true } },
  defector: { noun: 'Defector', title: w => `Sergeant ${w}`, does: 'stop shooting at half health and they join you', body: 'soldier', kind: 'defector', gun: ['rifle', 8, 0.1, 1.2, 0.04, 7], stay: [9, 26], hp: 1300, worth: 1000, dmg: 24, walk: 5.6, sight: 60, scale: [1.12, 1.12], kit: { helm: 'cap', plates: true, sash: true } }
};
const BOSSES = {
  chopper: { noun: 'Attack Helicopter', title: w => `Gunship ${w}`, does: 'shoot the tail rotor', body: 'heli', kind: 'heli', air: true, gun: ['minigun', 18, 0.07, 1.7, 0.055, 7], hp: 4800, worth: 4200, dmg: 34, walk: 11, run: 15, turn: 1.5, sight: 110, weak: 3, moves: ['salvo'], shells: 6 },
  tank: { noun: 'Tank', title: w => `Tank "${w}"`, does: 'weak at the back. You can climb on it', body: 'tank', kind: 'tank', armour: 0.12, weak: 3, gun: ['minigun', 10, 0.09, 2.2, 0.07, 5], hp: 7000, worth: 4600, dmg: 60, walk: 5.5, run: 7.5, turn: 0.8, sight: 90, moves: ['shell'], shells: 1 },
  train: { noun: 'Armoured Train', title: w => `The ${w} Express`, does: 'has left the rails', body: 'train', kind: 'train', plated: 0.5, weak: 3, gun: ['minigun', 14, 0.08, 1.6, 0.08, 6], hp: 9000, worth: 5000, dmg: 60, walk: 8, run: 15, turn: 0.5, sight: 100, moves: ['salvo', 'shell'], shells: 6, where: ['station'] },
  general: { noun: 'The General', title: w => `General ${w}`, does: 'rides a very large armoured bear', body: 'bear', kind: 'rider', armour: 0.3, gun: ['rail', 1, 0, 2.6, 0.02, 26], hp: 6500, worth: 4600, dmg: 46, walk: 5, run: 13, turn: 1.9, sight: 80, moves: ['bite', 'charge', 'roar', 'stomp', 'call'], scale: [2.5, 2.5], coat: [0.84, 0.84, 0.82], belly: [0.7, 0.68, 0.62], kit: { plates: true, rider: 'peaked', gold: true } },
  mech: { noun: 'Walking Mech', title: w => `Mech ${w}`, does: 'break its legs, then the cockpit', body: 'mech', kind: 'mech', plated: 0.4, gun: ['minigun', 24, 0.07, 1.6, 0.08, 6], hp: 8000, worth: 5000, dmg: 46, walk: 4.6, run: 6, turn: 1.1, sight: 95, moves: ['stomp', 'salvo', 'fire'], shells: 8 },
  gunboat: { noun: 'Gunboat', title: w => `The Good Ship ${w}`, does: 'patrols the lake with a deck gun', body: 'gunboat', kind: 'boat', wet: true, weak: 2, gun: ['minigun', 14, 0.08, 1.6, 0.08, 6], hp: 5600, worth: 4200, dmg: 44, walk: 7, run: 11, turn: 0.9, sight: 120, moves: ['shell'], shells: 3, where: ['greatlake'] },
  bomber: { noun: 'Bomber', title: w => `Bomber ${w}`, does: 'bombs its way across, then lands to refuel', body: 'bomber', kind: 'bomber', air: true, weak: 2, hp: 5200, worth: 4400, dmg: 46, walk: 26, run: 30, turn: 0.75, sight: 200, moves: ['bombs'], where: ['airport'] },
  mole: { noun: 'Mole Machine', title: w => `Mole Machine ${w}`, does: 'comes up under you and lets the troops out', body: 'mole', kind: 'mole', armour: 0.25, weak: 2.5, hp: 5600, worth: 4200, dmg: 48, walk: 6, run: 11, turn: 1.6, sight: 90, moves: ['breach'] },
  kraken: { side: 'wild', noun: 'Kraken', title: w => `${w} the Kraken`, does: 'keep off the water', body: 'kraken', kind: 'kraken', wet: true, hp: 7000, worth: 5200, dmg: 40, walk: 2, run: 4, turn: 1.6, sight: 70, moves: ['slam', 'slam', 'throw'], where: ['greatlake'] },
  haddock: { side: undefined, noun: 'The Haddock', title: () => 'The Haddock', does: 'a giant mechanical fish. This is Grimsby, after all', body: 'haddock', kind: 'haddock', plated: 0.6, weak: 2, hp: 6000, worth: 4800, dmg: 44, walk: 6, run: 12, turn: 1.6, sight: 75, moves: ['leapfish', 'spit'], shells: 7, where: ['mix', 'greatlake', 'tropics'] },
  slop: { side: undefined, noun: 'Slopulus Maximus', title: () => 'Slopulus Maximus', does: 'an 11 m bin lorry that stands up', body: 'robot', kind: 'lorry', hp: 12000, worth: 5000, dmg: 34, sight: 85, scale: [0.95, 1.1], coat: [0.36, 0.44, 0.16], scarf: [0.55, 0.95, 0.15] }
};
for (const l of [MINIS, BOSSES]) for (const id in l) l[id] = { ...HARD, ...l[id] };
// Things that are put down rather than turning up
const FIXTURES = {
  mine: { side: 'army', noun: 'Mine', does: 'shoot it before you step on it', body: 'mine', kind: 'mine', still: true, boom: true, trigger: 1.5, reach: 4.6, fuse: 0.45, hp: 20, worth: 40, dmg: 17, scale: [1, 1] },
  siren: { side: 'army', noun: 'Alarm', does: 'calls a helicopter, unless you cut it off', body: 'siren', kind: 'siren', still: true, hp: 60, worth: 200, dmg: 0, scale: [1, 1] }
};
const MOODS = ['Grumpy', 'Furious', 'Smug', 'Feral', 'Jaded', 'Peckish', 'Sleepless', 'Rowdy', 'Bitter', 'Unpaid', 'Greasy', 'Haunted', 'Posh', 'Damp', 'Caffeinated', 'Vengeful', 'Suspicious', 'Overdue'];

/* ================= Who's on this map, and when ================= */
const ALARM = [1, 0.27, 0.2], HAZEL = [1, 0.72, 0.2], MOSS = [0.55, 0.8, 0.5];
// w: the map being made. on: its random numbers, by name. key: what was searched for. lab: the test map, which has one of everything
function muster(w, on, key, lab) {
  const q = on('roster'), home = w.mix ? 'mix' : w.biome, has = new Set([home, ...w.sites.map(s => s.frozen && s.kind === 'greatlake' ? 'ice' : s.kind)]), types = {}, hide = HIDES[lab ? 'mix' : home], camo = CAMO[lab ? 'forest' : home];
  const word = (key.split(' ').filter(t => /[\p{L}\p{N}]/u.test(t)).sort((a, b) => b.length - a.length)[0] || 'Nobody'), name = cap([...word].slice(0, 14).join(''));
  const lives = K => lab || !K.where || K.where.some(k => has.has(k)) || home === 'mix' && K.side === 'wild';
  const make = (id, K, more = {}) => {
    const scale = q(...K.scale), [lo, hi] = K.rest || [2, 3], T = { mid: 1, girth: 0.4, nose: 0.5, ...FRAME[K.body], moves: [], ball: 0.17, shots: 1, hat: 'none', coat: camo[0], belly: [0.8, 0.8, 0.8], ...K, id, scale, rest: (lo + hi) / 2, speed: K.speed || 1, name: K.title ? typeof K.title === 'function' ? K.title(name) : K.title : K.noun, camo, ...more };
    if (T.mark && T.dino) T.mark = T.mark.map((v, i) => lerp(v, T.coat[i] * 0.7, 0.42)); T.scarf = K.scarf || (K.side === 'wild' ? K.calm || K.shy ? MOSS : HAZEL : ALARM); return types[id] = T;
  };
  const tint = c => c.map((v, i) => lerp(v, hide[i], hide[3])), all = l => Object.entries(l).filter(([, K]) => lives(K)).map(([id, K]) => make(id, K));
  // Dinosaurs: everywhere there is. A few sorts a map, so each has its own
  const dino = (id, K, war) => { const { war: W2, ...plain } = K, { rank, ...extra } = war ? W2 : {}; return make(war ? 'war' + id : id, { side: war ? 'army' : 'wild', body: id, dino: true, ...plain, ...extra, ...(K.big ? { boss: true, roam: true, rest: [1.2, 2], kind: K.wet ? 'swimmer' : 'saurian' } : {}), ...(war ? { war: true, title: K.big ? `${extra.noun}` : undefined } : {}) }, { coat: war ? tint(K.coat).map(v => v * 0.8) : tint(K.coat), mark: K.mark }); };
  const some = (l, n) => { const bag = [...l], out = []; while (bag.length && (lab || out.length < n)) out.push(q.take(bag)); return out; };
  const dinos = Object.entries(DINOS).filter(([, K]) => lives({ side: 'wild', ...K, where: K.where || [home] })), big = dinos.filter(([, K]) => K.big), little = dinos.filter(([, K]) => !K.big);

  const troops = [...all(ARMY), ...all(BEASTS), ...some(little.filter(([, K]) => K.war), 2).map(([id, K]) => dino(id, K, true))];
  const fauna = [...all(Object.fromEntries(Object.entries(WILDLIFE).map(([id, K]) => [id, { side: 'wild', from: 1, moves: [], ...K }]))), ...some(little, 2).map(([id, K]) => dino(id, K, false))];
  const lake = big.find(([id]) => id === 'mosa'), beasts = [...some(big.filter(([id]) => id !== 'mosa'), 4), ...(lake && !lab ? [lake] : lab && lake ? [lake] : [])].map(([id, K]) => dino(id, K, false));
  const wars = r => big.filter(([, K]) => K.war?.rank === r);
  const minis = shuffled([...some(Object.entries(MINIS).filter(([, K]) => lives(K)), 4).map(([id, K]) => make(id, K)), ...some(wars('mini'), 3).map(([id, K]) => dino(id, K, true))], q);
  const only = Object.entries(BOSSES).filter(([id, K]) => id !== 'slop' && lives(K)), local = only.filter(([, K]) => K.where), other = only.filter(([, K]) => !K.where);
  const bosses = shuffled([...some(local, 2), ...some(other, 3)].map(([id, K]) => make(id, K)).concat(some(wars('boss'), 2).map(([id, K]) => dino(id, K, true))), q);
  if (!types.chopper) make('chopper', BOSSES.chopper); if (!types.tank) make('tank', BOSSES.tank); make('slop', BOSSES.slop); for (const id in FIXTURES) make(id, FIXTURES[id]);
  if (!troops.some(T => T.id === 'para')) make('para', ARMY.para);

  Object.assign(w, { types, species: troops, fauna, minis, bosses, giants: beasts, bossEvery: 6, miniEvery: 3, most: 34, herds: home === 'city' ? 12 : 15 });
  // Who else is about, whatever round it is: a big dinosaur most of the time, and Slopulus once in a while
  const slopAt = on('slop').int(4, 12);
  w.roam = n => {
    const r = on('roam ' + n), out = []; if (beasts.length && (n === 2 || n > 2 && r.chance(0.5))) out.push(r.pick(beasts).id); if (n === slopAt || n > 5 && r.chance(0.05)) out.push('slop'); return out;
  };

  /* How each round goes: its own stream, so round 7 is always the same round 7 */
  const base = q(17, 22), growth = q(3.4, 5), slim = o => (o.pack || 1) ** 0.75;
  w.round = n => {
    const r = on('round ' + n), open = troops.filter(o => o.from <= n), late = n % 6 === 0, mini = !late && n % 3 === 0, twist = n < 3 ? '' : r.pick(['', '', '', 'beasts', 'air', 'rush']);
    const flair = { beasts: o => o.body !== 'soldier' && !o.flies && !o.heavy, air: o => o.flies || o.drops || o.kind === 'jet' }[twist], list = [], many = clamp(Math.round((base + growth * (n - 1)) * r(0.92, 1.1)), 14, 130), left = new Map(open.map(o => [o, o.few ? Math.max(o.pack || 1, Math.ceil(o.few * (0.7 + n * 0.12))) : 999]));
    const odds = o => left.get(o) > 0 ? o.share / slim(o) * (flair && flair(o) ? 5 : 1) : 0;
    while (list.length < many) {
      const total = open.reduce((t, o) => t + odds(o), 0); let at = r(0, total); const o = open.find(o => odds(o) > 0 && (at -= odds(o)) <= 0) || open[0];
      for (let i = Math.min(many - list.length, o.pack || 1); i > 0; i--) { list.push(o.id); left.set(o, left.get(o) - 1); }
    }
    const here = late ? [bosses[(n / 6 - 1) % bosses.length]] : mini ? [minis[((n + 3) / 6 - 1) % minis.length]] : []; if (late && n > 12) here.push(minis[(n / 6) % minis.length]);
    return { list, big: here.map(b => b.id), gap: twist === 'rush' ? 0.2 : r(0.4, 0.8), seconds: r(0.1, 0.9).toFixed(2), event: n > 1 && !here.length && r.chance(0.6) ? r.pick(['stampede', 'convoy', 'supplies']) : '',
      note: here.length ? `Sponsored: ${here.map(b => b.name).join(' and ')}` : { beasts: 'Unleash the animals', air: 'Look up', rush: 'All at once' }[twist] || '' };
  };
}
