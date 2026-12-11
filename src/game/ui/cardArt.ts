import type Phaser from 'phaser';
import type { CardDefinition } from '../../engine';
import { GROUP_COLORS } from '../layout';
import { TEXTURE_KEYS } from '../scenes/keys';

/** The art box on a card (CardView places it at 10, 34). */
export const CARD_ART_WIDTH = 120;
export const CARD_ART_HEIGHT = 64;

/** Icons are 12×12 pixels drawn at ×4, the room's scale (STYLE_GUIDE.md §4). */
const ICON_SIZE = 12;
const ICON_SCALE = 4;

/**
 * Colours for the icon letters: ink outline, highlight, and a light and a
 * dark shade of red, gold, green, purple, blue, steel, wood, stone, plus
 * skin (paper) and cyan. A dot is transparent.
 */
const PALETTE: Readonly<Record<string, number>> = {
  o: 0x2a2238,
  w: 0xfffdf4,
  r: 0xd9534f,
  R: 0x8e2c2a,
  y: 0xf2c14e,
  Y: 0xb5832a,
  g: 0x8fd16a,
  G: 0x3f7a35,
  p: 0xc79cff,
  P: 0x6a4a9c,
  b: 0x7fb2ff,
  B: 0x3f5fa8,
  s: 0xd5dbe5,
  S: 0x7a8698,
  n: 0xb7772a,
  N: 0x6b3d17,
  e: 0xb3ada4,
  E: 0x6e6860,
  k: 0xf6e3c0,
  c: 0xaedfe4,
};

/**
 * One small picture per card, by art key, so cards can be told apart at a
 * glance. Placeholder art drawn in code; real art replaces it under the same
 * texture keys (CLAUDE.md, "Presentation").
 */
export const CARD_ICONS: Readonly<Record<string, readonly string[]>> = {
  // A boxing glove with speed lines.
  quick_jab: [
    '............',
    '....ooooo...',
    '...orrrrro..',
    '.o.orrrwrro.',
    '...orrrrrro.',
    'oo.orrrrrro.',
    '...orrrrrro.',
    '.o.oRrrrrro.',
    '....oRRRRo..',
    '....owwwo...',
    '....ooooo...',
    '............',
  ],
  // A big hammer.
  heavy_swing: [
    '............',
    '.oooooooooo.',
    '.osssssswso.',
    '.osssssssso.',
    '.oSSSSSSSSo.',
    '.oooooooooo.',
    '....onno....',
    '....onno....',
    '....onNo....',
    '....onNo....',
    '....onNo....',
    '....oooo....',
  ],
  // A blue shield.
  guard_up: [
    '............',
    '.oooooooooo.',
    '.obbbbbbbbo.',
    '.obwbbbbbbo.',
    '.obwbbbbbbo.',
    '.obbbbbbbbo.',
    '.oBbbbbbbBo.',
    '..oBbbbbBo..',
    '..oBBbbBBo..',
    '...oBBBBo...',
    '....oBBo....',
    '.....oo.....',
  ],
  // A cloud breathing out wind.
  deep_breath: [
    '............',
    '....oooo....',
    '...owwwwo...',
    '.ooowwwwwoo.',
    'owwwwwwwwwwo',
    'owwwwwwwwcwo',
    '.occcccccco.',
    '..oooooooo..',
    '............',
    '.BBBBBB.....',
    '....BBBBBB..',
    '..BBBB......',
  ],
  // A sprout in a pot.
  grow: [
    '............',
    '...oo..oo...',
    '..oggooggo..',
    '.ogggoogggo.',
    '.oGggooggGo.',
    '..oGGooGGo..',
    '...ooGGoo...',
    '....oGGo....',
    '.oooooooooo.',
    '.onnnnnnnno.',
    '..oNnnnnNo..',
    '...oooooo...',
  ],
  // A big glove landing, with gold impact lines.
  haymaker: [
    'y....y......',
    '.y..y.......',
    '...oooooo...',
    'yyorrrrrro..',
    '..orrwrrrro.',
    '.orrrrrrrro.',
    '.oRrrrrrrro.',
    '.oRRrrrrrRo.',
    '..oRRRRRRo..',
    '...owwwwo...',
    '...owwwwo...',
    '...oooooo...',
  ],
  // A blue shield split by a crack.
  shatter: [
    '............',
    '.oooo.ooooo.',
    '.obbo.obbbo.',
    '.obwbo.obbo.',
    '.obbbo.obbo.',
    '.obbo.obbbo.',
    '.oBbo.obbBo.',
    '..oBo.obBo..',
    '..oBBo.oBo..',
    '...oBo.Bo...',
    '....o..o....',
    '.y........y.',
  ],
  // A first-aid kit.
  field_remedy: [
    '............',
    '....oooo....',
    '....o..o....',
    '.oooooooooo.',
    '.owwwwwwwwo.',
    '.owwwggwwwo.',
    '.owwggggwwo.',
    '.owwggggwwo.',
    '.owwwggwwwo.',
    '.owwwwwwwwo.',
    '.oSSSSSSSSo.',
    '.oooooooooo.',
  ],
  // A sword on a shield.
  counterpoint: [
    '.....oo.....',
    '.oooowsoooo.',
    '.obbowsobbo.',
    '.obbowsobbo.',
    '.obbowsobbo.',
    '.obyyyyyybo.',
    '.oBbonnobBo.',
    '..oBonnoBo..',
    '...oByyBo...',
    '....oBBo....',
    '.....oo.....',
    '............',
  ],
  // A syringe and a drop of venom.
  venom_needle: [
    '..ooooooooo.',
    '.....oso....',
    '...ooooooo..',
    '...owgggGo..',
    '...owgggGo..',
    '...owgggGo..',
    '...ooooooo..',
    '.....oso....',
    '.....oso....',
    '......o.....',
    '.....ogo....',
    '......o.....',
  ],
  // A bubbling flask.
  bitter_brew: [
    '....p..p....',
    '......p.....',
    '....oooo....',
    '....owwo....',
    '....owwo....',
    '...oowwoo...',
    '..owpppppo..',
    '.owppwppppo.',
    '.opppppppPo.',
    '.oPppppppPo.',
    '..oPPPPPPo..',
    '...oooooo...',
  ],
  // A green shield with a poison drop.
  noxious_guard: [
    '............',
    '.oooooooooo.',
    '.oggggggggo.',
    '.owgggggggo.',
    '.owggPPgggo.',
    '.oggPppPggo.',
    '.oGgPppPgGo.',
    '..oGgPPgGo..',
    '..oGGggGGo..',
    '...oGGGGo...',
    '....oGGo....',
    '.....oo.....',
  ],
  // A sprout in a pot.
  cultivate: [
    '............',
    '.ooo....ooo.',
    'oggGo..oGggo',
    'ogggGooGgggo',
    '.oggGooGggo.',
    '..oooGGooo..',
    '....oGGo....',
    '....oGGo....',
    '.oooooooooo.',
    '.onnnnnnnno.',
    '..onnnnnNo..',
    '...oooooo...',
  ],
  // An explosion.
  catalytic_burst: [
    'o....oo....o',
    '.o..oyyo..o.',
    '..oooyyooo..',
    '..oyyyyyyo..',
    'ooyyywwyyyoo',
    'oyyywwwwyyyo',
    'oyyywwwwyyyo',
    'ooyyywwyyyoo',
    '..oyyyyyyo..',
    '..oooyyooo..',
    '.o..oyyo..o.',
    'o....oo....o',
  ],
  // A spotted mushroom.
  spore_engine: [
    '............',
    '...oooooo...',
    '..oppwpppo..',
    '.oppppppwpo.',
    '.owppppppPo.',
    'opppPpppPppo',
    'oooooooooooo',
    '...owwwwo...',
    '...owwwso...',
    '...owwwso...',
    '..oowwwsoo..',
    '.GGGGGGGGGG.',
  ],
  // A stone wall.
  stonewall: [
    '............',
    'oooooooooooo',
    'oweeeoweeeeo',
    'oeeeeoeeeeEo',
    'oooooooooooo',
    'oeoweeeeoweo',
    'oEoeeeeEoeEo',
    'oooooooooooo',
    'oweeeoweeeeo',
    'oeeeEoeeeeEo',
    'oooooooooooo',
    '............',
  ],
  // A shield struck by lightning.
  shield_tap: [
    '............',
    '.oooooooooo.',
    '.obbbbbbybo.',
    '.owbbbbyybo.',
    '.owbbbyybbo.',
    '.obbyyyyybo.',
    '.oBbbbyybBo.',
    '..oBbyybBo..',
    '..oBByBBBo..',
    '...oBBBBo...',
    '....oBBo....',
    '.....oo.....',
  ],
  // A steel shield with a gold plus.
  reinforce: [
    '............',
    '.oooooooooo.',
    '.osssssssso.',
    '.oswsyyssso.',
    '.osyyyyyyso.',
    '.osyyyyyyso.',
    '.oSssyyssSo.',
    '..oSssssSo..',
    '..oSSssSSo..',
    '...oSSSSo...',
    '....oSSo....',
    '.....oo.....',
  ],
  // An armour plate charging forward.
  ramplate: [
    '............',
    'ooooo.......',
    'osssoo......',
    'oswsso..r...',
    'oswsso..rr..',
    'osssssrrrrr.',
    'osssssrrrrr.',
    'oSsSso..rr..',
    'oSSSso..r...',
    'oSSSoo......',
    'ooooo.......',
    '............',
  ],
  // A plumed iron helmet.
  iron_memory: [
    '.....yy.....',
    '...ooyyoo...',
    '..osswssso..',
    '.osswssssso.',
    '.oswsssssso.',
    '.osssssssso.',
    '.osooooooSo.',
    '.osssssssSo.',
    '.oSSo..oSSo.',
    '.oooo..oooo.',
    '............',
    '............',
  ],
  // A wooden barricade.
  brace: [
    '............',
    '..oo....oo..',
    '..on....no..',
    'oooooooooooo',
    'onnnnnnnnnno',
    'oNNNNNNNNNNo',
    'oooooooooooo',
    '..on....no..',
    'oooooooooooo',
    'onnnnnnnnnno',
    'oNNNNNNNNNNo',
    'oooooooooooo',
  ],
  // A lightning bolt.
  spark: [
    '......oooo..',
    '.....oyyo...',
    '....oyyo....',
    '...oyyo.....',
    '..oyyyoooo..',
    '..oyyyyyyo..',
    '..ooooyyo...',
    '.....oyo....',
    '....oyo.....',
    '...oyo......',
    '...oo.......',
    '............',
  ],
  // A page with a music note.
  arcane_note: [
    '............',
    '..oooooooo..',
    '..okkkPPko..',
    '..okkkPkPo..',
    '..okkkPkko..',
    '..okkkPkko..',
    '..okPPPkko..',
    '..okPPPkko..',
    '..okkkkkko..',
    '..okkkkkko..',
    '..oooooooo..',
    '............',
  ],
  // A candle flame.
  flicker: [
    '.....o......',
    '....oyo.....',
    '....oyyo....',
    '...oyyyo....',
    '...oyrryo...',
    '...oyrwyo...',
    '....oyyo....',
    '....owwo....',
    '....owwo....',
    '....owso....',
    '...oooooo...',
    '...onnnno...',
  ],
  // Double chevrons.
  momentum: [
    '............',
    '.oo...oo....',
    '.oyo..oyo...',
    '..oyo..oyo..',
    '...oyo..oyo.',
    '....oyo..oyo',
    '....oyo..oyo',
    '...oyo..oyo.',
    '..oyo..oyo..',
    '.oyo..oyo...',
    '.oo...oo....',
    '............',
  ],
  // Rings spreading from a point.
  echo_pulse: [
    '...cccccc...',
    '.cc......cc.',
    '.c..cccc..c.',
    'c..c....c..c',
    'c.c..yy..c.c',
    'c.c.yyyy.c.c',
    'c.c.yyyy.c.c',
    'c.c..yy..c.c',
    'c..c....c..c',
    '.c..cccc..c.',
    '.cc......cc.',
    '...cccccc...',
  ],
  // A ringing bell.
  resonance: [
    '.....oo.....',
    '....oyyo....',
    '...oyyyyo...',
    '...oywyyo...',
    '..oyywyyyo..',
    '..oyywyyyo..',
    '..oyyyyyyo..',
    '.oyyyyyyyyo.',
    'oooooooooooo',
    '.....oo.....',
    '....oYYo....',
    '.....oo.....',
  ],
};

/** Draws every card's art texture: its icon on the group colour, or a pattern for a card with no icon yet. */
export function makeCardArtTextures(scene: Phaser.Scene, cards: readonly CardDefinition[]): void {
  for (const card of cards) {
    const key = TEXTURE_KEYS.cardArt(card.artKey);
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    const colors = GROUP_COLORS[card.group];
    g.fillStyle(colors.art);
    g.fillRect(0, 0, CARD_ART_WIDTH, CARD_ART_HEIGHT);
    const icon = CARD_ICONS[card.artKey];
    if (icon === undefined) paintPattern(g, card.artKey, colors);
    else {
      paintHalo(g, colors.face);
      paintIcon(g, icon, card.artKey);
    }
    g.generateTexture(key, CARD_ART_WIDTH, CARD_ART_HEIGHT);
    g.destroy();
  }
}

/** A soft oval of the card's face colour behind the icon, in ×4 pixels so it matches the icon. */
function paintHalo(g: Phaser.GameObjects.Graphics, color: number): void {
  const columns = CARD_ART_WIDTH / ICON_SCALE;
  const rows = CARD_ART_HEIGHT / ICON_SCALE;
  const cx = (columns - 1) / 2;
  const cy = (rows - 1) / 2;
  g.fillStyle(color, 0.45);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      if (((x - cx) / 10) ** 2 + ((y - cy) / 7.6) ** 2 <= 1) g.fillRect(x * ICON_SCALE, y * ICON_SCALE, ICON_SCALE, ICON_SCALE);
    }
  }
}

function paintIcon(g: Phaser.GameObjects.Graphics, rows: readonly string[], artKey: string): void {
  const left = (CARD_ART_WIDTH - ICON_SIZE * ICON_SCALE) / 2;
  const top = (CARD_ART_HEIGHT - ICON_SIZE * ICON_SCALE) / 2;
  if (import.meta.env.DEV && (rows.length !== ICON_SIZE || rows.some((row) => row.length !== ICON_SIZE))) {
    console.warn(`Card icon ${artKey} is not ${String(ICON_SIZE)}×${String(ICON_SIZE)}.`);
  }
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = PALETTE[row.charAt(x)];
      if (color === undefined) continue;
      g.fillStyle(color);
      g.fillRect(left + x * ICON_SCALE, top + y * ICON_SCALE, ICON_SCALE, ICON_SCALE);
    }
  });
}

/** The old placeholder: a shape picked from a hash of the art key, for cards that have no icon yet. */
function paintPattern(g: Phaser.GameObjects.Graphics, artKey: string, colors: { face: number; accent: number }): void {
  let hash = 0;
  for (const ch of artKey) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const w = CARD_ART_WIDTH;
  const h = CARD_ART_HEIGHT;
  g.fillStyle(colors.accent);
  const cx = 30 + (hash % 60);
  const cy = 20 + ((hash >>> 8) % 24);
  switch (hash % 3) {
    case 0:
      g.fillCircle(cx, cy, 12 + ((hash >>> 4) % 10));
      break;
    case 1:
      g.fillTriangle(cx, cy - 18, cx - 18, cy + 16, cx + 18, cy + 16);
      break;
    default:
      g.fillRect(cx - 16, cy - 14, 32, 28);
  }
  g.fillStyle(colors.face, 0.6);
  for (let i = 0; i < 4; i++) g.fillRect(((hash >>> (i * 3)) % (w - 12)) + 2, ((hash >>> (i * 5)) % (h - 10)) + 2, 6, 4);
}
