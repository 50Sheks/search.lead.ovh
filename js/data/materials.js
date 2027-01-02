/* What things are made of. A part's colour is three numbers and a fourth: from 0 to 1 that's how much it glows, and below 0 it's one of these,
   which shaders.js draws the surface of (`made` and `main`) and renderer.js draws the pattern for. The numbers have to match the ones there */
'use strict';

const MAT = {
  glass: -1, tinted: -1.35,                              // see-through, and darker
  gloss: -2, wet: -2.1, carbon: -2.3,                    // mirror-bright, with a fleck in it as car paint has; without the fleck; and carbon weave
  windows: -3,                                           // the front of a building, windows and all
  metal: -4, wood: -5, grip: -6,                         // machined metal, grained wood, the rubbery plastic on handles and panels
  knit: -7, cloth: -7.3, camouflage: -7.4,               // coarse, as curtains and carpets are; finer, for clothes; and blotched
  fur: -8,
  brick: -9, plaster: -10, planks: -11, tin: -12,        // walls. tin: corrugated, and rusting
  leaves: -13, bark: -14,
  blocks: -15, tiles: -16,                               // cut stone, roof tiles
  scales: -17,
  concrete: -18                                          // and any other bare stone
};
