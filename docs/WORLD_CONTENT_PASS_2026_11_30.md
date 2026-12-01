# Northern world content pass — 2026-11-30

## Implemented

- Word grids 3–5 are registered in the content catalog and placed along the generated trunk: **SILENTONES**, **HIDDEN**, and **AVALON**. Each has its own persistent inventory note. The Silent Road note reads immediately; Hidden and Avalon use the existing rune cipher display until the Rune Obelisk is solved.
- A usable carved answer stone is generated beside each of those three entrances. The placement is stored with the generated board items and follows the existing inventory pickup/use flow.
- Completing Avalon exposes the board map from the Status tab. The developer Debug tab remains separately gated.
- The House of Silence is a fixed 16×16 building north of the trail destination, matching the Last Redoubt's footprint. Its exterior board entry requires Grace. The interior prototype was not changed.
- Mary's pool sits immediately south-west of the House. It opens a short one-off scene, requires the Deep Silo Discos upgrade, heals Christos, grants permanent Grace once, and records the discovery in the journal.
- A 120-tile stone road leads south from the House approach. Four Silent Ones use the supplied circular sprite and patrol the road rather than pursuing Christos. Contact before the Deep Silo upgrade is lethal; ordinary melee and ranged weapons cannot harm them. The charged Discos can damage them in existing melee combat.
- Deep Silo's successful sequence now goes from note/table to switch, then directly back to the table for pickup, then to completion. The generator turns itself off after a successful charge. The existing wrong-order surge behavior remains when power was activated with no Discos on the plate.

## Assets

The House sprite and road segment were generated with the built-in imagegen tool as transparent PNGs. The user's `sprite-silent-one.png` is the board monster image. They are bundled from `assets/images/sprites/` and preloaded at their measured dimensions.

- `assets/images/sprites/buildings/gameboard-buildings/house-of-silence.png`
- `assets/images/sprites/buildings/silent-road-segment.png`
- `assets/images/sprites/monsters/sprite-silent-one.png`

### Final imagegen prompts

**House of Silence:** Use case: stylized-concept. Asset type: transparent-background gameboard building sprite for Nightland, an overhead-oblique 2D dark fantasy exploration game. Primary request: the House of Silence, a huge ancient stone house on a low barren hill, a broad solemn rectangular facade with one open dark doorway and a few steady pale windows. Style: detailed painterly gameboard landmark matching realistic weathered stone building sprites in a bleak Night Land, charcoal blue-gray stone, restrained cold highlights, ominous but readable at small scale. Composition: isolated entire building, square canvas, three-quarter slightly elevated view, centered, generous transparent margin, footprint visually suitable for 16x16 board cells, no surrounding landscape, no people, no lettering, no border. Constraints: genuinely transparent background, single building, clear silhouette, no redoubt pyramid, no text or watermark.

**Silent Road:** Use case: stylized-concept. Asset type: repeatable vertical gameboard road segment with genuinely transparent background, 2D top-down perspective. Primary request: an ancient, long, narrow flagstone road in the Night Land, abandoned and worn by a solemn procession. Square image with road strip centered, extending uninterrupted from the exact top edge to the exact bottom edge at a constant width; left and right outside the strip fully transparent. Dark ash-gray cracked paving stones and a little dust, no characters, buildings, signs, letters, borders, or shadows outside the road. Tileable seamlessly top-to-bottom. Restrained dark fantasy painterly game art, readable on a board grid.

## Verification and remaining review

All 72 gameboard layout integration tests passed in split runs, including 50 fixed seeds and both 25-run random checks. Focused word-grid, note-display, Mary lifecycle, combat, Deep Silo, and board tests passed. TypeScript and lint passed; lint retains existing warnings. iOS, Android, and web Expo exports passed with `--max-workers 2`.

The unmodified user draft `docs/GAMEPLAY_STORY_DESIGN.md` is the only file reported by the repository-wide formatting check. The full Jest command exceeded the execution environment's per-command limit; the layout suite was run in smaller batches, and a broad run of the other suites passed each suite it reached before hitting the same limit. Visual placement and pacing still need an on-device playthrough, particularly the repeated road art, the pool's approach from the generated trail, and the dangerous Silent One crossing.
