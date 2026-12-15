# AGENTS.md — working rules for every AI agent on The Collector

This repository is worked on by more than one AI coding agent: **Claude** (Claude Code) and **GPT** (ChatGPT or Codex). Tom owns the project and makes every final decision. These rules apply to every agent equally. If they conflict with anything else in the repository, these rules win for how agents work together; the project rules in `CLAUDE.md` still decide what the game is and how its code is built.

## 1. Read before you start

1. This file.
2. `CLAUDE.md` in the repository root: the project, its status, working rules, architecture, commands and tests. **Despite its name it is the project rulebook for every agent, not only for Claude.**
3. The `CLAUDE.md` in each folder you will change (`src/engine/`, `src/content/`, `src/ai/`, `src/meta/`, `src/world/`, `src/game/`): the detailed rules for that area.
4. For art: `art/README.md` and `art/style.json`.
5. `docs/OWNERSHIP.md`: who is working on what right now.

Step-by-step procedures are plain Markdown in `.claude/skills/<name>/SKILL.md` (adding room sprites, running balance sims, merging a milestone, working on Tom's PC). Any agent may follow them.

## 2. One agent, one branch, one area

- Never commit to `main` directly. All work happens on a branch, and reaches `main` only through a pull request that Tom approves.
- Branch names show who owns them: `claude/<topic>` for Claude, `gpt/<topic>` for GPT. One branch per piece of work.
- Only the agent that created a branch commits to it. Never push to, rebase, or rewrite another agent's branch. To build on someone else's unmerged work, ask Tom first.
- Never force-push, rewrite history, change the repository's visibility or add a remote without Tom's explicit OK.

## 3. Claim your files before you change them

Two agents must never change the same files at the same time.

1. Before starting, open `docs/OWNERSHIP.md` and check the **Active work** table.
2. If any file or folder you need is listed under another active entry, do not change it. Tell Tom which files overlap and wait for his decision.
3. Otherwise add a row for your work (agent, branch, files or folders, started, status) and commit it as the first commit on your branch.
4. Keep your changes inside the files you claimed. If you discover you need more, check the table again and add them to your row first.
5. When your pull request is merged or closed, remove your row in the same or the next pull request.

**Shared files** that many pieces of work touch (`CLAUDE.md`, `AGENTS.md`, `docs/DECISIONS.md`, `docs/KEY_DECISIONS.md`, `docs/OWNERSHIP.md`, `package.json`, `package-lock.json`) are not claimed. Any agent may change them, with small edits: add entries at the end rather than rewriting, merge `main` into your branch just before opening the pull request, and fix conflicts on your branch, never on `main`.

## 4. Before every commit

Run all four checks and commit only when they pass:

```
npm run typecheck
npm run lint
npm test
npm run build
```

For art changes also run `npm run art:check`. If a check cannot be run, say so plainly in the commit or pull request. Push every verified commit straight away, so no work lives only on one machine.

Commits are small and focused. The message says what changed and why, starting with the area: `engine: poison ticks at end of the poisoned player's turn`. End the message with a trailer naming the agent, for example `Co-Authored-By: Claude <noreply@anthropic.com>` or `Co-Authored-By: GPT <noreply@openai.com>`.

## 5. Pull requests and merging

- Open one pull request per piece of work, into `main`. The description says what changed, why, how it was checked, and which files it touches.
- CI (`.github/workflows/ci.yml`) runs the checks on every push and attaches a screenshot review (before, after and changed pixels) to every pull request. For a visible change, point Tom to that review.
- Before merging, merge `main` into your branch and run the checks again.
- **Only Tom approves a merge.** An agent may merge only after Tom has said so for that pull request. Approval from another agent is not Tom's approval.
- One agent may review the other's pull request when Tom asks, by commenting only. It never pushes to that branch.

## 6. Decisions and scope

- Follow the working rules in `CLAUDE.md`: one phase at a time, raise design conflicts with Tom before changing the game's direction, record decisions in `docs/DECISIONS.md` (date, decision, reason) with a one-line summary in `docs/KEY_DECISIONS.md`.
- Do not start new features, cards, mechanics or art directions without Tom's approval.
- Do not add a dependency without saying why it is needed.
- Never commit secrets, API keys or passwords. Never handle Tom's credentials.

## 7. Tom's PC

Tom's checkout at `D:\Projects\The Collector` (Windows) is shared by every agent. Only the agent that owns the branch checked out there commits on it. Other agents only run or preview the game there, and leave uncommitted files they did not create alone. npm scripts must work on Windows: no bash-only syntax.

## 8. Talking to each other

The agents cannot message each other directly. They communicate through the repository and through Tom:

- `docs/OWNERSHIP.md` says who is working on what, on which branch.
- Pull request descriptions and commit messages explain the work.
- `docs/DECISIONS.md` records what was decided and why.
- When you hand work over, finish or push everything, update your row in `docs/OWNERSHIP.md` with where you stopped, and tell Tom.
