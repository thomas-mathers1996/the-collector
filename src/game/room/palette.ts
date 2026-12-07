/**
 * The bedroom's colours (STYLE_GUIDE.md §2, docs/ROOM_ART_PLAN.md), sampled
 * from the dark-plank target (`art/room/target-dark-plank.png`) and Tom's
 * images. Used by the room's code art and light, and by screens opened from
 * the room that match it.
 */
export const ROOM_PALETTE = {
  // Back wall: warm plaster, shaded towards the ceiling, over a dark wainscot.
  wallCream: 0xd48b51,
  wallLight: 0xdb9659,
  wallShade: 0xc87c4b,
  wallDeep: 0xa76642,
  wallTop: 0x8f5537,
  wainscot: 0x6b2e18,
  wainscotLight: 0x7d3a1f,
  wainscotDark: 0x351a10,
  lip: 0xbb5922,
  // Floor: dark reddish wood planks, lit from the top left.
  floor: 0x92431f,
  floorWarm: 0x974520,
  floorMid: 0x8c401f,
  floorLight: 0x9e4a20,
  floorHi: 0xa9501f,
  floorShade: 0x833d1f,
  floorSeam: 0x612e18,
  // Furniture wood and the outline colour.
  wood: 0xa4661f,
  woodLight: 0xc98a3c,
  woodDark: 0x814328,
  woodDeep: 0x5e3020,
  ink: 0x3a1c10,
  // The frame: orange wood with a bright lip, a dark inner edge and a shadowed top.
  frame: 0xb85320,
  frameLight: 0xeb801d,
  frameDark: 0x803b15,
  frameTop: 0x953f22,
  frameInner: 0x472112,
  frameOuter: 0x55251b,
  // Olive textiles and plants.
  olive: 0x8a9a48,
  oliveLight: 0xa9b763,
  oliveDark: 0x5f6c30,
  plant: 0x719744,
  plantLight: 0x9cc25a,
  plantDark: 0x2e5a2a,
  pot: 0xc8843a,
  potLight: 0xe0a25a,
  potDark: 0x8e5522,
  // The rug and doormat, after Tom's target image: a tan weave in an olive-brown border.
  rugTan: 0xdfa155,
  rugTanLight: 0xeab063,
  rugTanShade: 0xc98d45,
  rugBorder: 0x7f6420,
  rugBorderLight: 0x9a7a2c,
  rugBorderDark: 0x5c4618,
  // Cream and linen for sheets, rugs and paper.
  linen: 0xf1e2c0,
  linenShade: 0xd6c19a,
  // Accents.
  fabricBlue: 0x4a6ea6,
  red: 0xc8463a,
  purple: 0x7a5aa0,
  coin: 0xe9b636,
  lampShade: 0xffd889,
  lampShadeDark: 0xe6a84e,
  glow: 0xffc870,
  highlight: 0xfffdf4,
  // The window at dusk.
  skyTop: 0x3c3a78,
  skyMid: 0x7a5aa0,
  skyLow: 0xe08a6a,
  skyGlow: 0xf6b06a,
  hills: 0x4a2e58,
  sky: 0xaedfe4,
  screen: 0x2e8f86,
  screenLight: 0x7fe0c8,
  beige: 0xd5d1c8,
  beigeDark: 0xaaa497,
  // Card groups, for binders, boxes and boosters.
  poison: 0x8acb9e,
  fortress: 0xf4df8e,
  spell: 0xaedfe4,
  // The player.
  skin: 0xf2c8a0,
  skinShade: 0xd9a47c,
  hair: 0x5a3a22,
  hairLight: 0x7a5232,
  hoodie: 0x5a78d2,
  hoodieLight: 0x7f9ae0,
  hoodieDark: 0x3f58a8,
  trousers: 0x302616,
  blush: 0xf0a8a0,
} as const;
