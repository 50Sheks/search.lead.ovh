/* The multiplayer maps and game modes. The server reads this file too, so both ends always agree */
'use strict';

/* seed: the search that decides its small details. biome, sky: how it looks. arena: metres from the middle to the glass.
   You can go right up to it. deep: falling below this height kills you, apart from inside `hull`, half the width and depth of a boat. flat: level ground. plain: a city without its streets. bare: no grass or bushes. ready: whether it has been built yet (see js/world/arenas.js).
   flags, hills, sites: where Domination, Hardpoint and Search and Destroy happen, as [x, z], or [x, z, y] when it's upstairs. Sites are on the defenders' side, which is +x */
const ARENAS = {
  culdesac: { name: 'Cul-de-Sac', size: 'small', biome: 'forest', sky: 'Golden', seed: 'cul de sac', arena: 58, ready: true, flat: true,
    flags: [[-40.4, 7.6], [0, 0.4], [40.4, -7.6]], hills: [[0, 0.4], [-23, 3], [23, -3], [0, 31], [0, -31]], sites: [[23.4, 10], [40.4, -7.6]] },
  fishdock: { name: 'Fish Dock', size: 'small', biome: 'city', plain: true, flat: true, bare: true, sky: 'Overcast', seed: 'fish dock', arena: 36, ready: true,
    flags: [[-14.8, 12], [0, -2.6], [14.8, -12]], hills: [[0, 2.6], [-13.4, 0.6], [13.4, -0.6], [0, -13.4]], sites: [[13.2, 12.6], [6, -13.4]] },
  derrick: { name: 'The Derrick', size: 'small', biome: 'desert', flat: true, sky: 'High-noon', seed: 'derrick', arena: 42, ready: true,
    flags: [[-33.5, 10], [0, 0, 3.08], [33.5, -10]], hills: [[0, -8.6], [0, 0, 3.08], [-9.6, 12.4], [9.6, -12.4]], sites: [[16.6, 6.8], [9.6, -13]] },
  departures: { name: 'Departures', size: 'small', biome: 'city', plain: true, flat: true, bare: true, sky: 'Midday', seed: 'departures', arena: 58, ready: true,
    flags: [[-48, 0], [0, 5.4], [48, -0]], hills: [[0, -6], [0, 5.4], [0, 34], [0, -36.4]], sites: [[21, -13.6], [19.6, 9.4]] },
  scaffold: { name: 'Scaffold', size: 'small', biome: 'city', plain: true, flat: true, bare: true, sky: 'Rush-hour', seed: 'scaffold', arena: 58, deep: 9, ready: true,
    flags: [[-38.2, -5, 14], [0, 0, 11.2], [38.2, 5, 14]], hills: [[0, 0, 11.2], [-23, 0, 14], [23, 0, 14], [0, 11.4, 11.2]], sites: [[24.4, 8.6, 14], [18.6, -11, 14]] },
  marketday: { name: 'Market Day', size: 'small', biome: 'desert', flat: true, sky: 'Dust-storm', seed: 'market day', arena: 56, ready: true,
    flags: [[-45.4, 0], [-1, 6], [45.4, -0]], hills: [[0, 5.4], [-21.4, 12.4], [10, -1.4], [-20, -12]], sites: [[19, 12], [21, -4.8]] },
  riflerange: { name: 'Rifle Range', size: 'small', biome: 'forest', flat: true, sky: 'Misty', seed: 'rifle range', arena: 50, ready: true,
    flags: [[-39, 1], [0, 2], [39, -1]], hills: [[0, 2], [-18.4, -9], [18.4, 9], [0, -12.4]], sites: [[18.4, 9], [16, -13.6]] },
  villa: { name: 'The Villa', size: 'small', biome: 'tropics', flat: true, bare: true, sky: 'Golden', seed: 'villa', arena: 56, ready: true,
    flags: [[-45, 0], [0, -8.6], [45, -0]], hills: [[0, 9.6], [-23, -7.2], [23, 7.2], [0, -9.6]], sites: [[23.4, 7.4], [12.4, -13]] },
  coldfront: { name: 'Cold Front', size: 'small', biome: 'arctic', flat: true, sky: 'Midday', seed: 'cold front', arena: 54, ready: true,
    flags: [[-43, 1], [0, 2.6, 0.56], [43, -1]], hills: [[0, 2.6, 0.56], [-19.4, 7.6], [19.4, -7.6], [0, -15.6]], sites: [[19.6, 11.6], [12.4, -13]] },
  party: { name: 'Party Boat', size: 'small', biome: 'tropics', flat: true, bare: true, sky: 'Paradise', seed: 'party boat', arena: 52, deep: 1.2, hull: [29.5, 9.9], ready: true, sea: true,
    flags: [[-31.4, 3, 3.08], [0, 3.2, 3.08], [31.4, -3, 3.08]], hills: [[0, 3.2, 3.08], [-19.8, -1.6, 3.08], [19.8, 1.6, 3.08], [0, 0, 0]], sites: [[19.8, 1.6, 3.08], [17, -5.6, 0]] },
  halfpipe: { name: 'Half Pipe', size: 'small', biome: 'tropics', flat: true, bare: true, sky: 'Tropic dusk', seed: 'half pipe', arena: 56, ready: true,
    flags: [[-38.6, 3.4], [3, 0.2], [38.6, -3.4]], hills: [[3, 0.2], [-29, 25], [29, -25], [-29, -25], [29, 25]], sites: [[29, 25], [29, -25]] },
  /* The large ones are round, and go right up to the glass. bases: where each team starts. flags are for Conquest, A to E */
  horseshoe: { name: 'Horseshoe', size: 'large', biome: 'tropics', sky: 'Paradise', seed: 'horseshoe', arena: 190, ready: true, wave: 0.25,
    bases: [[-122, 118], [122, 118]], flags: [[-134, 20], [-92, -92], [0, -132], [92, -92], [134, 20]], hills: [[0, -132], [-92, -92], [92, -92], [-134, 20], [134, 20]] },
  oldtown: { name: 'Old Town', size: 'large', biome: 'desert', sky: 'Dust-storm', seed: 'old town', arena: 170, ready: true, wave: 0.2,
    bases: [[-142, 0], [142, 0]], flags: [[-84, -30], [-30, 66], [0, 0], [30, -66], [84, 30]], hills: [[0, 0], [-30, 66], [30, -66], [-84, -30], [84, 30]] },
  radiomast: { name: 'Radio Mast', size: 'large', biome: 'forest', sky: 'Golden', seed: 'radio mast', arena: 210, ready: true, wave: 0.5,
    bases: [[-174, 40], [174, -40]], flags: [[-108, -34], [-44, 98], [0, 0], [44, -98], [108, 34]], hills: [[0, 0], [-44, 98], [44, -98], [-108, -34], [108, 34]] },
  underground: { name: 'Underground', size: 'large', biome: 'city', plain: true, flat: true, bare: true, sky: 'Overcast', seed: 'underground', arena: 160, ready: true,
    bases: [[-134, 0], [134, 0]], flags: [[-92, 26], [-44, 0], [0, 0], [44, 0], [92, -26]], hills: [[0, 0], [-92, 26], [92, -26], [-44, 0], [44, 0]] },
  branchline: { name: 'Branch Line', size: 'large', biome: 'arctic', sky: 'Midday', seed: 'branch line', arena: 220, ready: true, wave: 0.4,
    bases: [[-184, 0], [184, 0]], flags: [[-118, 34], [-52, -72], [0, 12], [52, 84], [118, -34]], hills: [[0, 12], [-52, -72], [52, 84], [-118, 34], [118, -34]] }
};
for (const A of Object.values(ARENAS)) { A.edge = [A.arena, A.arena]; if (A.size === 'large') { A.big = true; A.sites = []; } }
const lethal = (A, x, y, z) => A.deep !== undefined && y < A.deep && !(A.hull && Math.abs(x) < A.hull[0] && Math.abs(z) < A.hull[1]);
const SIZES = { small: { name: 'Small', most: 12 }, large: { name: 'Large', most: 64 } };
const readyArenas = size => Object.keys(ARENAS).filter(id => ARENAS[id].ready && ARENAS[id].size === size);
