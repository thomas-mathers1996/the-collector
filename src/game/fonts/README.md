# Fonts

**Pixel Operator** by Jayvee Enaguas (HarvettFox96), version of 2018-10-04, released under
Creative Commons Zero 1.0 (public domain dedication; see `LICENSE.txt`). Downloaded on
2026-12-04 from the author's DaFont listing (https://www.dafont.com/pixel-operator.font); the
author's own repository (notabug.org/HarvettFox96/ttf-pixeloperator) is no longer online.

Only four files of the family are used:

| File | Family name in the game | Pixel grid |
| --- | --- | --- |
| `PixelOperator.ttf`, `PixelOperator-Bold.ttf` | `PixelOperator` (400, 700) | one font pixel per 1 px at 16 px; capitals 9 px, lowercase 7 px |
| `PixelOperator8.ttf`, `PixelOperator8-Bold.ttf` | `PixelOperator8` (400, 700) | one font pixel per 1 px at 8 px; capitals 7 px, lowercase 5 px |

Both are drawn only at whole multiples of their grid (`src/game/ui/text.ts`), as STYLE_GUIDE.md §6.6 asks.
