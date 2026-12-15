---
name: tom-pc
description: Work on Tom's Windows PC checkout (D:\Projects\The Collector) through folder access or Remote Control. Use for previews, PixelLab generation, art source files, or pushes the cloud cannot do.
---

# Working on Tom's PC

## Facts

- The checkout is `D:\Projects\The Collector`, on Windows (Node 24). npm scripts must work there: no bash-only syntax.
- It is shared by every thread. Only the thread that owns the branch checked out there commits on it. Other threads only run or preview the game.
- The PixelLab MCP and the art sources (`art/player/`, raw generations) exist only on the PC.
- Dev servers: 5173 serves main, 5174 has been used for the room branch preview.

## Which tool

- **Read or copy files:** folder access (`device_list_dir`, `device_stage_files`, `device_commit_files`). Diff a device file against yours before overwriting it: other threads may have left uncommitted changes there.
- **Run commands, PixelLab, git:** a Remote Control session (`start_remote_control` with the listed folder and clear instructions, including the exact patch or steps). Folder tools are off while it runs.
- Remote Control git commits and pushes need Tom's OK in the thread. If a push is blocked, say so and give Tom the command to run himself.

## Before finishing

- Check `git status` on the PC and say plainly what is uncommitted or unpushed.
- Copy anything Tom should see into `/mnt/project-files/<topic>/` and attach it.
