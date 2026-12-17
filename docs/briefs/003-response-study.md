# 003 · Is holding a response worth it?

| | |
| --- | --- |
| Status | **Building** |
| Planned and reviewed by | GPT |
| Built by | Claude |
| Decides | Tom |
| Branch | `claude/response-study`, from `claude/combat-stability` at `41ce7ce` |
| Approved | 2026-12-17 by Tom (investigation only) |

## Brief (as approved)


Investigation only. Tom wants to understand why dumping the hand feels best and why response cards are hard to identify. GPT reviews and designs. Claude owns the study and verification. Do not change live rules, bot behaviour, art or UI. Do not change 002 status without Tom.

### Setup

Read AGENTS.md, CLAUDE.md, docs/OWNERSHIP.md and relevant area guides. Start claude/response-study from claude/combat-stability at 41ce7ce in an isolated worktree. Confirm ancestry and check for newer relevant work. Record the move of your own docs/briefs/ and docs/ROADMAP.md claims for this assignment and claim a free study script and test path before edits. Follow repository checks, push and draft PR rules. No GPT file edits, new dependencies or merge. Save the brief and results in docs/briefs/003-response-study.md. Keep the report short.

### A. Can a player tell what to hold?

Inspect free play without tutorial prompts. Capture one planning hand, the same hand after reveal, and an example with energy but no valid target. Document what is visible without hovering, when a click plays normally versus reacts, and whether the reason a response is unavailable is accurate. Cover all six responses in a compact table of normal effect, reaction, target and cost. Check that inspection never grants targeting rights.

Propose one annotated mock-up using existing screenshots or text only. Show a persistent REACT 1 label plus short effect on each eligible card in planning, including queued cards where practical. Use the same symbol and wording in both phases. Show what is held, not what the rival secretly has. After reveal clearly separate normal replacement from React, show valid targets and specific disabled reasons. No extra clicks or forced pause. Do not implement this yet.

### B. Does reserving pay?

Use existing pure modules and a standalone seeded harness. Fresh five. Start with 16 ordered Workshop/Fortress/Venom/Storm matchups × 45 seeds (1–45). Keep deck RNG, opponent policy, draw choices and search budget matched. Reproduce baseline or explain discrepancies. Avoid another trio sweep.

Compare seat one against the same flexible opponent, using the same revision rights in every arm.
1. Spend-first. Maximise ordinary energy committed among legal candidates, tie-break with the same plan score. Allow natural leftover reactions. Distinguish exhausting energy from emptying the hand.
2. Existing flexible pilot.
3. Selective hold. Compare a strong spend plan against holding a specific physical response and enough energy, using only player-visible information before reveal. Estimate target chance and value from separate training seeds or a simple documented heuristic. After reveal allow passing. Do not peek, optimise with actual future cards or claim an optimal policy. If shared candidate search cannot be imported, keep a matched study-only search for 1 and 3 and label 2 contextual.

Report W/D/L, paired outcome changes, double KOs apart from safety stops, median rounds, reaching 6/8 energy, empty hands and zero remaining energy. Per card show available in hand, held with enough energy, legal after reveal, activated, and meaningful effect. Split unspent reserve into no response card, no target, and legal pass. Separate voluntary holds from energy the hand could not spend. Track legal ordinary revisions separately. Report denominators. Neither a legal target nor a clicked reaction proves value.

### C. Explain the trade with examples

Fork identical pre-reveal states and compare normal play versus holding the card, preserving legal locks, revising each side from its own visible information and using the same random streams. Keep hindsight comparisons separate from decision policies. Include guided seed 37 Stonewall vs Heavy Swing, a missed target, and a case where holding changes survival or wins if found. Compare Shatter against ordinary shield and a shield combo. Check whether spending on an immediate draw consumes the response opportunity. Explain selection bias and pilot limits. Verify determinism and hidden-information independence with tests.

For double KOs count how many had a reachable survival response in the sampled alternatives. Separately compare Burst vs Finisher against Fortress on the same 45 seeds, recording when Meteor is drawn, affordable, used, and whether it changes the result. Keep this secondary. No tuning.

### Handover

Return branch, SHA, draft PR or blocker, checks, reproducible command, compact tables, screenshots and two quick playable examples using existing controls. State whether evidence points to visibility, target scarcity, weak payoff, or pilot limitations. Flag ambiguous results. No mechanics changes or new builds beyond the investigation. Stop at Ready for review.

## Results

Pending.
