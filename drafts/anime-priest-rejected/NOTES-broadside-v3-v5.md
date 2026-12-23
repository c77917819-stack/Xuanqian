# Anime priest (Broadside CC0) — NOT accepted for 8792

## License (unchanged)
- Source: https://broadside2037.itch.io/free-3d-anime-characters
- Author: Broadside 2037 / Vector Meldrew
- License: **CC0 1.0** (commercial + modify OK; credit not required)
- Bases tried: Virgil #43 (male), Neve #1833 (female)

## This round (v3→v5)
Attempted real clothing replace (not recolor-only):
1. Delete streetwear faces (material slots 1–2) via **bmesh** (edit-mode delete was wiping the whole mesh when shape keys exist).
2. Pose arms down + bake armature.
3. Add blue robe shell + cross-collar tubes + sleeves.
4. Add black 道巾 mesh on crown; safe texture edit (hair→black, skin soften; protect eye sprites).

## Honest judgment — do NOT ship
Still not an acceptable anime Taoist:

| Issue | Status |
|-------|--------|
| T-shirt print / streetwear silhouette | Mostly gone (clothing faces removed) |
| Arms T-pose | Fixed (arms hang down) |
| 道巾 covers face like a mask | Fixed in v5 (mouth/chin visible) |
| 道巾 wraps crown **and sides** | **Failed** — still a pot-lid / beanie on crown; temples & ears bare orange |
| Clean anime eyes/brows | **Failed** — eyes partly OK; brows/forehead still pixel fragments on shared atlas |
| Hands look like hands | **Failed** — crude orange mittens of the base |
| Robe drapes / no orange shoulder holes | **Failed** — stiff tube + strap collar; orange shoulder patches |

## Why this base cannot be cleaned up further by the same approach
- **Clothing:** can be deleted by material index (works with bmesh).
- **Hair + face + eyes:** share **one** body albedo atlas on **one** mesh. Hair is not a separate mesh. Expanding the 道巾 to hide bald orange sides either leaves gaps or again eats into the face. Aggressive atlas edits destroy eye/brow sprites (seen in earlier drafts).
- Hands are the base’s low-poly mitten topology; they do not become “real hands” by posing.

So: streetwear can be stripped; a convincing wrapped 道巾 + clean face + proper hands **cannot** be produced from this single-mesh Broadside avatar without a real remodel/resculpt of the head (or a different base that already has separate hair and a clean face).

## 8792
**Not wired.** No `?priestStyle=anime` deliverable.

## Screenshots (failed drafts)
- `v5-front.png`, `v5-bust.png`, `v5-close.png`, `v5-side.png`
- `v5-female-front.png`, `v5-female-close.png`
- Earlier rejects: `rejected2-*.png`, `v3-*.png`, `v4-*.png`

## Constraints
No commit / no push / no 8787 / no billing or data/ changes.
