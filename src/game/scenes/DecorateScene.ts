import Phaser from 'phaser';
import { footprintFor, furnitureDef, nextTurn, slotsFor, spriteFor, turnsOf, type FurnitureDef, type FurnitureId, type Turn } from '../../content/furniture';
import { withRoom } from '../../meta';
import {
  CELLS,
  DEFAULT_LAYOUT,
  DOOR_ZONE,
  GRID,
  INTERACTABLE_IDS,
  movePiece,
  placeFromStorage,
  placeOnTopFromStorage,
  putOnTop,
  refusalText,
  resolveLayout,
  ROOM,
  spotFor,
  storePiece,
  type Furniture,
  type PlaceResult,
  type Point,
  type Rect,
  type ResolvedRoom,
  type RoomLayout,
} from '../../world';
import { playSfx } from '../audio/sound';
import { COLORS, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH, ROOM_ORIGIN, ROOM_SCALE } from '../layout';
import { getProfile, setProfile } from '../profileStore';
import { drawRoomFrame } from '../room/roomArt';
import { pieceDepth, RoomView } from '../room/RoomView';
import { Button } from '../ui/Button';
import { addText, setTextSize } from '../ui/text';
import { SCENE_KEYS, TEXTURE_KEYS } from './keys';
import { fadeIn, fadeToScene } from '../ui/transitions';

const PANEL = { left: 16, leftWidth: ROOM_ORIGIN.x - 36, right: ROOM_ORIGIN.x + ROOM.width * ROOM_SCALE + 20, rightWidth: ROOM_ORIGIN.x - 36 } as const;
const OK_COLOR = 0x6fd36f;
const BAD_COLOR = 0xff5c5c;
const PICK_COLOR = 0xf2c14e;

/** A slot on a piece where an `onTop` piece can stand. */
interface Slot {
  uid: number;
  slot: number;
}

/**
 * What the player is carrying: a piece lifted from the room, or one taken out
 * of storage. A piece that stands on others (`onTop`) is carried by its `base`
 * point and goes into a `slot` (null while it is over no free slot); `cell` is
 * unused for it.
 */
type Held =
  | { from: 'room'; uid: number; def: FurnitureDef; home: Point; homeTurn: Turn; homeSlot: Slot | null; grab: Point; cell: Point; turn: Turn; base: Point; slot: Slot | null; result: PlaceResult }
  | { from: 'storage'; def: FurnitureDef; grab: Point; cell: Point; turn: Turn; base: Point; slot: Slot | null; result: PlaceResult };

/** How close (room pixels) a carried piece's base must come to a free slot to go into it. */
const SLOT_REACH = 14;

const NO_SURFACE: PlaceResult = { ok: false, refusal: { reason: 'needs_surface' } };

/**
 * Decorate mode (docs/ROOM_PLACEMENT_PLAN.md §9): R in the room opens it.
 * The room is drawn the same way, with the placement grid over it. Click a
 * piece to pick it up, move it (it snaps to the grid and keeps to its kind:
 * back-wall pieces slide along the wall, corner pieces stay in their corner),
 * and click to put it down where the rules in `src/world` allow; the reason
 * shows when they don't. X puts a piece in storage, and the panel on the
 * right takes stored pieces out. T turns a piece that has turned sprites
 * (the bed). The keyboard does it all too (Tab, Enter, arrows). Changes are a working copy until saved (S), like the deckbuilder.
 */
export class DecorateScene extends Phaser.Scene {
  private working: RoomLayout = DEFAULT_LAYOUT;
  private room!: ResolvedRoom;
  private view!: RoomView;
  private marks!: Phaser.GameObjects.Graphics;
  private ghost: Phaser.GameObjects.Image | null = null;
  private held: Held | null = null;
  private hovered: number | null = null;
  /** The piece chosen with Tab, for the keyboard. */
  private selected: number | null = null;
  private leaving = false;
  private confirmLeave = false;
  private confirmDefault = false;
  private message = '';
  private messageColor: string = COLORS.text;
  private messageTimer: Phaser.Time.TimerEvent | null = null;
  private promptBox!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  private changes!: Phaser.GameObjects.Text;
  private storageButtons: Button[] = [];
  private storageEmpty!: Phaser.GameObjects.Text;
  private defaultButton!: Button;

  constructor() {
    super(SCENE_KEYS.decorate);
  }

  init(): void {
    this.working = getProfile().room;
    this.held = null;
    this.hovered = null;
    this.selected = null;
    this.ghost = null;
    this.leaving = false;
    this.confirmLeave = false;
    this.confirmDefault = false;
    this.message = '';
    this.messageTimer = null;
    this.storageButtons = [];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.background);
    this.input.mouse?.disableContextMenu();
    drawRoomFrame(this, ROOM_ORIGIN, ROOM_SCALE, -3);
    this.view = new RoomView(this, ROOM_ORIGIN, ROOM_SCALE);
    this.drawGrid();
    this.marks = this.add.graphics().setDepth(940);

    addText(this, PANEL.left, 20, 'Decorate', { fontFamily: FONT_FAMILY, fontSize: '30px', color: COLORS.gold, fontStyle: 'bold' });
    this.changes = addText(this, ROOM_ORIGIN.x, 28, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.warning, fontStyle: 'bold' });
    addText(
      this,
      PANEL.left,
      ROOM_ORIGIN.y,
      [
        'Mouse',
        'Click a piece to pick it up.',
        'Click again to put it down.',
        'Right click: put it back.',
        '',
        'Keys',
        'Tab: choose a piece',
        'Enter: pick up / put down',
        'Arrows: move one square',
        'T: turn it',
        'X: put it in storage',
        'Esc: put it back, or leave',
        'S: save the room',
        '',
        'Furniture stands anywhere on',
        'the floor; pictures hang on',
        'the wall. The way from the door',
        'to everything you use must',
        'stay open.',
      ].join('\n'),
      { fontFamily: FONT_FAMILY, fontSize: '13px', color: COLORS.mutedText, lineSpacing: 4, wordWrap: { width: PANEL.leftWidth } },
    );

    addText(this, PANEL.right, ROOM_ORIGIN.y, 'Storage', { fontFamily: FONT_FAMILY, fontSize: '18px', color: COLORS.gold, fontStyle: 'bold' });
    this.storageEmpty = addText(this, PANEL.right, ROOM_ORIGIN.y + 30, 'Empty. Pick up a piece and\npress X to store it.', {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      color: COLORS.mutedText,
      lineSpacing: 4,
    });
    const buttonsY = ROOM_ORIGIN.y + ROOM.height * ROOM_SCALE - 3 * 44;
    new Button(this, { x: PANEL.right, y: buttonsY, width: PANEL.rightWidth, height: 36 }, 'Save room (S)', () => {
      this.save();
    });
    this.defaultButton = new Button(this, { x: PANEL.right, y: buttonsY + 44, width: PANEL.rightWidth, height: 36 }, 'Default room', () => {
      this.resetToDefault();
    });
    new Button(this, { x: PANEL.right, y: buttonsY + 88, width: PANEL.rightWidth, height: 36 }, 'Back to room (Esc)', () => {
      this.escape();
    });

    this.promptBox = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 32, 520, 40, COLORS.panel, 0.95).setStrokeStyle(2, COLORS.activeEdge).setDepth(1000);
    this.promptText = addText(this, GAME_WIDTH / 2, GAME_HEIGHT - 32, '', { fontFamily: FONT_FAMILY, fontSize: '16px', color: COLORS.text, fontStyle: 'bold' })
      .setOrigin(0.5, 0.5)
      .setDepth(1001);

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      this.onPointerMove(pointer);
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.onPointerDown(pointer);
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      this.onKeyDown(event);
    });

    this.redraw();
    fadeIn(this);
    playSfx('open');
    if (import.meta.env.DEV) (window as unknown as { decorate: unknown }).decorate = { scene: this };
  }

  /** The layout being edited; for the dev console and tests. */
  layout(): RoomLayout {
    return this.working;
  }

  // ---- Input ----

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.leaving) return;
    const at = this.toRoom(pointer);
    if (this.held !== null) {
      if (this.held.def.kind === 'onTop') this.moveHeldOnTop(at);
      else this.moveHeld(this.snap(this.held.def, this.held.turn, { x: at.x - this.held.grab.x, y: at.y - this.held.grab.y }));
      return;
    }
    const piece = this.pieceAt(at);
    const uid = piece?.uid ?? null;
    if (uid !== this.hovered) {
      this.hovered = uid;
      this.refreshMarks();
    }
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.leaving) return;
    const at = this.toRoom(pointer);
    const inRoom = at.x >= 0 && at.y >= 0 && at.x < ROOM.width && at.y < ROOM.height;
    if (pointer.rightButtonDown()) {
      if (this.held !== null) this.cancel();
      return;
    }
    if (this.held !== null) {
      if (inRoom) this.putDown();
      return;
    }
    if (!inRoom) return;
    const piece = this.pieceAt(at);
    if (piece !== undefined) this.pickUp(piece, { x: at.x - piece.footprint.x, y: at.y - piece.footprint.y });
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (this.leaving) return;
    const step: Readonly<Record<string, Point>> = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };
    const arrow = step[event.code];
    if (arrow !== undefined) {
      event.preventDefault();
      if (this.held === null) return;
      if (this.held.def.kind === 'onTop') {
        this.stepSlot(arrow.x + arrow.y > 0 ? 1 : -1);
        return;
      }
      const cell = this.clampCell(this.held.def, this.held.turn, { x: this.held.cell.x + arrow.x, y: this.held.cell.y + arrow.y });
      if (cell.x !== this.held.cell.x || cell.y !== this.held.cell.y) playSfx('tick');
      this.moveHeld(cell);
      return;
    }
    switch (event.code) {
      case 'Tab':
        event.preventDefault();
        if (this.held === null) this.cycleSelection(event.shiftKey ? -1 : 1);
        return;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space': {
        event.preventDefault();
        if (event.repeat) return;
        if (this.held !== null) {
          this.putDown();
          return;
        }
        const piece = this.room.pieces.find((p) => p.uid === this.selected);
        if (piece !== undefined) this.pickUp(piece, { x: 0, y: 0 });
        return;
      }
      case 'KeyT':
        this.turnHeld();
        return;
      case 'KeyX':
      case 'Delete':
        this.store();
        return;
      case 'KeyS':
        this.save();
        return;
      case 'Escape':
        this.escape();
        return;
      default:
        return;
    }
  }

  // ---- Carrying pieces ----

  private pickUp(piece: Furniture, grab: Point): void {
    const def = furnitureDef(piece.id);
    if (def.fixed === true) {
      this.say(`The ${def.name.toLowerCase()} stays where it is.`, COLORS.warning);
      playSfx('deny');
      return;
    }
    const home = { x: piece.footprint.x / GRID, y: piece.footprint.y / GRID };
    const base = { x: piece.sprite.x - def.sprite.dx, y: piece.sprite.y - def.sprite.dy };
    this.held = {
      from: 'room',
      uid: piece.uid,
      def,
      home,
      homeTurn: piece.turn,
      homeSlot: piece.on,
      grab,
      cell: home,
      turn: piece.turn,
      base,
      slot: piece.on,
      result: { ok: true, layout: this.working },
    };
    this.selected = piece.uid;
    this.confirmDefault = false;
    playSfx('click');
    this.redraw();
  }

  /** Takes a stored piece out and puts it in hand, in the middle of the floor (or of the wall). */
  private takeFromStorage(id: FurnitureId): void {
    if (this.held !== null) this.cancel();
    const def = furnitureDef(id);
    const grab = { x: (def.footprint.w * GRID) / 2, y: (def.footprint.h * GRID) / 2 };
    const cell = this.snap(def, 'down', { x: ROOM.width / 2 - grab.x, y: (def.kind === 'wallHung' ? 0 : ROOM.floor.y + ROOM.floor.height / 2) - grab.y });
    if (def.kind === 'onTop') {
      // Straight onto the first free slot, if there is one.
      const first = this.freeSlots(null)[0];
      const base = first?.at ?? { x: ROOM.width / 2, y: ROOM.floor.y + ROOM.floor.height / 2 };
      this.held = { from: 'storage', def, grab, cell, turn: 'down', base, slot: null, result: NO_SURFACE };
      this.redraw();
      this.placeHeldOnTop(base, first?.slot ?? null);
      playSfx('click');
      return;
    }
    this.held = { from: 'storage', def, grab, cell, turn: 'down', base: { x: 0, y: 0 }, slot: null, result: placeFromStorage(this.working, id, cell.x, cell.y) };
    playSfx('click');
    this.redraw();
  }

  /** Every slot no other piece stands in, with where it is in the room (the carried piece's own slot counts as free). */
  private freeSlots(carried: number | null): { slot: Slot; at: Point }[] {
    const hidden = this.hiddenUids();
    const found: { slot: Slot; at: Point }[] = [];
    for (const host of this.room.pieces) {
      if (host.on !== null || hidden.includes(host.uid)) continue;
      slotsFor(furnitureDef(host.id), host.turn).forEach((point, slot) => {
        const taken = this.room.pieces.some((p) => p.uid !== carried && p.on?.uid === host.uid && p.on.slot === slot);
        if (!taken) found.push({ slot: { uid: host.uid, slot }, at: { x: host.sprite.x + point.x, y: host.sprite.y + point.y } });
      });
    }
    return found;
  }

  /** Moves a carried `onTop` piece with the pointer: into the nearest free slot within reach, otherwise loose (and refused). */
  private moveHeldOnTop(at: Point): void {
    const held = this.held;
    if (held === null) return;
    const base = { x: at.x - held.grab.x + held.def.sprite.width / 2, y: at.y - held.grab.y + held.def.sprite.height };
    let best: { slot: Slot; at: Point } | null = null;
    let bestDistance = SLOT_REACH;
    for (const candidate of this.freeSlots(held.from === 'room' ? held.uid : null)) {
      const distance = Math.hypot(candidate.at.x - base.x, candidate.at.y - base.y);
      if (distance <= bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    this.placeHeldOnTop(best?.at ?? { x: Math.round(base.x), y: Math.round(base.y) }, best?.slot ?? null);
  }

  /** Keyboard: moves a carried `onTop` piece to the next or previous free slot. */
  private stepSlot(direction: 1 | -1): void {
    const held = this.held;
    if (held === null) return;
    const slots = this.freeSlots(held.from === 'room' ? held.uid : null);
    if (slots.length === 0) return;
    const index = slots.findIndex((s) => s.slot.uid === held.slot?.uid && s.slot.slot === held.slot.slot);
    const next = slots[index < 0 ? 0 : (index + direction + slots.length) % slots.length];
    if (next === undefined) return;
    playSfx('tick');
    this.placeHeldOnTop(next.at, next.slot);
  }

  private placeHeldOnTop(base: Point, slot: Slot | null): void {
    const held = this.held;
    if (held === null) return;
    held.base = base;
    held.slot = slot;
    if (slot === null) held.result = NO_SURFACE;
    else held.result = held.from === 'room' ? putOnTop(this.working, held.uid, slot.uid, slot.slot) : placeOnTopFromStorage(this.working, held.def.id, slot.uid, slot.slot);
    this.refreshMarks();
  }

  private moveHeld(cell: Point, force = false): void {
    const held = this.held;
    if (held === null || (!force && cell.x === held.cell.x && cell.y === held.cell.y)) return;
    held.cell = cell;
    held.result =
      held.from === 'room' ? movePiece(this.working, held.uid, cell.x, cell.y, held.turn) : placeFromStorage(this.working, held.def.id, cell.x, cell.y, held.turn);
    this.refreshMarks();
  }

  /** Turns the carried piece 90° clockwise about its middle, if it has sprites for the other ways (the bed). */
  private turnHeld(): void {
    const held = this.held;
    if (held === null) {
      this.say('Pick up a piece first, then press T to turn it.', COLORS.mutedText);
      return;
    }
    if (turnsOf(held.def).length < 2) {
      this.say(`The ${held.def.name.toLowerCase()} can't turn yet: its other views aren't drawn.`, COLORS.mutedText);
      playSfx('deny');
      return;
    }
    const before = footprintFor(held.def, held.turn);
    held.turn = nextTurn(held.def, held.turn);
    const after = footprintFor(held.def, held.turn);
    const middle = { x: (held.cell.x + before.w / 2) * GRID, y: (held.cell.y + before.h / 2) * GRID };
    held.grab = { x: (after.w * GRID) / 2, y: (after.h * GRID) / 2 };
    playSfx('tick');
    this.ghost?.setTexture(TEXTURE_KEYS.furniture(held.def.id, held.turn));
    this.moveHeld(this.snap(held.def, held.turn, { x: middle.x - held.grab.x, y: middle.y - held.grab.y }), true);
  }

  private putDown(): void {
    const held = this.held;
    if (held === null) return;
    if (!held.result.ok) {
      this.say(refusalText(held.result.refusal), COLORS.damage);
      playSfx('deny');
      return;
    }
    const moved =
      held.from === 'storage' ||
      held.cell.x !== held.home.x ||
      held.cell.y !== held.home.y ||
      held.turn !== held.homeTurn ||
      held.slot?.uid !== held.homeSlot?.uid ||
      held.slot?.slot !== held.homeSlot?.slot;
    this.working = held.result.layout;
    this.held = null;
    if (held.from === 'storage') this.selected = this.working.placed.at(-1)?.uid ?? null;
    playSfx(moved ? 'confirm' : 'close');
    this.redraw();
  }

  /** Puts the carried piece back where it was (or back in storage). */
  private cancel(): void {
    if (this.held === null) return;
    this.held = null;
    playSfx('close');
    this.redraw();
  }

  private store(): void {
    const held = this.held;
    if (held === null) {
      this.say('Pick up a piece first, then press X to store it.', COLORS.mutedText);
      return;
    }
    if (held.from === 'storage') {
      this.cancel();
      return;
    }
    const result = storePiece(this.working, held.uid);
    if (!result.ok) {
      this.say(`The ${held.def.name.toLowerCase()} always stays in the room.`, COLORS.warning);
      playSfx('deny');
      return;
    }
    const along = this.working.placed.filter((p) => p.on?.uid === held.uid).map((p) => furnitureDef(p.def).name.toLowerCase());
    if (along.length > 0) this.say(`The ${along.join(' and the ')} went into storage with it.`, COLORS.mutedText);
    this.working = result.layout;
    this.held = null;
    this.selected = null;
    playSfx('confirm');
    this.redraw();
  }

  // ---- Saving and leaving ----

  private dirty(): boolean {
    return JSON.stringify(this.working) !== JSON.stringify(getProfile().room);
  }

  private save(): void {
    if (this.held !== null) this.cancel();
    if (!this.dirty()) {
      this.say('Nothing to save: the room is as it was.', COLORS.mutedText);
      return;
    }
    setProfile(withRoom(getProfile(), this.working));
    this.working = getProfile().room;
    this.confirmLeave = false;
    playSfx('purchase');
    this.say('Room saved.', COLORS.heal);
    this.redraw();
  }

  private resetToDefault(): void {
    if (this.held !== null) this.cancel();
    if (!this.confirmDefault) {
      this.confirmDefault = true;
      this.defaultButton.setText('Click again to confirm');
      this.say('Put every piece back where it started? Click "Default room" again.', COLORS.warning, 5000);
      return;
    }
    this.confirmDefault = false;
    this.working = DEFAULT_LAYOUT;
    this.selected = null;
    playSfx('confirm');
    this.say('Every piece is back where it started. Save to keep it.', COLORS.gold);
    this.redraw();
  }

  private escape(): void {
    if (this.held !== null) {
      this.cancel();
      return;
    }
    if (this.dirty() && !this.confirmLeave) {
      this.confirmLeave = true;
      this.say('Unsaved changes: S saves them, Esc again leaves without saving.', COLORS.warning, 6000);
      playSfx('deny');
      return;
    }
    this.leaving = true;
    fadeToScene(this, SCENE_KEYS.room, {});
  }

  // ---- Drawing ----

  /** Draws the room as it is now, without the carried piece, plus the storage list and the marks. */
  private redraw(): void {
    this.room = resolveLayout(this.working);
    this.view.draw(this.room, getProfile().favorites, this.hiddenUids());
    this.ghost?.destroy();
    this.ghost = null;
    if (this.held !== null) this.ghost = this.add.image(0, 0, TEXTURE_KEYS.furniture(this.held.def.id, this.held.turn)).setOrigin(0, 0).setScale(ROOM_SCALE).setAlpha(0.8).setDepth(950);
    if (!this.confirmDefault) this.defaultButton.setText('Default room');
    this.drawStorage();
    this.refreshMarks();
  }

  /** The carried piece and anything standing on it: left out of the room while it is carried. */
  private hiddenUids(): number[] {
    const held = this.held;
    if (held === null || held.from !== 'room') return [];
    return [held.uid, ...this.working.placed.filter((p) => p.on?.uid === held.uid).map((p) => p.uid)];
  }

  private drawStorage(): void {
    for (const button of this.storageButtons) button.destroy();
    this.storageButtons = [];
    const stored = this.working.stored;
    this.storageEmpty.setVisible(stored.length === 0);
    stored.forEach((id, i) => {
      const def = furnitureDef(id);
      this.storageButtons.push(
        new Button(this, { x: PANEL.right, y: ROOM_ORIGIN.y + 32 + i * 40, width: PANEL.rightWidth, height: 34 }, def.name, () => {
          this.takeFromStorage(id);
        }, 15),
      );
    });
  }

  /** The faint placement grid, the wall line and the doorway, under everything that moves. */
  private drawGrid(): void {
    const g = this.add.graphics().setDepth(930);
    const px = (x: number): number => ROOM_ORIGIN.x + x * ROOM_SCALE;
    const py = (y: number): number => ROOM_ORIGIN.y + y * ROOM_SCALE;
    g.lineStyle(1, 0xffffff, 0.1);
    for (let c = 0; c <= CELLS.columns; c++) g.lineBetween(px(c * GRID), py(0), px(c * GRID), py(ROOM.height));
    for (let r = 0; r <= CELLS.wallRows + CELLS.floorRows; r++) g.lineBetween(px(0), py(r * GRID), px(ROOM.width), py(r * GRID));
    g.lineStyle(2, 0xffffff, 0.35).lineBetween(px(0), py(ROOM.floor.y), px(ROOM.width), py(ROOM.floor.y));
    g.fillStyle(BAD_COLOR, 0.15).fillRect(px(DOOR_ZONE.x), py(DOOR_ZONE.y), DOOR_ZONE.width * ROOM_SCALE, DOOR_ZONE.height * ROOM_SCALE);
  }

  /** The outline of the hovered or chosen piece, or the carried piece where it would go, green or red, with the use spots. */
  private refreshMarks(): void {
    const g = this.marks.clear();
    const outline = (r: Rect, color: number, fill: number): void => {
      g.fillStyle(color, fill).fillRect(this.sx(r.x), this.sy(r.y), r.width * ROOM_SCALE, r.height * ROOM_SCALE);
      g.lineStyle(3, color, 1).strokeRect(this.sx(r.x) + 1, this.sy(r.y) + 1, r.width * ROOM_SCALE - 2, r.height * ROOM_SCALE - 2);
    };
    const held = this.held;
    let prompt: string;
    let color: string = COLORS.text;
    if (held !== null) {
      const ok = held.result.ok;
      if (held.def.kind === 'onTop') {
        // The free slots to aim for, then the piece itself.
        g.fillStyle(PICK_COLOR, 0.9);
        for (const free of this.freeSlots(held.from === 'room' ? held.uid : null)) g.fillRect(this.sx(free.at.x) - 3, this.sy(free.at.y) - 3, 6, 6);
        const sprite = { x: held.base.x + held.def.sprite.dx, y: held.base.y + held.def.sprite.dy, width: held.def.sprite.width, height: held.def.sprite.height };
        outline(sprite, ok ? OK_COLOR : BAD_COLOR, ok ? 0.18 : 0.28);
        this.ghost?.setPosition(this.sx(sprite.x), this.sy(sprite.y)).setTint(ok ? 0xffffff : 0xffb0b0);
      } else {
        const size = footprintFor(held.def, held.turn);
        const sprite = spriteFor(held.def, held.turn);
        const foot = { x: held.cell.x * GRID, y: held.cell.y * GRID, width: size.w * GRID, height: size.h * GRID };
        outline(foot, ok ? OK_COLOR : BAD_COLOR, ok ? 0.18 : 0.28);
        this.ghost?.setPosition(this.sx(foot.x + sprite.dx), this.sy(foot.y + sprite.dy)).setTint(ok ? 0xffffff : 0xffb0b0);
      }
      if (held.result.ok) {
        // Where the player would stand to use each piece with a job.
        const next = resolveLayout(held.result.layout);
        g.fillStyle(0xffffff, 0.95);
        for (const id of INTERACTABLE_IDS) {
          const spot = spotFor(id, next);
          g.fillRect(this.sx(spot.x) - 4, this.sy(spot.y) - 4, 8, 8);
        }
        prompt = `${held.def.name}: click or Enter to put it down${turnsOf(held.def).length > 1 ? ', T to turn it' : ''}${held.def.storable ? ', X to store it' : ''}, Esc to put it back`;
      } else {
        prompt = refusalText(held.result.refusal);
        color = COLORS.damage;
      }
    } else {
      const uid = this.hovered ?? this.selected;
      const piece = this.room.pieces.find((p) => p.uid === uid);
      if (piece !== undefined) {
        const def = furnitureDef(piece.id);
        outline(piece.footprint, PICK_COLOR, 0.12);
        prompt = def.fixed === true ? `The ${def.name.toLowerCase()} stays by the door.` : `${def.name}: click or Enter to pick it up`;
      } else {
        prompt = 'Click a piece of furniture to move it.';
        color = COLORS.mutedText;
      }
    }
    if (this.message !== '') {
      prompt = this.message;
      color = this.messageColor;
    }
    this.promptText.setText(prompt).setColor(color);
    setTextSize(this.promptText, 16);
    this.promptBox.setSize(Math.max(520, this.promptText.width + 48), 40);
    this.changes.setText(this.dirty() ? 'Unsaved changes' : '');
  }

  private say(text: string, color: string, ms = 3200): void {
    this.message = text;
    this.messageColor = color;
    this.messageTimer?.remove();
    this.messageTimer = this.time.delayedCall(ms, () => {
      this.message = '';
      this.confirmLeave = false;
      if (this.confirmDefault) {
        this.confirmDefault = false;
        this.defaultButton.setText('Default room');
      }
      this.refreshMarks();
    });
    this.refreshMarks();
  }

  // ---- Geometry ----

  /** The topmost piece whose sprite is under a point (standing pieces over flat ones over wall ones). */
  private pieceAt(at: Point): Furniture | undefined {
    const inside = (r: Rect): boolean => at.x >= r.x && at.y >= r.y && at.x < r.x + r.width && at.y < r.y + r.height;
    return [...this.room.pieces].sort((a, b) => pieceDepth(b) - pieceDepth(a)).find((p) => inside(p.footprint) || (p.placement !== 'flat' && inside(p.sprite)));
  }

  private cycleSelection(direction: 1 | -1): void {
    const order = this.room.pieces
      .filter((p) => furnitureDef(p.id).fixed !== true)
      .sort((a, b) => a.footprint.y - b.footprint.y || a.footprint.x - b.footprint.x);
    if (order.length === 0) return;
    const index = order.findIndex((p) => p.uid === this.selected);
    const next = order[(index + direction + order.length) % order.length];
    this.selected = next?.uid ?? null;
    this.hovered = null;
    playSfx('tick');
    this.refreshMarks();
  }

  /** The cell for a footprint whose top-left is near `topLeft` (room pixels), kept to its kind. */
  private snap(def: FurnitureDef, turn: Turn, topLeft: Point): Point {
    return this.clampCell(def, turn, { x: Math.round(topLeft.x / GRID), y: Math.round(topLeft.y / GRID) });
  }

  /** Wall pieces stay on the wall, back-wall pieces on the wall line, corner pieces in their corner, everything inside the room. */
  private clampCell(def: FurnitureDef, turn: Turn, cell: Point): Point {
    const size = footprintFor(def, turn);
    const maxX = CELLS.columns - size.w;
    const x = Phaser.Math.Clamp(cell.x, 0, maxX);
    switch (def.kind) {
      case 'wallHung':
        return { x, y: 0 };
      case 'backWall':
        return { x, y: CELLS.wallRows };
      case 'corner':
        return { x: def.side === 'right' ? maxX : 0, y: CELLS.wallRows };
      case 'onTop':
        return cell;
      case 'free':
      case 'flat':
        return { x, y: Phaser.Math.Clamp(cell.y, CELLS.wallRows, CELLS.wallRows + CELLS.floorRows - size.h) };
      default: {
        const unknown: never = def.kind;
        throw new Error(`Unknown kind ${String(unknown)}`);
      }
    }
  }

  private toRoom(pointer: Phaser.Input.Pointer): Point {
    return { x: (pointer.x - ROOM_ORIGIN.x) / ROOM_SCALE, y: (pointer.y - ROOM_ORIGIN.y) / ROOM_SCALE };
  }

  private sx(x: number): number {
    return ROOM_ORIGIN.x + x * ROOM_SCALE;
  }

  private sy(y: number): number {
    return ROOM_ORIGIN.y + y * ROOM_SCALE;
  }
}
