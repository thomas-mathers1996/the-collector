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
      reaction === 'fixed' ? 'primary' : '',
    );
  action(launch, 'Original combat', () => {
    original(scenario(mine), scenario(enemy), seed);
  });
  tag(
    box,
    'small',
    'Try seed 8 with Balanced vs Burst. Queue Heavy Swing then Quick Jab. Reveal, select Quick Jab and try Stonewall instead. Replay without reactions. Original uses the old turn rules and AI.',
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
function status(parent: HTMLElement, label: string, b: Board, cls: string) {
  const line = tag(parent, 'section', '', 'row ' + cls);
  tag(line, 'h2', label);
  tag(line, 'strong', String(b.hp) + ' HP');
  const hp = tag(line, 'progress');
  hp.max = 40;
  hp.value = b.hp;
  tag(line, 'span', 'Shield ' + String(b.shield) + '   ·   Poison ' + String(b.poison));
  for (const id of b.powers) tag(line, 'span', getCard(id).name);
}
function rules(id: string) {
  return id === 'grow' ? 'Gain 1 extra energy each round from next round, up to 8.' : getCard(id).text;
}
function run(main: HTMLElement, back: () => void, o: Options) {
  const game = new Table([scenario(mine), scenario(enemy)], seed, o, bot);
  let plan: string[] = [],
    priority: number[] = [],
    selected = -1,
    lock: Lock | undefined;
  let timer: number | undefined;
  const log: string[] = [];
  function top() {
    main.replaceChildren();
    const tools = tag(main, 'div', '', 'row');
    tag(tools, 'h2', 'Round ' + String(game.round) + ' · ' + variants[o.reaction]);
    tag(tools, 'small', mine + ' vs ' + enemy + ' · ' + bot + ' · Seed ' + String(seed));
    action(tools, 'Back to lab', () => {
      clearTimeout(timer);
      back();
    });
    action(tools, 'Restart', () => {
      clearTimeout(timer);
      run(main, back, o);
    });
    action(tools, 'New deal', () => {
      clearTimeout(timer);
      seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
      run(main, back, o);
    });
  }
  function history() {
    if (!log.length) return;
    const d = tag(main, 'details');
    tag(d, 'summary', 'Round history');
    for (const entry of log.slice().reverse()) tag(d, 'small', entry);
  }
  function play() {
    const frames = game.play(plan);
    let index = 0;
    function step() {
      top();
      const frame: Frame | undefined = frames[index++];
      if (frame) {
        const arena = tag(main, 'div', '', 'arena');
        const [me, foe] = frame.sides;
        status(arena, enemy, foe, 'enemy');
        const name = (id: string) => (id ? getCard(id).name : '—');
        const label = frame.tick
          ? 'Poison tick'
          : 'Pair ' + String(index) + '   ·   ' + name(frame.cards[0]) + '  vs  ' + name(frame.cards[1]);
        const line = tag(arena, 'section', '', 'row prompt');
        tag(line, 'h2', label);
        for (const note of frame.notes) tag(line, 'span', note);
        status(arena, 'You', me, 'self');
        log.push(
          'R' +
            String(game.round) +
            ' · ' +
            label +
            '  /  You ' +
            String(me.hp) +
            ' HP, ' +
            String(me.shield) +
            ' shield, ' +
            String(me.poison) +
            ' poison  /  Rival ' +
            String(foe.hp) +
            ' HP, ' +
            String(foe.shield) +
            ' shield, ' +
            String(foe.poison) +
            ' poison ' +
            frame.notes.join(' '),
        );
        action(main, 'Next step', () => {
          clearTimeout(timer);
          step();
        });
        timer = window.setTimeout(step, 1050);
        return;
      }
      if (game.done) {
        const v = game.state;
        tag(
          main,
          'h1',
          v.self.hp === 0 && v.foe.hp === 0
            ? 'Mutual knockout'
            : !v.self.hp
              ? 'Rival wins'
              : !v.foe.hp
                ? 'You win'
                : 'Round limit · draw',
        );
        tag(main, 'p', 'You ' + String(v.self.hp) + ' HP · Rival ' + String(v.foe.hp) + ' HP');
        history();
        return;
      }
      game.next();
      lock = undefined;
      plan = [];
      priority = [];
      selected = -1;
      render();
    }
    step();
  }
  function render() {
    top();
    const v = game.state;
    const preview = lock ?? reveal(v, plan, o, priority);
    const left = (lock?.limit ?? v.energy) - budget(plan, v.draws.length);
    const fixed = !!lock && lock.mode === 'fixed';
    const arena = tag(main, 'div', '', 'arena');
    status(arena, enemy, v.foe, 'enemy');
    const track = tag(arena, 'div', '', 'pairs');
    const own = [...v.draws, ...plan],
      shown = game.shown;
    function update(next: string[]) {
      plan = next;
      priority = [];
      selected = -1;
      render();
    }
    for (let j = 0; j < Math.max(own.length, shown.length, 3); j++) {
      const col = tag(track, 'div', '', 'lane');
      const other = shown[j],
        id = own[j],
        i = j - v.draws.length;
      const theirs = tag(
        col,
        'div',
        !lock ? '?' : other === undefined ? '—' : other ? getCard(other).name : 'Hidden',
        other ? 'exposed' : '',
      );
      if (other) theirs.title = rules(other);
      tag(col, 'small', '— ' + String(j + 1) + ' —');
      if (!id) {
        tag(col, 'div', 'Empty');
        continue;
      }
      const exposed = i < 0 || preview.indices.includes(i);
      const immovable = i < 0 || (fixed && exposed);
      const slot = action(
        col,
        getCard(id).name,
        () => {
          if (selected < 0 || selected === i) {
            selected = selected === i ? -1 : i;
            render();
            return;
          }
          const next = [...plan];
          next[selected] = id;
          next[i] = plan[selected] as string;
          if (legal(v, next, lock)) update(next);
        },
        selected === i ? 'selected' : exposed ? 'secondary' : '',
      );
      slot.disabled = immovable;
      slot.title = rules(id);
      tag(
        col,
        'small',
        i < 0
          ? 'Draw · locked'
          : exposed
            ? lock
              ? fixed
                ? 'Locked'
                : 'Must play'
              : 'Will reveal'
            : 'Hidden',
      );
    }
    status(arena, 'You', v.self, 'self');
    const prompt = tag(main, 'section', '', 'row prompt');
    tag(prompt, 'h2', lock ? 'React' : 'Plan');
    tag(prompt, 'strong', String(left) + ' energy free · ' + String(v.extra) + ' drawn', 'energy');
    tag(
      prompt,
      'span',
      lock ? 'New cards cost up to ' + String(lock.cap) : String(left) + ' energy forfeited on reveal',
    );
    action(
      prompt,
      lock ? 'Resolve pairs' : o.reaction === 'off' ? 'Commit & resolve' : 'Reveal plans',
      () => {
        if (lock) {
          play();
          return;
        }
        lock = game.commit(plan, priority);
        selected = -1;
        if (o.reaction === 'off') play();
        else render();
      },
      'primary',
    );
    const edit = tag(main, 'div', '', 'row');
    if (selected >= 0) {
      tag(edit, 'span', 'Select another slot to swap, or a hand card to replace.');
      const shorter = plan.filter((_, i) => i !== selected);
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
    } else {
      tag(
        edit,
        'span',
        lock?.full && fixed
          ? 'All cards locked.'
          : lock
            ? 'Select an unlocked card to swap or replace.'
            : 'Add cards below. Select a slot to edit it or choose reveal ties.',
      );
      action(edit, lock ? 'Restore plan' : 'Clear plan', () => {
        update(lock ? [...lock.original] : []);
      });
    }
    const hand = tag(main, 'div', '', 'cards');
    for (const id of remaining(v.hand, plan) ?? []) {
      const c = getCard(id),
        draw = drawCount(id);
      const next = [...plan];
      if (selected < 0) next.push(id);
      else next[selected] = id;
      const b = action(
        hand,
        String(c.cost) + ' · ' + c.name,
        () => {
          if (draw) {
            if (game.draw(id, plan)) {
              selected = -1;
              render();
            }
          } else update(next);
        },
        c.group,
      );
      tag(b, 'small', rules(id));
      if (draw) tag(b, 'small', 'Immediate · locks first');
      b.disabled = draw ? !!lock || selected >= 0 || !v.available || c.cost > left : !legal(v, next, lock);
    }
    history();
  }
  render();
}
