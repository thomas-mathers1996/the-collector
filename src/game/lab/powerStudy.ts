/** npx tsx src/game/lab/powerStudy.ts screen or compare */
import { playMatch, profileAgent } from '../../ai';
import { CARDS, getCard } from '../../content/cards';
import { RAMP_DECK } from '../../content/decks';
import { MAX, OLIVER, LUNA, VIOLET } from '../../content/rivals';
import { nextFloat, nextInt, nextUint32 } from '../../engine';
import { ECONOMY } from '../../meta';

const rounds = [MAX, OLIVER, {...MAX, deck: RAMP_DECK}, LUNA, VIOLET];
const basics = ['quick_jab','guard_up','quick_jab','guard_up','quick_jab','guard_up'];
const pool = CARDS.filter(c => !basics.includes(c.id));
function schedule(seed: number, cups: number) {
  let rng = seed;
  const next = () => {
    const [value, after] = nextUint32(rng);
    rng = after;
    return value;
  };
  return Array.from({length: cups}, () => {
    const extra: string[] = [];
    return rounds.map(rival => {
      // A uniform pick from five distinct slots has this marginal distribution.
      const slot = nextInt(next(), 5)[0];
      const roll = nextFloat(next())[0];
      const rarity = slot < 3 ? 'common' : slot === 4 && roll < ECONOMY.rareChance ? 'rare' : 'uncommon';
      const options = pool.filter(c => c.rarity === rarity);
      const card = options[nextInt(next(), options.length)[0]];
      if (!card) throw new Error('Missing pick');
      extra.push(card.id);
      return { rival, picks: [...extra], seed: next(), aiSeed: next() };
    });
  }).flat();
}
type Fixture = ReturnType<typeof schedule>[number];
function config(trio: string[], f: Fixture) {
  return {
    cards: CARDS, seed: f.seed,
    players: {p1: {name:'Draft', deck:[...basics,...trio,...f.picks]}, p2:{name:f.rival.name, deck:f.rival.deck.cards}},
  };
}
const agents = (f: Fixture) => ({p1:profileAgent(process.argv[2] === 'expert' ? VIOLET.ai : MAX.ai), p2:profileAgent(f.rival.ai)});
function rank(trio: string[], fixtures: Fixture[]) {
  let wins = 0;
  for (const f of fixtures) {
    const {state} = playMatch(config(trio,f),agents(f),f.aiSeed);
    if (state.result?.kind === 'victory' && state.result.winner === 'p1') wins++;
  }
  return {trio,wins,powers:trio.filter(id => getCard(id).type === 'power').length};
}
if (process.argv[2] === 'screen') {
  const fixtures = schedule(1, 3);
  const scores = [];
  for (const [i,a] of CARDS.entries()) {
    for (const [j,b] of CARDS.entries()) {
      if (j <= i) continue;
      for (const c of CARDS.slice(j+1)) scores.push(rank([a.id,b.id,c.id],fixtures));
    }
  }
  scores.sort((a,b) => b.wins-a.wins);
  console.log(JSON.stringify(scores));
}
import { createBattle, getView } from '../../engine';
import { PowerTrial, type Durability, type Policy } from './powerTrial';

function duel(trio: string[], f: Fixture, hp: Durability, policy: Policy, both: boolean) {
  const {state: start} = createBattle(config(trio, f));
  let state = start;
  const trial = new PowerTrial(hp);
  const bots = agents(f);
  const random = {p1:f.aiSeed, p2:(f.aiSeed ^ 0x9e3779b9) >>> 0};
  while (!state.result) {
    const id = state.activePlayer;
    const view = getView(state,id);
    const choice = bots[id](view,random[id]);
    random[id] = choice.rng;
    const target = trial.target(view, choice.action, both || id === 'p2' ? policy : 'face');
    state = trial.act(state,choice.action,target).state;
  }
  const winner = state.result.kind === 'victory' ? state.result.winner : null;
  return {won:Number(winner === 'p1'), first:Number(winner === start.activePlayer), draw:Number(!winner),
    turns:state.turn,...trial.counts};
}

function compare(name:string, trio:string[], fixtures:Fixture[]) {
  const base = fixtures.map(f => duel(trio,f,0,'face',false));
  function run(hp:Durability, policy:Policy, both:boolean) {
    const totals:Record<string,number> = {};
    let gained = 0, lost = 0;
    const turns:number[] = [];
    for (const [index,f] of fixtures.entries()) {
      const original = base[index];
      if (!original) throw new Error('Missing baseline');
      const result = !hp || !original.choices ? original : duel(trio,f,hp,policy,both);
      if (result.won > original.won) gained++;
      if (result.won < original.won) lost++;
      turns.push(result.turns);
      for (const [key,n] of Object.entries(result)) totals[key] = (totals[key] ?? 0) + n;
    }
    turns.sort((a,b) => a-b);
    console.log(JSON.stringify({name,trio,hp,policy,both,games:fixtures.length,...totals,gained,lost,
      p95:turns[Math.ceil(turns.length*0.95)-1]}));
  }
  run(0,'face',false);
  for (const hp of [4,8,12] as const) {
    run(hp,'selective',true);
    run(hp,'focus',false);
    run(hp,'selective',false);
  }
}
const examples: Record<string,string[]> = {
  powers:['spore_engine','iron_memory','resonance'],
  poison:['spore_engine','venom_needle','bitter_brew'],
  shield:['iron_memory','stonewall','ramplate'],
  chain:['resonance','spark','arcane_note'],
  ramp:['grow','haymaker','flicker'],
  fastPoison:['venom_needle','bitter_brew','flicker'],
  bestPower:['venom_needle','flicker','resonance'],
  rush:['heavy_swing','venom_needle','flicker'],
};
if (process.argv[2] === 'compare') {
  const fixtures = schedule(824858, Number(process.argv[3] ?? 40));
  for (const [name,trio] of Object.entries(examples)) {
    if (!process.argv[4] || process.argv.slice(4).includes(name)) compare(name,trio,fixtures);
  }
}
if (process.argv[2] === 'expert') {
  const fixtures = schedule(824858, 40);
  for (const [name,trio] of Object.entries(examples)) {
    const won = [0,4,8,12].map(hp => fixtures.reduce((sum,f) =>
      sum + duel(trio,f,hp as Durability,'selective',true).won,0));
    console.log(JSON.stringify({name,won}));
  }
}
