# Family names and lineage

The player and NPCs can store a `birthSurname` alongside their current `lastName`. NPC full names use the current surname. A wedding surname choice changes only the selected spouse's current name. Divorce keeps that name. A newborn's pending naming decision can show a provisional current surname. The parental surname selected in the birth notice becomes the birth surname. Acknowledging the birth without choosing finalizes the provisional surname. Adoption keeps the candidate's name and original identity. The adoption record adds a family relationship without adding biological ancestry.

## Initial families

| Person | Birth surname | Initial displayed surname |
|---|---|---|
| Player | Selected surname | Selected surname |
| Father | Player's surname | Own birth surname |
| Mother in a two-parent household | Independently assigned family surname | Father's current surname |
| Mother in a single-parent household | Player's surname | Own birth surname |
| Paternal grandfather | Father's birth surname | Own birth surname |
| Maternal grandfather | Mother's birth surname | Own birth surname |
| Paternal or maternal grandmother | Independently assigned family surname | Own birth surname |

The dedicated seeded family naming streams reserve both grandmothers' surnames and the maternal line name so the initial branches stay distinct. Any existing single-parent or missing-grandparent slots stay empty. New NPC relatives can use an alternative given name if the full name would duplicate an existing contact or the player. A player's explicit name always takes precedence.

Automatically named descendants take their recorded father's current surname when a father is present, or the first recorded parent's current surname otherwise. This applies to siblings, half-siblings and descendants born to NPCs. Aunts and uncles use their shared family branch's birth surname when it is recorded. Cousins use their own recorded parent's surname. New in-law families prefer the spouse's known birth surname, then a recorded parent or the spouse's current surname. Generated step-parents keep their own surname, and newly introduced step-siblings carry the surname of their own recorded parent.

## Legacy saves

The save codec accepts an absent birth surname as unknown. Its repair targets the built-in grandparent IDs linked to a stock parent when their stored surname matches that parent's current surname, the signature of the prior normalization. The codec preserves records with a known birth surname, an unrecognized parent or branch, a legacy nonbinary gender with unknown lineage naming, a conflicting recorded marriage, or a current surname outside that pattern.

If a replacement is needed, the existing given name and ID remain. The deterministic replacement surname is marked `surnameRepair: "assigned-lineage"`. It is an assigned current name, so the lost birth surname stays unknown. A normal save or portable export records the result. Loading the repaired record a second time preserves it. Historical journal entries and recorded relationships retain their original text and IDs.

The relationship directory uses the parent graph to label `(Mom’s)` and `(Dad’s)`. A character profile shows **Birth surname** only when that name is known and differs from the current surname. Legacy contacts with no stored surname field use the previous last-word convention where their name format is unknown. Stock parents' legacy names retain the full surname after their single given name.

## Deterministic validation

The family naming suite compares two runs for each of 1,000 seeds. It uses 500 random profiles and 500 custom profiles with a multiword surname, a hyphen and an apostrophe.

| Check | Result |
|---|---:|
| Two-parent households | 913 |
| Mother-only households | 41 |
| Father-only households | 46 |
| Four-grandparent households | 258 |
| Households with fewer than four grandparents | 742 |
| Households with no grandparents | 15 |
| Grandparent names checked | 2,772 |
| Older siblings checked | 290 |
| Duplicate initial full names within a sampled family | 0 |

Family tests cover portable save round trips, parent-based labels, surname changes at weddings and births, and preservation of adoption identity. The isolated web lifespan fixture opens a legacy grandparent, saves on Age Up, and checks the same repaired name after reopening and reloading.

- `npm test` passed all 388 unit tests.
- `npm run typecheck`, `npm run lint`, and `npm run build:web` passed.
- `npm run test:web:avatar-game`, `npm run test:web:social`, and `npm run test:web:lifespan` passed against the production web build.
