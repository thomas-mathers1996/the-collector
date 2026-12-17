import { CARD_ICONS } from '../ui/cardArt';
import './duel.css';
import { getCard } from '../../content/cards';
import {
  budget,
  drawCount,
  legal,
  remaining,
  reveal,
  standard,
  type Board,
  type Frame,
  type Lock,
  type Options,
} from './simultaneous';
import { scenario, scenarios, styles, type Style } from './planner';
import { Table } from './table';

function tag<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, k: K, text = '', cls = '') {
  const n = document.createElement(k);
  n.className = cls;
  n.textContent = text;
  parent.append(n);
  return n;
}
function action(parent: HTMLElement, text: string, click: () => void, cls = '') {
  const b = tag(parent, 'button', text, cls);
  b.onclick = click;
  return b;
}
function pick(
  parent: HTMLElement,
  label: string,
  values: readonly string[],
  value: string,
  change: (value: string) => void,
) {
  const select = tag(tag(parent, 'label', label), 'select');
  for (const v of values) tag(select, 'option', v);
  select.value = value;
  select.onchange = () => {
    change(select.value);
  };
}
const names = Object.keys(scenarios);
let mine = 'Balanced',
  enemy = 'Burst',
  seed = 8,
  bot: Style = 'Adaptive';
const options = { ...standard };
const variants = { fixed: 'Locked positions', move: 'Movable reveals', off: 'No reactions' };
export function menu(
  main: HTMLElement,
  back: () => void,
  original: (a: string[], b: string[], seed: number) => void,
) {
  const box = tag(main, 'section', '', 'intro paired');
  tag(box, 'small', 'EXPERIMENT 02    /    SIMULTANEOUS COMBAT');
  tag(box, 'h2', 'Plan together. Read the reveal.');
  tag(
    box,
    'p',
    'Queue cards in order. The highest cost shows first. Read your rival’s move, revise your hidden cards and watch each pair play out.',
  );
  action(
    box,
    'Play guided round',
    () => {
      mine = 'Balanced';
      enemy = 'Burst';
      seed = 8;
      bot = 'Adaptive';
      run(main, back, standard, true);
    },
    'primary',
  );
  tag(box, 'small', 'Learn one turn at your own pace, then finish the duel on your own.');
  tag(box, 'h2', 'Free play');
  const bar = tag(box, 'div', '', 'row');
  pick(bar, 'Your deck', names, mine, (v) => {
    mine = v;
  });
  pick(bar, 'Rival deck', names, enemy, (v) => {
    enemy = v;
  });
  pick(bar, 'Rival style', styles, bot, (v) => {
    bot = v as Style;
  });
  const input = tag(tag(bar, 'label', 'Seed'), 'input');
  input.type = 'number';
  input.min = '0';
  input.max = '4294967295';
  input.value = String(seed);
  input.onchange = () => {
    seed = input.valueAsNumber >>> 0;
    input.value = String(seed);
  };
  const launch = tag(box, 'div', '', 'row');
  for (const reaction of ['fixed', 'move', 'off'] as const)
    action(
      launch,
      variants[reaction],
      () => {
        run(main, back, { ...options, reaction });
      },
      reaction === 'fixed' ? 'secondary' : '',
    );
  action(launch, 'Original combat', () => {
    original(scenario(mine), scenario(enemy), seed);
  });
  tag(
    box,
    'small',
    'Locked cards stay in place. Movable reveals must still be played. Original combat uses the old rules and AI.',
  );
  const tune = tag(box, 'details');
  tag(tune, 'summary', 'Draw exposure & energy ramp');
  const settings = tag(tune, 'div', '', 'row');
  pick(settings, 'Exposure', ['none', 'light', 'moderate', 'heavy'], options.exposure, (v) => {
    options.exposure = v as Options['exposure'];
  });
  pick(settings, 'Ramp', ['slow', 'normal', 'fast'], options.ramp, (v) => {
    options.ramp = v as Options['ramp'];
  });
  tag(
    tune,
    'small',
    'Extra locks for bonus draws — none, half rounded down, half rounded up or every card. Ramp adds 1 every two rounds, 1 each round or 2 each round. Maximum 8.',
  );
}

function rules(id: string) {
  return id === 'grow' ? 'Gain 1 extra energy each round from next round, up to 8.' : getCard(id).text;
}
// Match the game's icon colours without loading Phaser or creating textures.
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
function face(node: HTMLElement, id: string, compact = false) {
  const c = getCard(id);
  node.classList.add('face', c.group);
  if (compact) node.classList.add('mini');
  node.title = c.name + ' · ' + rules(id);
  node.setAttribute('aria-label', c.name + ' · ' + String(c.cost) + ' energy. ' + rules(id));
  tag(node, 'b', String(c.cost), 'gem');
  tag(node, 'strong', c.name);
  const art = tag(node, 'span', '', 'picture');
  const canvas = tag(art, 'canvas');
  canvas.width = canvas.height = 12;
  const ctx = canvas.getContext('2d');
  if (ctx)
    CARD_ICONS[c.artKey]?.forEach((row, y) => {
      Array.from(row).forEach((ch, x) => {
        const color = PALETTE[ch];
        if (color === undefined) return;
        ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
        ctx.fillRect(x, y, 1, 1);
      });
    });
  if (compact) {
    const effects: Record<string, string> = {
      quick_jab: '4 damage',
      heavy_swing: '8 damage',
      guard_up: '4 shield',
      deep_breath: 'Draw 2',
      counterpoint: '2 hit, 2 guard',
      antidote: 'Cleanse 3, heal 2',
      grow: '+1 max energy',
      haymaker: '18 damage',
      shatter: 'Break, hit 2',
      venom_needle: '1 hit, 2 poison',
      bitter_brew: '3 poison',
      noxious_guard: '3 guard, 1 poison',
      cultivate: '+50% poison',
      catalytic_burst: 'Hit for poison',
      spore_engine: 'Attacks poison',
      stonewall: '5 shield',
      shield_tap: '3 hit, 1 guard',
      ramplate: 'Hit for shield',
      iron_memory: 'Keep ½ shield',
      spark: '1 damage',
      arcane_note: 'Draw 1, hit 1',
      flicker: '3 hit, refund 3rd+',
      echo_pulse: '2 per prior card',
      resonance: 'Hit 2 every 3rd',
    };
    tag(art, 'span', effects[id] ?? c.type);
  }
  if (!compact) {
    tag(node, 'span', drawCount(id) ? 'Draw now · locked' : c.type, 'ribbon');
    tag(node, 'span', rules(id), 'rule');
  }
}
function stats(parent: HTMLElement, label: string, s: Board, enemy: boolean, before?: Board) {
  const box = tag(parent, 'div', '', enemy ? 'stats rival' : 'stats');
  tag(box, 'strong', label);
  tag(box, 'div', String(s.hp) + ' / 40 HP');
  const bar = tag(box, 'progress');
  bar.max = 40;
  bar.value = s.hp;
  tag(box, 'span', 'Shield ' + String(s.shield), 'shield');
  tag(box, 'span', 'Poison ' + String(s.poison), 'toxin');
  for (const id of s.powers) tag(box, 'small', getCard(id).name).title = rules(id);
  if (before)
    for (const [key, title] of [
      ['hp', 'HP'],
      ['shield', 'shield'],
      ['poison', 'poison'],
    ] as const) {
      const n = s[key] - before[key];
      if (n) tag(box, 'b', (n > 0 ? '+' : '') + String(n) + ' ' + title, 'change');
    }
}
function run(main: HTMLElement, back: () => void, o: Options, guide = false) {
  const game = new Table([scenario(mine), scenario(enemy)], seed, o, bot);
  let plan: string[] = [],
    priority: number[] = [],
    selected = -1,
    lock: Lock | undefined;
  let timer: number | undefined,
    auto = !guide;
  const log: string[] = [];
  function top(phase: string) {
    clearTimeout(timer);
    main.replaceChildren();
    const root = tag(main, 'div', '', 'duel ' + phase);
    const tools = tag(root, 'div', '', 'tools');
    action(tools, 'Back to lab', () => {
      clearTimeout(timer);
      back();
    });
    tag(tools, 'h2', 'Round ' + String(game.round));
    tag(tools, 'small', variants[o.reaction] + ' · ' + bot + ' · Seed ' + String(seed));
    action(tools, 'Restart', () => {
      clearTimeout(timer);
      run(main, back, o, guide);
    });
    action(tools, 'New deal', () => {
      clearTimeout(timer);
      seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
      run(main, back, o);
    });
    const steps = tag(root, 'div', '', 'phases');
    for (const [k, label] of [
      ['plan', '1  Plan'],
      ['react', '2  Reveal & react'],
      ['resolve', o.reaction === 'off' ? '2  Resolve' : '3  Resolve'],
    ] as const) {
      if (k === 'react' && o.reaction === 'off') continue;
      tag(steps, 'span', label, phase === k ? 'active' : '');
    }
    return root;
  }
  function history(root: HTMLElement) {
    if (!log.length) return;
    const d = tag(root, 'details');
    tag(d, 'summary', 'Round history');
    for (const entry of log.slice().reverse()) tag(d, 'small', entry);
  }
  function play() {
    const initial = game.state;
    const frames = game.play(plan);
    const name = (id: string) => (id ? getCard(id).name : 'Pass');
    let index = 0;
    function step() {
      const root = top('resolve');
      const frame: Frame | undefined = frames[index];
      if (!frame) {
        if (game.done) {
          const v = game.state;
          tag(
            root,
            'h1',
            v.self.hp === 0 && v.foe.hp === 0
              ? 'Mutual knockout'
              : !v.self.hp
                ? 'Rival wins'
                : !v.foe.hp
                  ? 'You win'
                  : 'Round limit · draw',
          );
          tag(root, 'p', 'You ' + String(v.self.hp) + ' HP · Rival ' + String(v.foe.hp) + ' HP');
          history(root);
          return;
        }
        game.next();
        lock = undefined;
        plan = [];
        priority = [];
        selected = -1;
        guide = false;
        render();
        return;
      }
      const previous = frames[index - 1]?.sides ?? [initial.self, initial.foe];
      const [me, foe] = frame.sides;
      const label = frame.tick ? 'Poison tick' : 'Pair ' + String(index + 1) + ' of ' + String(frames.length);
      const stage = tag(root, 'div', '', 'playback');
      stats(stage, 'You', me, false, previous[0]);
      const centre = tag(stage, 'div', '', 'clash');
      tag(centre, 'h2', label);
      const cards = tag(centre, 'div', '', 'showdown');
      for (const id of frame.cards) {
        if (id) face(tag(cards, 'div'), id);
        else tag(cards, 'div', frame.tick ? 'Poison' : 'Pass', 'blank');
      }
      stats(stage, enemy, foe, true, previous[1]);
      const line = tag(root, 'section', '', 'report');
      line.setAttribute('aria-live', 'polite');
      const changes = (who: string, s: Board, p: Board) => {
        const values: string[] = [];
        if (s.hp !== p.hp)
          values.push(String(Math.abs(s.hp - p.hp)) + (s.hp < p.hp ? ' HP lost' : ' HP healed'));
        if (s.shield !== p.shield) values.push('shield ' + String(p.shield) + ' → ' + String(s.shield));
        if (s.poison !== p.poison) values.push('poison ' + String(p.poison) + ' → ' + String(s.poison));
        for (const id of s.powers.slice(p.powers.length)) values.push(getCard(id).name + ' active');
        return who + ' · ' + (values.join(', ') || 'No change');
      };
      const summary = changes('You', me, previous[0]) + '   /   ' + changes(enemy, foe, previous[1]);
      tag(line, 'strong', summary);
      for (const note of frame.notes) tag(line, 'div', note);
      if (guide)
        tag(
          line,
          'p',
          index === 0
            ? 'Both cards resolve together. Any shield left carries into the next pair.'
            : 'You can now plan the next round yourself.',
        );
      log.push(
        'R' +
          String(game.round) +
          ' · ' +
          label +
          ' · ' +
          frame.cards.map(name).join(' vs ') +
          ' · ' +
          summary +
          ' ' +
          frame.notes.join(' '),
      );
      index++;
      const controls = tag(root, 'div', '', 'row');
      const next = action(
        controls,
        index < frames.length ? 'Next pair' : game.done ? 'See result' : 'Next round',
        step,
        'primary',
      );
      next.focus({ preventScroll: true });
      const toggle = action(controls, auto ? 'Pause' : 'Auto play', () => {
        auto = !auto;
        toggle.textContent = auto ? 'Pause' : 'Auto play';
        schedule();
      });
      function schedule() {
        clearTimeout(timer);
        if (auto) timer = window.setTimeout(step, 2300);
      }
      schedule();
      history(root);
    }
    step();
  }

  function render(flip = false) {
    const root = top(lock ? 'react' : 'plan'),
      v = game.state;
    const preview = lock ?? reveal(v, plan, o, priority);
    const limit = lock ? lock.limit : v.energy;
    const left = limit - budget(plan, v.draws.length);
    const fixed = lock?.mode === 'fixed';
    const own = [...v.draws, ...plan],
      shown = game.shown;
    const board = tag(root, 'div', '', 'battlefield');
    const sides = tag(board, 'div', '', 'sides');
    stats(sides, enemy, v.foe, true);
    stats(sides, 'You', v.self, false);
    const track = tag(board, 'div', '', 'track');
    const help = tag(board, 'section', '', 'coach');
    const message = tag(help, 'div', '', 'message');
    message.setAttribute('aria-live', 'polite');
    function tell(text: string) {
      message.textContent = text;
    }
    const expected = guide
      ? lock
        ? 'stonewall'
        : plan.length === 0
          ? 'heavy_swing'
          : plan.length === 1
            ? 'quick_jab'
            : ''
      : '';
    const lesson =
      guide &&
      (!lock || lock.indices.includes(0)) &&
      plan[0] === 'heavy_swing' &&
      plan[1] === 'quick_jab' &&
      plan.length === 2;
    tag(help, 'strong', guide ? 'Guided round' : lock ? 'Read the reveal' : 'Build your turn', 'headline');
    if (guide) {
      if (!lock)
        tell(
          !plan.length
            ? 'Get Burst to 0 HP. Pick Heavy Swing below to deal 8 damage.'
            : plan.length === 1 && plan[0] === 'heavy_swing'
              ? 'Now add Quick Jab. Cards play left to right, one pair at a time.'
              : lesson
                ? 'Your most expensive card will lock. Reveal to see what Burst has planned.'
                : 'Try your own plan, or clear it to follow the guide.',
        );
      else
        tell(
          lesson
            ? selected === 1
              ? 'Choose Stonewall below. It will block 5 damage in pair 2.'
              : 'Burst will hit for 8 in pair 2. Select Quick Jab to change your response.'
            : plan[1] === 'stonewall'
              ? 'Stonewall will block up to 5. Resolve to see both pairs.'
              : 'Resolve to see what happens. Your locked card stays put.',
        );
    } else
      tell(
        selected >= 0
          ? 'Choose a replacement below or select a second slot to swap.'
          : lock
            ? lock.full && fixed
              ? 'All your cards are locked. Resolve to see the result.'
              : 'Swap or replace unlocked cards. New cards cost up to ' + String(lock.cap) + '.'
            : 'Choose cards below. Select or drag a queued card to change the order.',
      );
    function update(next: string[]) {
      if (!legal(v, next, lock)) {
        tell('That move changes a lock or exceeds your energy. Try a different card.');
        return;
      }
      plan = next;
      priority = [];
      selected = -1;
      render();
    }
    function swap(a: number, b: number) {
      const first = plan[a],
        second = plan[b];
      if (!first || !second) return;
      const next = [...plan];
      next[a] = second;
      next[b] = first;
      update(next);
    }
    function add(id: string, i: number) {
      if (drawCount(id)) {
        if (lock || i >= 0 || !game.draw(id, plan)) {
          tell('Draws need free energy and can only be added during planning.');
          return;
        }
        selected = -1;
        render();
        return;
      }
      const next = [...plan];
      if (i < 0) next.push(id);
      else next[i] = id;
      update(next);
    }
    let drag: { from: number; id: string } | undefined;
    function draggable(node: HTMLElement, id: string, from: number) {
      node.draggable = true;
      node.ondragstart = (e) => {
        drag = { from, id };
        e.dataTransfer?.setData('text/plain', id);
      };
      node.ondragend = () => {
        drag = undefined;
      };
    }
    function target(node: HTMLElement, to: number) {
      node.ondragover = (e) => {
        if (drag) {
          e.preventDefault();
          node.classList.add('over');
        }
      };
      node.ondragleave = () => {
        node.classList.remove('over');
      };
      node.ondrop = (e) => {
        e.preventDefault();
        node.classList.remove('over');
        if (!drag) return;
        const { from, id } = drag;
        drag = undefined;
        if (from < 0) add(id, to);
        else if (to >= 0) swap(from, to);
        else update([...plan.filter((_, j) => j !== from), id]);
      };
    }
    const required = preview.indices.map((i) => preview.original[i]);
    const width = Math.max(3, own.length + (left > 0 ? 1 : 0), shown.length);
    for (let j = 0; j < width; j++) {
      const col = tag(track, 'div', '', 'pair');
      const other = shown[j],
        id = own[j],
        i = j - v.draws.length;
      if (other) {
        const card = tag(col, 'div', '', flip ? 'flip' : '');
        face(card, other, true);
        tag(card, 'em', fixed || drawCount(other) ? 'Locked' : 'Must play');
      } else if (lock && other === undefined) tag(col, 'div', 'Pass', 'blank');
      else tag(col, 'div', lock ? 'Hidden' : '?', 'back');
      tag(col, 'span', 'Pair ' + String(j + 1), 'pairNumber');
      if (!id) {
        const empty = tag(col, 'div', j === own.length && left > 0 ? 'Drop here' : '—', 'blank');
        target(empty, -1);
        continue;
      }
      const index = required.indexOf(id);
      const exposed = i < 0 || (lock?.mode === 'move' ? index >= 0 : preview.indices.includes(i));
      if (i >= 0 && index >= 0) required.splice(index, 1);
      const immovable = i < 0 || (fixed && exposed);
      const slot = action(
        col,
        '',
        () => {
          if (selected < 0 || selected === i) {
            selected = selected === i ? -1 : i;
            render();
          } else swap(selected, i);
        },
        selected === i ? 'chosen' : guide && lock && lesson && i === 1 ? 'hint' : '',
      );
      face(slot, id, true);
      slot.disabled = immovable;
      if (!immovable) {
        draggable(slot, id, i);
        target(slot, i);
      }
      tag(
        slot,
        'em',
        i < 0
          ? 'Draw locked'
          : exposed
            ? lock
              ? fixed
                ? 'Locked'
                : 'Must play'
              : o.reaction === 'off'
                ? 'Queued'
                : 'Will lock'
            : lock
              ? 'Can change'
              : 'Queued',
      );
      if (immovable) slot.classList.add('locked');
      if ((selected >= 0 && selected === i) || (flip && other))
        col.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    const confirm = action(
      help,
      lock ? 'Resolve pairs' : o.reaction === 'off' ? 'Commit & resolve' : 'Reveal plans',
      () => {
        if (lock) {
          play();
          return;
        }
        lock = game.commit(plan, priority);
        selected = -1;
        if (o.reaction === 'off') play();
        else render(true);
      },
      'primary',
    );
    if (guide && lesson && !lock) confirm.classList.add('hint');
    const edit = tag(help, 'div', '', 'edits');
    if (selected >= 0) {
      const shorter = plan.filter((_, j) => j !== selected);
      action(edit, 'Remove', () => {
        update(shorter);
      }).disabled = !legal(v, shorter, lock);
      if (!lock)
        action(edit, 'Reveal first on ties', () => {
          priority = [selected, ...priority.filter((i) => i !== selected)];
          selected = -1;
          render();
        });
      action(edit, 'Cancel', () => {
        selected = -1;
        render();
      });
    } else
      action(edit, lock ? 'Restore plan' : 'Clear plan', () => {
        update(lock ? [...lock.original] : []);
      });
    if (guide)
      action(edit, 'Skip guide', () => {
        guide = false;
        auto = true;
        render();
      });
    const strip = tag(root, 'div', '', 'meter');
    tag(strip, 'strong', 'Your hand');
    const gems = tag(strip, 'div', '', 'gems');
    for (let j = 0; j < v.energy + v.draws.length; j++)
      tag(gems, 'i', '', j < left ? 'lit' : j < limit + v.draws.length ? 'spent' : 'lost');
    tag(strip, 'b', String(left) + ' energy free');
    const cost = v.energy - limit;
    tag(strip, 'span', String(limit - left + v.draws.length) + ' committed');
    if (cost || (!lock && left))
      tag(strip, 'span', lock ? String(cost) + ' forfeited' : String(left) + ' lost if you reveal now');
    if (v.extra)
      tag(strip, 'span', 'Drew ' + String(v.extra) + ' · ' + String(preview.indices.length) + ' reveals');
    const hand = tag(root, 'div', '', 'hand');
    for (const id of remaining(v.hand, plan) ?? []) {
      const draw = drawCount(id);
      const next = [...plan];
      if (selected < 0) next.push(id);
      else next[selected] = id;
      const b = action(hand, '', () => {
        add(id, selected);
      });
      face(b, id);
      const playable = draw
        ? !lock && selected < 0 && v.available > 0 && getCard(id).cost <= left
        : legal(v, next, lock);
      if (!playable) {
        b.classList.add('unavailable');
        b.onclick = () => {
          tell(
            draw && lock
              ? 'Draw cards only work during planning.'
              : lock && getCard(id).cost > lock.cap
                ? 'That costs more than your highest reveal.'
                : selected < 0
                  ? 'Select an unlocked card above to replace it, or free up energy.'
                  : 'This swap exceeds the budget or removes a required card.',
          );
        };
      }
      if (!draw || playable) draggable(b, id, -1);
      if (id === expected && playable && (!lock || (lesson && selected === 1))) b.classList.add('hint');
    }
    if (!hand.children.length) tag(hand, 'small', 'Your whole hand is queued.');
    history(root);
  }
  render();
}
