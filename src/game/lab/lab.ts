import { menu } from './pairedMenu';
import { CARDS, getCard } from '../../content/cards';
import { DECKS } from '../../content/decks';
import { RIVALS } from '../../content/rivals';
import type { PlayerId, OpponentView, Action } from '../../engine';
import { loadFonts } from '../fonts/loadFonts';
import { defaults, Duel, fields, limits, fit, problems, seats, type Setup, type batch } from './model';

void loadFonts();
const main = document.querySelector('main') ?? document.body;
const storageKey = 'the-collector.lab.v1';
interface Entry {
  setup: Setup;
  label: string;
  result: string;
  actions: Action[];
  note: string;
}
interface Library {
  presets: Record<string, Setup>;
  history: Entry[];
}
function read(): Library {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Library | null;
    if (raw?.presets && Array.isArray(raw.history)) return raw;
  } catch {
    /* Session-only storage. */
  }
  return { presets: {}, history: [] };
}
const library = read();
let settings = defaults();
let worker: Worker | undefined;
let timer: number | undefined;
let title = 'Baseline';
let size = 100;

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(library));
  } catch {
    alert('Storage unavailable. These results will last until you reload.');
  }
}

function el<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  parent.append(node);
  return node;
}
function row(parent: HTMLElement, cls = 'row') {
  return el(parent, 'div', '', cls);
}
function button(parent: HTMLElement, text: string, click: () => void, cls = '') {
  const b = el(parent, 'button', text, cls);
  b.onclick = click;
  return b;
}
function select(parent: HTMLElement, label: string, values: string[], current: string, change: (v: string) => void) {
  const box = el(parent, 'label', label);
  const input = el(box, 'select');
  for (const v of values) el(input, 'option', v);
  input.value = current;
  input.onchange = () => {
    change(input.value);
  };
  return input;
}
function number(
  parent: HTMLElement,
  label: string,
  value: number,
  min: number,
  max: number,
  change: (n: number) => void,
) {
  const input = el(el(parent, 'label', label), 'input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.valueAsNumber = value;
  input.oninput = () => {
    change(input.valueAsNumber);
  };
  return input;
}
function header(sub: string) {
  window.clearTimeout(timer);
  main.replaceChildren();
  const bar = row(main);
  el(bar, 'h1', 'Combat Lab');
  el(bar, 'span', sub, 'muted');
  const link = el(bar, 'a', 'Back to game');
  link.href = '../../../';
}
function panel(parent: HTMLElement, name: string) {
  const node = el(parent, 'section');
  el(node, 'h2', name);
  return node;
}
function nameOf(s: Setup, id: PlayerId) {
  return DECKS.find((d) => d.cards.join() === s[id].deck.join())?.name ?? 'Custom';
}
function summary(s: Setup) {
  return `${nameOf(s, 'p1')} vs ${nameOf(s, 'p2')} · ${s.rules.startingHealth} HP · ${s.rules.energyPerTurn} energy · ${s.rules.minDeckSize} cards · seed ${s.seed} · ${s.durability ? String(s.durability) + ' HP Powers' : 'Protected Powers'}`;
}
function restore(s: Setup, label: string) {
  settings = { ...defaults(), ...structuredClone(s) };
  title = label;
  setup();
}

let advanced = false;
function setup() {
  header('Practice only · your save is safe');
  menu(main, setup, (a, b, seed) => {
    const s = defaults();
    s.seed = seed;
    s.locked = true;
    s.rules.minDeckSize = s.rules.maxDeckSize = a.length;
    s.p1.deck = a;
    s.p2.deck = b;
    playDuel(s);
  });
  const archive = el(main, 'details');
  el(archive, 'summary', 'Previous experiment · attackable Powers');
  const trial = panel(archive, 'You play Poison against Oliver’s Fortress');
  trial.className = 'intro';
  el(trial, 'p', 'Get Oliver to 0 health. Play cards from your hand to attack, apply poison or block damage.');
  el(trial, 'p', 'Try the same opening twice. In Original, attacks hit Oliver. In 8 HP, you can also attack his Powers.');
  const quick = row(trial);
  for (const durability of [0,4,8,12] as const) {
    button(quick, durability ? 'Play · ' + String(durability) + ' HP Powers' : 'Play · Original', () => {
      const s = defaults();
      s.durability = durability;
      s.locked = true;
      s.rules.minDeckSize = s.rules.maxDeckSize = 10;
      const base = ['quick_jab','guard_up','quick_jab','guard_up','quick_jab','guard_up'];
      s.p1.deck = [...base,'spore_engine','venom_needle','bitter_brew','flicker'];
      s.p2.deck = [...base,'iron_memory','stonewall','ramplate','heavy_swing'];
      s.p2.ai = 'oliver';
      playDuel(s);
    }, durability === 8 ? 'primary' : '');
  }
  button(main, advanced ? 'Hide advanced settings' : 'Advanced settings & results', () => {
    advanced = !advanced;
    setup();
  });
  if (!advanced) return;
  const bar = row(main);
  button(bar, 'Original MVP', () => {
    restore(defaults(), 'Baseline');
  });
  const names = Object.keys(library.presets);
  const preset = select(bar, 'Saved presets', ['Choose…', ...names], 'Choose…', () => {});
  button(bar, 'Load', () => {
    const s = library.presets[preset.value];
    if (s && Object.hasOwn(library.presets, preset.value)) restore(s, preset.value);
  });
  const name = el(el(bar, 'label', 'Experiment name'), 'input');
  name.value = title;
  name.maxLength = 42;
  name.oninput = () => {
    title = name.value;
  };
  const store = button(bar, 'Save preset', () => {
    const key = title.trim();
    if (!key || key === 'Choose…') {
      alert('Name your experiment first.');
      return;
    }
    if (Object.hasOwn(library.presets, key) && !confirm('Replace this preset?')) return;
    library.presets = { ...library.presets, [key]: structuredClone(settings) };
    save();
    setup();
  });
  const grid = row(main, 'grid');
  const rules = panel(grid, '01   Duel rules');
  const controls = row(rules, 'fields');
  for (const key of fields) {
    const [label, min, max] = limits[key];
    number(controls, label, settings.rules[key], min, max, (n) => {
      settings.rules[key] = n;
      if (key === 'minDeckSize') settings.rules.maxDeckSize = n;
      check();
    });
  }
  const info = panel(grid, '02   Seats');
  for (const id of seats) {
    const seat = settings[id];
    const line = row(info);
    el(line, 'strong', id.toUpperCase());
    select(line, 'Control', ['Human', 'AI'], seat.human ? 'Human' : 'AI', (v) => {
      seat.human = v === 'Human';
    });
    select(
      line,
      'AI profile',
      RIVALS.map((r) => r.name),
      RIVALS.find((r) => r.id === seat.ai)?.name ?? 'Max',
      (v) => {
        seat.ai = RIVALS.find((r) => r.name === v)?.id ?? 'max';
      },
    );
    select(line, 'Deck', ['Custom', ...DECKS.map((d) => d.name)], nameOf(settings, id), (v) => {
      const deck = DECKS.find((d) => d.name === v);
      if (deck) {
        seat.deck = [...deck.cards];
        setup();
      } else editor(id);
    });
    button(line, `Edit (${seat.deck.length})`, () => {
      editor(id);
    });
  }
  el(info, 'small', 'Simulations use both AI profiles regardless of control.');
  const launch = panel(main, '03   Run experiment');
  const run = row(launch);
  select(run, 'Power HP (0 = protected)', ['0','4','8','12'], String(settings.durability), v => {
    settings.durability = Number(v) as Setup['durability'];
  });
  select(run, 'AI targeting', ['face','focus','selective'], settings.policy, v => {
    settings.policy = v as Setup['policy'];
  });
  select(run, 'Goes first', ['random', 'p1', 'p2'], settings.first, (v) => {
    settings.first = v as Setup['first'];
  });
  const seed = number(run, 'Seed', settings.seed, 0, 0xffffffff, (n) => {
    settings.seed = n;
    check();
  });
  seed.className = 'seed';
  seed.disabled = !settings.locked;
  select(run, 'Seed mode', ['Fresh', 'Fixed'], settings.locked ? 'Fixed' : 'Fresh', (v) => {
    settings.locked = v === 'Fixed';
    if (!settings.locked) {
      settings.seed = 123;
      seed.value = '123';
    }
    seed.disabled = !settings.locked;
    check();
  });
  const play = button(
    run,
    'Play duel',
    () => {
      playDuel(snapshot());
    },
    'primary',
  );
  select(run, 'Games', ['10', '100', '1000'], String(size), (v) => {
    size = Number(v);
  });
  const simulate = button(
    run,
    'Simulate',
    () => {
      simulateGames(snapshot(), size);
    },
    'secondary',
  );
  const fitBoth = button(run, 'Fit both decks', () => {
    for (const id of seats) settings[id].deck = fit(settings[id].deck, settings.rules);
    setup();
  });
  fitBoth.title = 'Trim excess cards and fill gaps in catalogue order';
  const errors = el(launch, 'div', '', 'warning');
  function check() {
    const issues = problems(settings);
    errors.textContent = issues.join('  ');
    store.disabled = play.disabled = simulate.disabled = issues.length > 0;
    fitBoth.disabled = fields.some(
      (k) =>
        !Number.isInteger(settings.rules[k]) || settings.rules[k] < limits[k][1] || settings.rules[k] > limits[k][2],
    );
  }
  check();
  historyPanel();
}

function editor(id: PlayerId) {
  header(id.toUpperCase() + ' · All cards unlocked');
  const seat = settings[id];
  const original = [...seat.deck];
  const tools = row(main, 'row sticky');
  const total = el(tools, 'strong');
  button(tools, 'Done', setup, 'primary');
  button(tools, 'Clear', () => {
    seat.deck = [];
    refresh();
  });
  button(tools, 'Undo edits', () => {
    seat.deck = [...original];
    refresh();
  });
  const cards = row(main, 'cards');
  function refresh() {
    total.textContent = `${seat.deck.length} / ${settings.rules.minDeckSize} cards`;
    cards.replaceChildren();
    for (const c of CARDS) {
      const n = seat.deck.filter((x) => x === c.id).length;
      const item = el(cards, 'article', '', c.group);
      el(item, 'strong', String(c.cost) + ' · ' + c.name);
      el(item, 'small', c.group + ' / ' + c.type);
      el(item, 'p', c.text);
      const line = row(item);
      button(line, '−', () => {
        seat.deck.splice(seat.deck.indexOf(c.id), 1);
        refresh();
      }).disabled = !n;
      el(line, 'strong', String(n));
      const max = c.type === 'power' ? settings.rules.maxCopiesPerPower : settings.rules.maxCopiesPerCard;
      button(line, '+', () => {
        seat.deck.push(c.id);
        refresh();
      }).disabled = n >= max || seat.deck.length >= settings.rules.maxDeckSize;
    }
  }
  refresh();
}

function snapshot() {
  const s = structuredClone(settings);
  if (!s.locked) s.seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  s.locked = true;
  return s;
}
function record(s: Setup, result: string, actions: Action[] = []) {
  library.history.unshift({ setup: s, label: title, result, actions, note: '' });
  library.history.length = Math.min(library.history.length, 30);
  save();
}
function historyPanel() {
  const history = panel(main, 'Results · last 30 runs');
  if (!library.history.length) el(history, 'p', 'Finish a duel or run a simulation to compare experiments here.');
  for (const entry of library.history) {
    const line = row(history, 'row result');
    const data = row(line, 'data');
    el(data, 'strong', entry.label + ' · ' + entry.result);
    el(data, 'small', summary(entry.setup));
    const note = el(data, 'input');
    note.placeholder = 'Playtest notes…';
    note.value = entry.note;
    note.maxLength = 500;
    note.onchange = () => {
      entry.note = note.value;
      save();
    };
    button(line, 'Restore setup', () => {
      restore(entry.setup, entry.label);
    });
    button(line, 'Export', () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' }));
      link.download = 'combat-' + String(entry.setup.seed) + '.json';
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(link.href);
      }, 1000);
    });
  }
}

function simulateGames(s: Setup, count: number) {
  header('AI vs AI');
  const box = panel(main, 'Simulating ' + String(count) + ' games…');
  el(box, 'p', summary(s));
  el(box, 'p', 'Consecutive seeds starting at the displayed seed. Rates exclude draws.');
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const cancel = () => {
    worker?.terminate();
    setup();
  };
  button(box, 'Cancel', cancel);
  worker.onerror = () => {
    cancel();
    alert('Simulation failed. Check the browser console.');
  };
  worker.onmessage = ({ data: r }: MessageEvent<ReturnType<typeof batch>>) => {
    record(
      s,
      `${r.games} games · P1 wins ${r.p1} · First wins ${r.first} · ${r.draws} draws · Turns avg ${r.average} / median ${r.median} / p95 ${r.p95} · ${r.plays} plays · ${r.triggers} Power triggers`,
    );
    cancel();
  };
  worker.postMessage({ setup: s, count });
}

function playDuel(s: Setup) {
  const game = new Duel(s);
  let revealed: PlayerId | undefined;
  const hotseat = s.p1.human && s.p2.human;
  let paused = false;
  let target: number | undefined;
  function render() {
    const status = game.view('p1');
    const id = status.activePlayer;
    const human = s[id].human;
    const solo = s.p1.human !== s.p2.human;
    const viewer = hotseat ? id : s.p2.human ? 'p2' : 'p1';
    const view = game.view(viewer);
    const opponent = view.opponent.name;
    header(solo ? (s.durability ? String(s.durability) + ' HP Powers' : 'Original rules') : summary(s));
    const top = row(main, 'row duel-tools');
    button(top, 'Back to lab', setup);
    button(top, 'Replay same deal', () => {
      playDuel(s);
    });
    button(top, 'New deal', () => {
      playDuel({ ...s, seed: crypto.getRandomValues(new Uint32Array(1))[0] ?? 0 });
    });
    if (!status.result) {
      const turn = solo ? (human ? 'Your turn' : opponent + ' is playing') : id.toUpperCase() + ' to play';
      const banner = el(top, 'strong', turn + '  ·  Turn ' + String(status.turn), 'turn');
      banner.setAttribute('role', 'status');
    }
    if (status.result) {
      const result = status.result.kind === 'draw' ? 'Draw' : solo ? (status.result.winner === viewer ? 'You win!' : opponent + ' wins') : status.result.winner.toUpperCase() + ' wins';
      const text = `${result} · ${status.turn} turns · ${game.plays} plays · ${game.triggers} Power triggers`;
      record(s, text, game.actions);
      el(main, 'h2', text);
      button(main, 'Results & notes', () => { advanced = true; setup(); }, 'primary');
    } else if (hotseat && revealed !== id) {
      button(
        main,
        'Pass to ' + id.toUpperCase() + ' · Reveal hand',
        () => {
          revealed = id;
          render();
        },
        'primary',
      );
      return;
    }
    const board = el(main, 'div', '', 'arena');
    function powerName(p: OpponentView, card: OpponentView['powers'][number]) {
      const copies = p.powers.filter(c => c.cardId === card.cardId);
      const number = copies.length > 1 ? ' ' + String(copies.indexOf(card) + 1) : '';
      return getCard(card.cardId).name + number;
    }
    function player(p: OpponentView) {
      const mine = p.id === viewer;
      const name = solo ? (mine ? 'YOU' : opponent + ' · Opponent') : p.name + (s[p.id].human ? ' · Human' : ' · AI');
      const box = el(board, 'section', '', mine ? 'self' : 'enemy');
      const stats = row(box);
      el(stats, 'h2', name);
      const hp = el(stats, 'strong', `${p.health} / ${p.maxHealth} HP`);
      const bar = el(hp, 'progress');
      bar.max = p.maxHealth;
      bar.value = p.health;
      bar.setAttribute('aria-label', name + ' health');
      el(stats, 'b', `${p.energy} energy`, 'energy');
      el(stats, 'span', `${p.shield} shield`);
      el(stats, 'span', `${p.poison} poison`);
      el(stats, 'small', `Draw ${p.drawPileCount} · Hand ${p.handCount} · Discard ${p.discardPile.length}`);
      for (const card of p.powers) {
        const c = getCard(card.cardId);
        const hp = game.trial.hp ? ' · ' + String(game.trial.remaining(card.instanceId)) + ' HP' : '';
        el(box, 'small', powerName(p, card) + hp + ' · ' + c.text);
      }
    }
    player(view.opponent);
    player(view.self);
    if (!status.result && (human || solo)) {
      if (human && game.trial.hp && view.opponent.powers.length) {
        const aim = row(main);
        el(aim, 'strong', 'Choose where your next attack lands');
        const option = (label:string, key?:number) => button(aim,target === key ? 'Target · ' + label : label,() => {
          target = key;
          render();
        },target === key ? 'primary' : '');
        option(opponent);
        for (const p of view.opponent.powers) option(powerName(view.opponent, p), p.instanceId);
      }
      const legal = human ? game.legal(id) : [];
      const prompt = row(main, 'row prompt');
      const canPlay = legal.some(a => a.type === 'play_card');
      el(prompt, 'h2', solo ? 'Your hand' : id.toUpperCase() + ' hand');
      el(prompt, 'span', !human ? 'Wait for your turn.' : canPlay ? 'Click a card to play it. The number is its energy cost.' : 'No playable cards. End your turn.');
      const hand = row(main, 'cards');
      for (const instance of view.self.hand) {
        const c = getCard(instance.cardId);
        const action = legal.find((a) => a.type === 'play_card' && a.instanceId === instance.instanceId);
        const card = button(
          hand,
          '',
          () => {
            if (action) {
              const aimed = c.type === 'attack';
              game.act(aimed && target !== undefined ? {...action,target} : action);
              if (aimed) target = undefined;
              render();
            }
          },
          c.group,
        );
        card.disabled = !action;
        el(card, 'strong', String(c.cost) + ' · ' + c.name);
        el(card, 'small', c.type);
        el(card, 'p', c.text);
      }
      if (human) button(
        prompt,
        'End turn',
        () => {
          target = undefined;
          game.act({ type: 'end_turn', player: id });
          render();
        },
        'primary',
      );
    }
    if (!status.result && !human) {
      button(top, paused ? 'Resume AI' : 'Pause AI', () => {
        paused = !paused;
        render();
      });
      if (!paused)
        timer = window.setTimeout(() => {
          game.step();
          render();
        }, 500);
    }
    el(main, 'small', 'Combat log · newest first');
    const log = el(main, 'section', '', 'log');
    for (const line of game.log.slice().reverse()) el(log, 'div', line);
  }
  render();
}

setup();
