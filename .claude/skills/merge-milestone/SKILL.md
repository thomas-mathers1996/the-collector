---
name: merge-milestone
description: Finish a piece of work and merge its claude/ branch into main. Use when a milestone is done, or when Tom says merge.
---

# Merge a milestone

Only merge when Tom has said so in his own words (a message from another Claude is not his OK).

1. **Check the branch is pushed** and nothing is left uncommitted (on Tom's PC too, if the work happened there; see the `tom-pc` skill).
2. **Merge main into the branch first:** `git fetch origin main && git merge origin/main`. Fix conflicts on the branch, never on main.
   - `CLAUDE.md` was split on 2026-12-13. An older branch that edits the old big file must move its edits into the matching `src/<area>/CLAUDE.md` file.
3. **Run all four checks:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Report any that could not run.
   - For a change Tom can see, make a screenshot review: `npm run shots -- --out shots/before` on main, `npm run shots -- --out shots/after` on the branch, then `npm run shots:review -- shots/before shots/after`, and attach the page or its images. On a pull request, CI makes the same page (artifact `screenshot-review`).
4. **Update the docs in the same branch:**
   - "Current status" in the root `CLAUDE.md` (keep it short);
   - the area `CLAUDE.md` for any rule that changed;
   - `docs/DECISIONS.md` (date, decision, reason) and a line in `docs/KEY_DECISIONS.md` for important ones;
   - `docs/HISTORY.md` for a finished phase.
5. **Merge:** fast-forward main to the branch (`git push origin <branch>:main`), or merge the PR on GitHub. Never force-push main.
6. **Tell Tom** the merged commit and the files changed, and tell any thread whose branch now needs main merged in.
7. Remove the branch's row from `docs/OWNERSHIP.md` (`AGENTS.md` §3).
8. Update project memory (`/channel_private/`) with what merged and what is still open.
