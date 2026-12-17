# The Collector: Style Guide

Status: **draft v0.2 (2026-12-05)**, main room references added in §2. First written from an analysis of the 14 images in `references/`. It applies to all art and UI work. Treat every value here as a starting proposal and tune it once real art exists (GDD Phases 5–6).

> **Making art:** the practical rules, the furniture size standard, the palette and the art tools (`art:import`, `art:check`, hot reload) are in `art/README.md`. Where a size or colour here differs, `art/README.md` and `art/style.json` are current.

## Ground rules

- The images in `references/` are **inspiration only**. They are other studios' and people's work. Never put them, or traced or edited versions of them, into the game, the build or any public material. The folder is git-ignored, so it is not in the GitHub backup. The originals are also kept in the user's Downloads folder.
- Every character, creature, card illustration, logo and environment in The Collector must be **original** (GDD §1). Take ideas from the references (mood, layout, readability, colour logic), not their designs.
- Never copy a reference's exact layout, character design, logo or name.
- Pixel art always uses whole-number scaling and nearest-neighbour filtering. Text must stay readable (GDD §8).

## 1. Visual direction in one line

**A warm, lived-in handheld-era bedroom, a chunky retro PC that is your gateway to rivals and packs, and cards with bold, colour-coded art that pop off the screen.**

Pillars:

1. **Cosy and owned.** The room should feel warm, cluttered in a pleasant way, and personal. Collecting shows up physically in it (binder, display cabinet).
2. **Readable first.** Every number that matters in a duel (health, shield, poison, energy, cost) can be read at a glance and never depends on colour alone.
3. **Colour means something.** Each card group has its own colour family, used the same way on card frames, effects and rival themes.
4. **One coherent pixel style.** References in other styles (vector, painted, 3D) are translated into our pixel style, never mixed in as they are.

## 2. Reference index: what to take and what to avoid

Naming scheme: `references/<category>/<category>_<subject>[_<source>].jpeg`. The source is included where it is known for certain.

### Battle screen (`references/battle-screen/`)

| File | What it shows | Take from it | Avoid |
| --- | --- | --- | --- |
| `battle_duel-screen-action-menu_pokemon-tcg-gbc.jpeg` | Pokémon Trading Card Game (Game Boy Color) duel: opponent's active card at top right, player's at middle left, a framed command menu at the bottom. | The cream-and-ink retro panel look. Clear top (opponent) / bottom (player) split. A framed menu with a cursor for keyboard play. Few, large, all-caps labels. Card art shown inside a framed window. | Pokémon creatures, names and icons. HP drawn as pips (we have 40 health, so use bars plus numbers). The very limited Game Boy Color palette as a hard limit. |
| `battle_combat-hand-energy-end-turn_slay-the-spire.jpeg` | Slay the Spire combat: fanned hand at the bottom, energy orb (3/3) at bottom left, draw pile bottom left, discard pile bottom right, End Turn button, health bars under each combatant. | **Our main layout model** (same rules: energy 3, draw 5, attack and skill cards). Energy orb next to the hand. Pile counters in opposite corners. The hovered card enlarged and lifted. Cost in a circle at the top left of each card. Type label under the art. Short effect text. A large End Turn button. Status icons with numbers beside health. | Its painted, non-pixel art style. Its card frames and character designs. Dark dungeon backgrounds (our duels happen "on the computer", so they should feel lighter and cosier). |
| `battle_card-board-with-portraits_shovel-knight-joustus.jpeg` | Shovel Knight: King of Cards, Joustus minigame: a board with player and opponent portraits in the top corners, colour-coded card backs (blue = player, red = opponent), deck counts (11/16), and a "PLACE CARD" prompt bar. | Opponent and player **portrait frames in the corners**. A **team colour per side**. Deck counts shown as numbers. A one-line prompt bar ("YOUR TURN", "MAX IS THINKING…"). Strong NES-style pixel readability with dark outlines. | Grid, board or lane gameplay (out of scope, GDD §4 and §10). Its characters and gems. |

### Bedroom hub (`references/bedroom-hub/`)

**Main room references (chosen 2026-12-05):** `room_collector-bedroom-plank-floor-rugs_ai-concept.png` (first choice) and `room_collector-bedroom-brick-floor_ai-concept.png`. They set what the room contains, how it is laid out and how it feels. They are AI-generated, so their pixels are mixed sizes and their edges soft: use them for layout, props and mood only, never to trace or measure. For pixel size and drawing technique, use the hand-drawn references below.

| File | What it shows | Take from it | Avoid |
| --- | --- | --- | --- |
| `room_collector-bedroom-plank-floor-rugs_ai-concept.png` | A wide collector's bedroom: bed with a dog plush and bedside lamp, centred window with curtains, computer desk with headphones, a tall shelf of binders, card boxes and packs topped with figurines, a card table with a play mat on a rug, a bean bag on a round rug, a sleeping cat, posters, string lights. | **The room's story:** every corner says "card collector". **Zones with a job:** bed corner, computer desk (Rivals and Shop), collection shelf (Binder and Display cabinet), card table (a natural spot for the deckbuilder). Wooden plank floor. **Rugs that group furniture** and fill the open middle. Warm glows: lamps, string lights, a soft violet strip under the back wall. | Its mixed pixel sizes and soft edges. Leaning on purple and green everywhere: violet belongs to Spellcasting and Luna, so keep the room's accents warmer and more neutral. |
| `room_collector-bedroom-brick-floor_ai-concept.png` | The same idea with a honey brick floor: a desk with computer, a binder shelf and a card-box cabinet with purple underglow and figurines on top, a card table with a play mat, two large posters, a bean bag. | The **figurines on top of the cabinet** and the **glow under the shelves** (Display cabinet). Card boxes and packs as clutter. Framed small prints in rows. | The large empty floor in the middle. Its mixed pixel sizes. |

| File | What it shows | Take from it | Avoid |
| --- | --- | --- | --- |
| `room_bedroom-plants-bookshelf_stardew-valley.jpeg` | Stardew Valley bedroom with green wood-panelled walls, a wooden floor, many plants, a bed, a bookshelf, a rug, a cat and the player. | The **top-down three-quarter view** and the room drawn as a cutaway with a thick orange frame. Warm, saturated wood tones against green walls. Lots of small props that make the room feel lived in. Character size relative to furniture. | Stardew's character and furniture designs. Its exact tile and border art. |
| `room_cozy-bedroom-desk-bookshelf-cat.jpeg` (source unknown) | A cosy yellow bedroom: bed, desk with binders, bookshelf, wardrobe, mirror, a framed butterfly collection, tea table on a patchwork rug, cat, sofa, armchair, a small TV/console. | **Closest match to our room's mood.** A light, warm palette (honey floor, cream walls). Clean dark-brown outlines instead of black. Subtle drop shadows. The desk with binders (our Desk), the framed collection (our Display cabinet), the bookshelf (our Bookshelf/binder). Every object readable at a glance. | Copying its layout or any specific furniture sprite. |
| `room_house-interior-two-characters_pokemon-rse.jpeg` | Pokémon Ruby/Sapphire/Emerald (Game Boy Advance): house interior with two characters, a table and chairs on a blue rug, a TV and a kitchen counter. | **Character sprite scale and proportions** (about 16×32 px, big head, four directions). Simple furniture readable on a 16 px grid. Clear interaction targets. Classic handheld RPG feel (GDD §1). | Pokémon trainer designs. Its slightly flat lighting (we want the warmth of the two references above). |

### Card art (`references/card-art/`)

| File | What it shows | Take from it | Avoid |
| --- | --- | --- | --- |
| `cardart_wizard-casting-lightning-cartoon.jpeg` (source unknown) | A cartoon wizard in an olive robe with goggles and a staff, surrounded by electric cyan lightning on black. | **Spellcasting group mood:** electric cyan energy against muted, earthy clothing so the magic pops. A clear silhouette with readable props (hat, staff, orb). | Its smooth vector rendering (translate to pixel art). The specific character design. |
| `cardart_hooded-caster-green-lightning-flat-vector.jpeg` (source unknown) | A hooded figure in green robes with a skull-like face and glowing eyes, unleashing yellow-green energy. Flat, angular shapes. | **Poison group mood:** layered greens, from dark (#2A4437) to light (#8ACB9E), with toxic yellow highlights. Dramatic diagonal composition. A strong rim light separating figure from background. | Horror intensity. Keep it cosy-competitive, more "mischievous alchemist" than "undead". |
| `cardart_golden-knight-shield-block-flat-vector.jpeg` (same unknown series as above) | A golden-armoured knight blocking a beam with a large shield, with a ghostly skull figure behind, on a deep blue background. | **Fortress group mood:** warm gold and bronze against deep navy. The impact flash on the shield reads as "block". A low camera angle makes defence feel heroic. | The skull figure. Copying the poses. |

These three are **not pixel art**. Use them for colour logic, composition and mood, then redraw in our pixel style (see §4).

### Collection and display (`references/collection-and-display/`)

| File | What it shows | Take from it | Avoid |
| --- | --- | --- | --- |
| `collection_display-cabinet-retro-games-photo.jpeg` | A real photo of a lit glass display cabinet with retro game boxes, bead-art sprites and figures. | **The feeling of the Display cabinet** (GDD §3): glass shelves, bright inner lighting, items on stands, pride of ownership. Use it for the room object (a small lit cabinet sprite) and the favourites screen (cards on shelves). | Dragon Quest, Mega Man and any other real-world products or logos. |
| `collection_card-binder-owned-counts-foils.jpeg` (source unknown) | A collection binder: two-page spread with 3×2 card pockets per page, quantity badges (×1, ×3, ×9), an "Owned Cards" toggle, page navigation (<< ×10, < ×1, 29/36, ×1 >, ×10 >>) and a collection counter (422/1728). | **Our Binder layout** (GDD §3 and §5): two-page spread, quantity badges, owned-only toggle, page navigation, a progress counter (cards found out of 24). The gem/rarity mark in the card corner. Effect text kept short on the card face. | Foil and holo variants (**out of scope**, GDD §10). The 3D-rendered binder and smooth card art (redraw as pixel UI). Its creatures. |

### Computer and shop (`references/computer-and-shop/`)

| File | What it shows | Take from it | Avoid |
| --- | --- | --- | --- |
| `computer_pixel-desktop-shop-and-chat.jpeg` (source unknown) | A pixel-art in-game PC seen at a desk: a retro web shop with categories and products, a chat window with avatar portraits, a taskbar clock, money and meter displays beside the monitor, and a "DAY 1" newspaper on the desk. | **The computer as a diegetic screen:** a monitor bezel framing a retro OS. Small pixel **avatar portraits** for rival profiles and messages. Coin balance and **day counter** always visible (GDD §3: Bed advances the day). | Its shop categories and themes. Its realistic office setting. |
| `computer_cozy-sticker-shop-browser.jpeg` (source unknown; the shop in the image is called "Spellgarden") | A pastel purple pixel-art browser showing a shop grid: item tiles with an image, name, coin icon and price, a coin and heart counter bar, and home/edit buttons. | **Our Shop screen:** item tiles with picture, name and coin price. A big chunky pixel font. Generous padding. A friendly bottom bar with the coin balance. A cosy, upbeat tone for spending coins. | Its saturated purple theme across the whole UI (keep violet as a Spellcasting accent). Its sticker content. |
| `computer_retro-os-windows-rpg_kingsway.jpeg` | Kingsway: an RPG played through a fake retro desktop OS with windows for player stats, backpack, skills, status bars, log, messages, world map, a level-up dialog and a taskbar. | **The structure of the computer UI:** desktop icons for apps (Rivals, Shop), windows with title bars and close buttons, a taskbar with clock and day. **The combat log style:** names coloured by side and damage numbers highlighted. Health and magic bars with the number printed inside. | Window clutter. The MVP computer needs only 2–3 apps, and one window at a time is enough. Its logo and content. |

## 3. Colour

### 3.1 What the references show

| Reference | Key colours (sampled) | Lesson |
| --- | --- | --- |
| Pokémon TCG (GBC) | cream #E0DFC0, ink #302616, green #3D6936 / #6E9365 | Cream panels with dark warm ink read clearly and feel retro. |
| Slay the Spire | near-black warm browns #1A0A06–#4B281E, skill-card cyan rim #63E5E9 | Bright card frames pop on a dark field. Too dark for our cosy tone. |
| Joustus | wood #512F01 / #371A0E, teal #46866B | Team colours (blue vs red) instantly show who owns what. |
| Stardew bedroom | floor #E4AA7B, wall green #496E31, frame orange #EF8D32, dark wood #814328 | Warm floors with cool-green walls give a balanced, cosy room. |
| Cozy yellow bedroom | floor #E7C43C, wall cream #FFF8E6, sofa green #719744, dark brown outline #412B1C | A light, sunny room. Brown outlines are softer than black. |
| Pokémon RSE house | floor #CABE58, rug blue #6990C3, pink #F0C9E8, chair green #AFF968 | Pastel accents keep a room friendly. |
| Hooded caster (Poison) | #2A4437, #4A8762, #8ACB9E, highlight #FEF9A7, rim #0B798F | A natural poison ramp. |
| Golden knight (Fortress) | gold #F4DF8E, bronze #9B8359, navy #04388C / #001D6F | Gold on navy reads as "defence". |
| Wizard (Spellcasting) | electric cyan #AEDFE4, robe olive #5A4D35 | Cyan magic stands out against earthy colours. |
| Retro OS / shops | OS blue #5A78D2, window grey #D5D1C8, desktop #7E90C0, coin gold #E9B636, purple #AB5FDD / #793AB4 | Classic OS colours make the computer instantly recognisable. Gold coins are universal. |

### 3.2 Proposed starting palette

The swatch sheet is in `STYLE_GUIDE_palette.png`.

**Room (warm bedroom):** wall cream #FFF8E6 · wall shade #E8DCC0 · floor wood #E4AA7B · floor shade #C37743 · furniture wood #A4661F · wood dark #814328 · outline ink #412B1C · plant #719744 · plant dark #2E5A2A · rug teal #46866B · fabric blue #6990C3 · fabric pink #F0C9E8

**UI (retro handheld plus computer):** panel cream #E0DFC0 · panel shade #C5BAA3 · ink #302616 · handheld green #3D6936 · OS title blue #5A78D2 · OS window #D5D1C8 · desktop #7E90C0 · highlight #FFFDF4

**Card groups (frame colour families):**

| Group | Light | Mid | Dark/backdrop |
| --- | --- | --- | --- |
| Neutral | #B8AE98 | n/a | #595940 |
| Poison | #8ACB9E | #4A8762 | #2A4437 |
| Fortress | #F4DF8E | #9B8359 | #04388C |
| Spellcasting | #AEDFE4 | #0B798F | #793AB4 |

**Status and economy:** health #D64545 · shield #6990C3 · poison #4A8762 · energy #EF8D32 · coins #E9B636

**Rarity marks:** common #A7A091 · uncommon #79C9BD · rare #E9B636

### 3.3 Colour rules

- Use warm dark outlines (#412B1C, ink #302616) instead of pure black. Use cream or highlight instead of pure white.
- Hue-shift shading: shadows lean cooler (towards blue or purple), highlights lean warmer (towards yellow), as in the bedroom references.
- Keep each sprite to about 16 colours or fewer, drawn from the shared palette where possible.
- **Never rely on colour alone.** Health, shield, poison and energy each have an icon as well as a colour, and every card shows its group and type as text or an icon.
- Group colour goes on card frames. Card **type** (Attack/Skill/Power) is shown with a label and icon, not a second colour system.
- One team colour per side in the duel, used on portrait frames and card backs: player blue (#5A78D2 family), rival warm red (#D64545 family).

## 4. Pixel art and perspective

- **World view: elevated top-down** (since 2026-12-05, after Tom's dark-plank room image, `art/room/target-dark-plank.png`; it was top-down three-quarter). The camera looks almost straight down: the floor is seen from above, only a 32-pixel strip of the back wall shows, and there are no side or front walls, only a thick wooden frame with a doorway. Free-standing furniture shows mostly its top with a thin front edge (about 1/6 of its depth); furniture against the back wall shows its full front face; things on top of furniture and on the wall are drawn upright in front view. Details in `docs/ROOM_ART_PLAN.md` §1.
- **Grid:** 16×16 px tiles, with an 8-pixel placement grid for furniture footprints (for decorating later). Small props may sit off-grid.
- **Characters:** the player will be about 16×24 px in the room, seen from high above (the top of the head and hair most visible, a small face, a short body), replacing the 24×40 placeholder made for the old three-quarter view (`docs/ROOM_ART_PLAN.md` §3). Four facing directions (left can mirror right) and a 3-frame walk cycle.
- **Scale:** the logical screen is 1280×720 (see CLAUDE.md). World art is drawn at **×3** (since 2026-12-05; it was ×4): the bedroom is 16×12 tiles (256×192 px, 768×576 on screen; 18×12 before plan v3), which gives the detail level of the main room references. UI art, portraits and card art stay at **×2** (640×360 base). Each layer uses one scale only. Never rotate or freely scale pixel art, and round sprite positions to whole pixels.
- **Light:** comes from the top left. Use short, soft, low-contrast drop shadows under furniture and characters (the camera is nearly overhead).
- **Outlines:** dark warm outlines on objects and characters. Lighter inner lines are allowed for detail.
- **Dithering:** use it sparingly, for textures and gradients on card art. The Game Boy-style heavy dithering is not our look.
- **Card art:** redraw the mood of the vector card-art references as pixel illustrations at a fixed art-window size. Proposal: 56×40 px at ×2 for cards in hand, with the same art used in the enlarged inspect view.

## 5. Character design

- **Originality:** no character may resemble a Pokémon, Stardew, Slay the Spire, Shovel Knight, Dragon Quest or Mega Man design.
- **Player avatar:** chibi proportions as in §4. A simple, readable silhouette, two or three hair colours and a casual "collector" outfit (hoodie, backpack or card pouch). Must read clearly against both the honey floor and the cream walls.
- **Rivals (Max, Oliver, Luna, Violet):** in the MVP they appear only through the computer, so each needs a **bust portrait**. Proposal: 64×64 px at ×2, in a framed box like the Joustus and PC-chat references, with neutral, confident and defeated expressions for the duel and results screens. Each rival's colours echo their play style:

| Rival | Style (GDD §6) | Suggested colour theme |
| --- | --- | --- |
| Max | Direct aggression | Warm reds and oranges (health/energy family) |
| Oliver | Shields and defensive conversions | Fortress gold, bronze and navy |
| Luna | Energy, draw and combos | Spellcasting cyan and violet |
| Violet | Champion, optimised hybrid | Deep violet with poison-green accents |

- **Card subjects:** figures, objects and effects that express each group (alchemists and brews for Poison, armour and walls for Fortress, sparks and runes for Spellcasting). They are illustrations on cards, not board creatures (no creature boards, GDD §10).

## 6. Interface references

### 6.1 Battle screen (Phase 1 target)

Based on the Slay the Spire layout, with Joustus portrait corners and the cream panels from Pokémon TCG:

```
+--------------------------------------------------------------------------+
| [MAX]  HP [########----] 28/40   SHD 6   PSN 3   powers: [ ][ ]  |  LOG   |
| portrait   hand: 5 face-down    draw 7  discard 3                |  ...   |
|                                                                   |  ...   |
|                     (played card resolves here)                   |  ...   |
|                                                                   |        |
| [YOU]  HP [############] 40/40   SHD 0   PSN 0   powers: [ ]     |        |
|  (3/3)  [draw 10]   [card][card][ CARD ][card][card]   [discard 0] [END TURN] |
|  ---------------------- prompt bar: "YOUR TURN" ------------------------ |
+--------------------------------------------------------------------------+
```

- Energy orb at the bottom left (energy orange), with the hand fanned in the centre. The hovered card rises and enlarges.
- Draw pile at the bottom left, discard at the bottom right, both with counts.
- Portraits in team-coloured frames. Health bars with the number inside, plus shield and poison icons with numbers.
- Combat log on the right, Kingsway-style: names coloured by side, damage numbers highlighted.
- A prompt bar for whose turn it is and for errors ("Not enough energy").
- **Card face:** cost gem at the top left, name banner, art window, type label with icon, effect text, and rarity mark at the bottom. The frame colour is the group colour.

### 6.2 Computer

- Opening the computer shows a monitor bezel framing a retro desktop (pixel-desktop and Kingsway references).
- The MVP has two apps, **Rivals** and **Shop**, opened as single windows with title bars and a close button. Escape closes them (GDD §3).
- Classic Desktop (2026-12-17): a dark strip across the top shows the way back to the room, the day counter, coin balance and unopened boosters; there is no taskbar. The desktop is a static pixel sunset over a lake, with the app shortcuts in a column on the left.

### 6.3 Shop

- A grid of item tiles (cosy-sticker-shop reference) with the booster pack picture, name, coin icon and price (50), plus a large Buy button.
- The coin balance is always visible. After buying, go straight into the pack-opening reveal.

### 6.4 Binder (collection)

- A two-page spread with 3×2 or 3×3 pockets per page (binder reference).
- Quantity badges (×N) on owned cards. Unowned cards appear as greyed silhouettes with their name, and can be hidden with the "Owned only" toggle.
- Page navigation and a "found 9/24" progress counter.

### 6.5 Display cabinet

- The room sprite is a small glass cabinet with an inner glow. Its screen shows lit shelves with the chosen favourite cards on little stands (display-cabinet photo).

### 6.6 Typography

- Use pixel fonts with an open licence (for example SIL OFL). Choose one readable **proportional pixel font with lowercase** for body and effect text, and optionally a chunkier display font for headings and big numbers.
- Render pixel fonts only at whole-number multiples of their design size.
- Test card effect text at its real in-hand size before committing to a font.
- **Chosen (2026-12-04): Pixel Operator** by Jayvee Enaguas (CC0), regular and bold. Pixel Operator at 16 px (capitals 9 px) is the body and card text; Pixel Operator 8 at 8 px is the smallest text and at ×2 and up (16, 24, 32, 40, 48 px) the chunky headings, buttons and big numbers. `addText` snaps every size to one of these (see CLAUDE.md).
- Small text on a busy background (wood, art) sits on a dark plate; an outline is only for the chunky face.
- When the window is smaller than 1280×720 the canvas is smoothed instead of shrunk by nearest neighbour, which would drop one-pixel strokes.

## 7. Do and don't

**Do:** create original designs; keep one consistent pixel scale per layer; use the warm palette with brown outlines; give every status both an icon and a number; keep effect text short; make the room feel personal.

**Don't:** copy reference characters, logos, layouts or names; put reference images in the build or the repository; mix vector, painted or 3D art into the pixel style; add foil or holo variants (out of scope); use pure black or white as base colours.

## 8. Gaps: references still needed

- Booster pack design and the **pack-opening reveal** (the folder was named "Collection and booster packs", but it has no pack image).
- A pixel-art **card frame** at real size.
- The deckbuilder screen (GDD §5: quantities, energy curve).
- Title and menu screens.
- A walking-character sprite sheet to confirm proportions.
