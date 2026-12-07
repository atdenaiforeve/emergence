# Character sprite system

Eight original base-body character sprites for the first EMERGENCE settlement.

## Sprite format
- Each SVG sheet is 128 × 192 pixels.
- Each frame is 32 × 48 pixels.
- Four columns are animation frames; four rows are directions: south, west, east, north.
- Base bodies are deliberately separate from clothes. Do not paint outfits onto these body sheets. Future clothing belongs in independent transparent overlay assets.
- The current library supports directional idle and walking frame selection. Work, sleep, conversation, facial-expression and gesture animations are later animation sets, not claimed as complete yet.

## Characters
Four women and four men, each with distinct hair and base appearance. The character names are temporary roster labels and can be changed later.

## Use
Load `characters.js` after the document and call:
`EmergenceCharacters.draw(ctx, "inhabitant_01", "south", 0, x, y, scale)`
Use `EmergenceCharacters.frameAt("walk", elapsedMilliseconds)` to select a walking frame.
