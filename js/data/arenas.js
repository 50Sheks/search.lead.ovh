/* The multiplayer maps and game modes. The server reads this file too, so both ends always agree */
'use strict';

/* about: what the lobby says about it. seed: the search that decides its small details. biome, sky: how it looks. arena: metres from the middle to the glass.
   You can go right up to it. deep: falling below this height kills you, apart from inside `hull`, half the width and depth of a boat. flat: level ground. plain: a city without its streets. bare: no grass or bushes. ready: whether it has been built yet (see js/world/arenas.js).
   flags, hills, sites: where Domination, Hardpoint and Search and Destroy happen, as [x, z], or [x, z, y] when it's upstairs. Sites are in the middle, one indoors
   and one out in the open. Maps too small for Search and Destroy have none.
   grow, rise: laid out to a smaller scale, then stretched by this much across and upwards, numbers here included */
const ARENAS = {
  culdesac: { name: 'Cul-de-Sac', about: 'Two houses face off over a turning circle with a bus in it', size: 'small', biome: 'forest', sky: 'Golden', seed: 'cul de sac', arena: 50, ready: true, flat: true,
    flags: [[-39, 7.6], [0, 2.6], [39, -7.6]], hills: [[0, 2.6], [-23, 3], [23, -3], [0, 22], [0, -22]], sites: [[0, 2.6], [0, 21]] },
  fishdock: { name: 'Fish Dock', about: 'Stacked containers round a cold store. Very close quarters', size: 'small', biome: 'city', plain: true, flat: true, bare: true, sky: 'Overcast', seed: 'fish dock', arena: 36, grow: 1.25, ready: true,
    flags: [[-14.8, 12], [0, 0.6], [14.8, -12]], hills: [[0, 0.6], [-15.4, 0.6], [15.4, -0.6], [0, -13.4]] },
  derrick: { name: 'The Derrick', about: 'Tanks and pipes round an oil well you can climb', size: 'small', biome: 'desert', flat: true, sky: 'High-noon', seed: 'derrick', arena: 40, grow: 1.2, ready: true,
    flags: [[-31, 10], [0, 0, 3.08], [31, -10]], hills: [[0, 0], [0, 0, 3.08], [-9.6, 14.4], [9.6, -14.4]] },
  departures: { name: 'Departures', about: 'An airliner on the tarmac, between the terminal and the hangar', size: 'small', biome: 'city', plain: true, flat: true, bare: true, sky: 'Midday', seed: 'departures', arena: 48, ready: true,
    flags: [[-37.6, 0], [0, 5.4], [37.6, 0]], hills: [[0, -6], [0, 5.4], [0, 23], [0, -31.6]], sites: [[0, -6], [-4, 20]] },
  scaffold: { name: 'Scaffold', about: 'Rooftops round a building site. Mind the drop', size: 'small', biome: 'city', plain: true, flat: true, bare: true, sky: 'Rush-hour', seed: 'scaffold', arena: 50, deep: 9, ready: true,
    flags: [[-33, 1, 14], [0, 0, 11.2], [33, -1, 14]], hills: [[0, 0, 11.2], [-23, 0, 14], [23, 0, 14], [0, 17, 11.2], [0, -17, 11.2]], sites: [[0, 0, 11.2], [0, 17, 11.2]] },
  marketday: { name: 'Market Day', about: 'Dusty streets, flat roofs and a market in the middle', size: 'small', biome: 'desert', flat: true, sky: 'Dust-storm', seed: 'market day', arena: 47, grow: 1.15, ready: true,
    flags: [[-37, 2], [-1, 5.4], [37, -2]], hills: [[0, 5.4], [-21.4, 12.4], [21.4, -12.4], [-20, -12], [0, 22]], sites: [[0, 5.4], [0, -22]] },
  riflerange: { name: 'Rifle Range', about: 'A training camp in the woods, with towers over the range', size: 'small', biome: 'forest', flat: true, sky: 'Misty', seed: 'rifle range', arena: 47, grow: 1.15, ready: true,
    flags: [[-37, 1], [0, 0], [37, -1]], hills: [[0, 0], [-18.4, -9], [18.4, 9], [0, 14]], sites: [[0, 0], [0, 15]] },
  villa: { name: 'The Villa', about: 'A grand house, its courtyard and a basketball hoop', size: 'small', biome: 'tropics', flat: true, bare: true, sky: 'Golden', seed: 'villa', arena: 47, ready: true,
    flags: [[-37, 1], [0, -7.4], [37, -1]], hills: [[0, -7.4], [-23, -7.2], [23, 7.2], [0, 16]], sites: [[0, -7.4], [0, 18]] },
  coldfront: { name: 'Cold Front', about: 'Huts and containers round a frozen listening post', size: 'small', biome: 'arctic', flat: true, sky: 'Midday', seed: 'cold front', arena: 47, grow: 1.15, ready: true,
    flags: [[-37, 1], [0, 2.6, 0.56], [37, -1]], hills: [[0, 2.6, 0.56], [-19.4, 7.6], [19.4, -7.6], [0, -18]], sites: [[0, 2.6, 0.56], [0, -20]] },
  party: { name: 'Party Boat', about: 'One big boat, end to end, with nowhere to hide on deck', size: 'small', biome: 'tropics', flat: true, bare: true, sky: 'Paradise', seed: 'party boat', arena: 52, deep: 1.2, hull: [29.5, 9.9], ready: true, sea: true,
    flags: [[-31.4, 3, 3.08], [0, 3.2, 3.08], [31.4, -3, 3.08]], hills: [[0, 3.2, 3.08], [-19.8, -1.6, 3.08], [19.8, 1.6, 3.08], [0, 0, 0]] },
  halfpipe: { name: 'Half Pipe', about: 'A skate park with a hall in the middle and pools to drop into', size: 'small', biome: 'tropics', flat: true, bare: true, sky: 'Tropic dusk', seed: 'half pipe', arena: 50, grow: 1.35, rise: 1.12, ready: true,
    flags: [[-37.6, 3.4], [3, 0.2], [37.6, -3.4]], hills: [[3, 0.2], [-29, 25], [29, -25], [-29, -25], [29, 25]], sites: [[3, 0.2], [-1, 21]] },
  /* The large ones are round, and go right up to the glass. bases: where each team starts. flags are for Conquest, A to E */
  horseshoe: { name: 'Horseshoe', about: 'Round the lagoon by road, or straight across it on the boardwalk', size: 'large', biome: 'tropics', sky: 'Paradise', seed: 'horseshoe', arena: 150, ready: true, wave: 0.25,
    bases: [[-96, 86], [96, 86]], flags: [[-101, 22], [-44, -103], [0, 18], [44, -103], [101, 22]], hills: [[0, 18], [-44, -103], [44, -103], [-101, 22], [101, 22]] },
  oldtown: { name: 'Old Town', about: 'One wide road, two back streets, and roofs joined up over the top', size: 'large', biome: 'desert', sky: 'Dust-storm', seed: 'old town', arena: 140, ready: true, wave: 0.2,
    bases: [[-116, 0], [116, 0]], flags: [[-81, -13], [-12, 58], [0, 0], [12, -58], [81, 13]], hills: [[0, 0], [-12, 58], [12, -58], [-81, -13], [81, 13]] },
  radiomast: { name: 'Radio Mast', about: 'Round a wooded hill by road, or over the top past the mast', size: 'large', biome: 'forest', sky: 'Golden', seed: 'radio mast', arena: 160, ready: true, wave: 0.5,
    bases: [[-134, 28], [134, -28]], flags: [[-82, -19], [-34, 75], [0, 5], [34, -75], [82, 19]], hills: [[0, 5], [-34, 75], [34, -75], [-82, -19], [82, 19]] },
  underground: { name: 'Underground', about: 'A long station hall you can get on top of, and a street each side', size: 'large', biome: 'city', plain: true, flat: true, bare: true, sky: 'Overcast', seed: 'underground', arena: 138, ready: true,
    bases: [[-116, 0], [116, 0]], flags: [[-88, 8], [-20, -39], [0, 0], [20, 39], [88, -8]], hills: [[0, 0], [-20, -39], [20, 39], [-88, 8], [88, -8]] },
  branchline: { name: 'Branch Line', about: 'A goods train with a village street each side, and bridges over it', size: 'large', biome: 'arctic', sky: 'Midday', seed: 'branch line', arena: 165, ready: true, wave: 0.4,
    bases: [[-140, 0], [140, 0]], flags: [[-88, 23], [-40, -56], [0, 9], [40, 56], [88, -23]], hills: [[0, 9], [-40, -56], [40, 56], [-88, 23], [88, -23]] }
};
for (const A of Object.values(ARENAS)) if (A.grow) { A.arena = Math.round(A.arena * A.grow); for (const list of [A.flags, A.hills, A.sites || []]) for (const p of list) { p[0] *= A.grow; p[1] *= A.grow; if (p.length > 2) p[2] *= A.rise || 1; } }
for (const A of Object.values(ARENAS)) { A.edge = [A.arena, A.arena]; A.big = A.size === 'large'; A.sites ||= []; }
const lethal = (A, x, y, z) => A.deep !== undefined && y < A.deep && !(A.hull && Math.abs(x) < A.hull[0] && Math.abs(z) < A.hull[1]);
const SIZES = { small: { name: 'Small', most: 12 }, large: { name: 'Large', most: 64 } };
// mode: leaves out the ones it can't be played on
const readyArenas = (size, mode) => Object.keys(ARENAS).filter(id => ARENAS[id].ready && ARENAS[id].size === size && (mode !== 'snd' || ARENAS[id].sites.length));
