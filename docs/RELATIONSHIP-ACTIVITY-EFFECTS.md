# Relationship activity effects

## Reproduction and measured progression

Seed 3 reaches age four with Tessa Wren as a parent and Hina Richardson as a grandparent. Each row below starts from the same age-four snapshot and uses the public action. The original connection handler changed only Trust. The existing score also responds to contact recency and shared memories, so the overall score could move by more than the Trust delta suggested. The old dialog displayed only the narrative.

| Action | Original core changes | Original score | Current core changes | Current score |
|---|---|---:|---|---:|
| Play Together | Trust +2 | 55 → 65 | Affection +4, Trust +2, Familiarity +4 | 55 → 67 |
| Visit Family | Trust +2 | 53 → 63 | Affection +4, Trust +2, Familiarity +3 | 53 → 65 |
| Ask for Help | Trust-only rule | | Affection +2, Trust +3 | 55 → 67 |
| Seek Comfort, ordinary response | Trust-only rule | | No core changes | 55 → 55 |

Alternating Play Together and Spend Time Together in this fixture reduced the first Play Together gain of +4 Affection to +3, then +1, then zero. Some Spend Time Together attempts were unavailable. Age Up restored the annual activity counter.

## Connection activity matrix

These values are the maximum positive base changes before context, diminishing returns, rounding and clamping. Multiple keys on one row share the listed values.

| Activity keys | Bond changes | Player stat changes |
|---|---|---|
| `play`, `family-time` | Affection +5, Trust +2, Familiarity +5 | Happiness +4, Stress −3 |
| `toy` | Affection +2, Familiarity +1 | Happiness +2 |
| `help` | Trust +4, Affection +2 | Stress −3 |
| `comfort` | Affection +5, Trust +4 | Happiness +3, Stress −5 |
| `permission` | Trust +3, Respect +2 | |
| `school` | Affection +1, Trust +4, Familiarity +2, Respect +2 | |
| `problems` | Trust +4, Affection +2, Familiarity +2 | Stress −3 |
| `future` | Trust +3, Respect +3, Familiarity +2 | |
| `rules`, `boundaries` | Trust +3, Respect +4, Resentment −2 | |
| `university`, `career`, `advice` | Trust +4, Respect +3 | Stress −3 |
| `funding` | Trust +3, Respect +2 | Existing cash transfer |
| `move`, `responsibility`, `independence` | Trust +3, Respect +4 | |
| `relationships` | Trust +3, Familiarity +3, Compatibility +2 | |
| `visit`, `grandchildren` | Affection +5, Trust +2, Familiarity +4 | Happiness +3 |
| `invite` | Affection +4, Trust +2, Familiarity +4 | Happiness +3 |
| `gather` | Affection +4, Trust +2, Familiarity +4 | |
| `retirement` | Respect +4, Familiarity +3 | |
| `care` | Affection +4, Trust +5, Respect +4 | |
| `appointment` | Trust +5, Respect +4 | |
| `living` | Trust +3, Respect +4, Resentment −1 | |
| `money`, `support-university` | Trust +4, Respect +3 | Existing cash transfer |
| `emotional`, `child-comfort` | Affection +4, Trust +5 | |
| `achievement` | Affection +4, Respect +4 | Happiness +2 |
| `family` | Trust +3, Respect +2, Familiarity +3 | |
| `stories` | Affection +3, Familiarity +4, Respect +3 | Happiness +2 |
| `birthday`, `wedding` | Affection +5, Trust +2, Familiarity +3 | Happiness +3 |
| `deep` | Trust +4, Familiarity +3, Compatibility +3 | |
| `secret` | Trust +5, Familiarity +2 | |
| `reminisce` | Affection +4, Familiarity +3 | Happiness +2 |
| `reconnect` | Affection +2, Trust +3, Resentment −2 | |
| `child-play` | Affection +5, Familiarity +5, Trust +2 | Happiness +4 |
| `basic-skills` | Trust +3, Respect +2, Familiarity +3 | |
| `school-event` | Affection +4, Trust +3, Familiarity +2 | |
| `ambitions` | Affection +3, Trust +4, Respect +2 | |
| `help-housing` | Trust +4, Respect +3, Familiarity +2 | |

Accepted ordinary connections can complete an activity with zero bond reward. An awkward response has no core benefit. A tense response can reduce Affection and Trust and raise Resentment according to intensity. Existing Familiarity, Compatibility and Respect are preserved during those setbacks. Availability and acceptance checks run before payments, developmental effects and positive memories. Visits before age eight require an available local caregiver, and the visit narrative identifies who accompanied the player.

Play, family time, visits and similar shared-time actions count together per NPC using the existing annual contact history. The first two equivalent attempts incur no repetition penalty. Later attempts lose 24 percentage points per prior equivalent attempt beyond the first. The existing general-contact reduction also applies after four attempts. Benefits stop at zero. Successful toy and financial-help requests are limited to once per recipient per year. Standard pocket money allows two payments from each eligible parent per year. Existing affordability and withdrawal amounts still apply.

## Activity and feedback audit

- Standard Interactions keep their positive activity-specific effects and existing academic or workplace mechanics. Failed attempts display the recorded outcome. Tense non-hostile responses use deliberate setbacks instead of multiplying every benefit by a negative value. Insults and pranks keep their existing penalties.
- Family Responsibilities, Support and Meaningful Conversations use the matrix above. Caregiver, child development, school, skill, grief, and finance effects still use their existing handlers.
- Parenting, gifts, friendship decisions, ordinary conversations, relationship care and romantic activities retain their specialized formulas. Relationship results supplement existing Trust, hobby, Appreciation, and Date Quality meters when applicable. Planned, administrative and relationship-ending actions retain their existing consequences. Intimacy keeps its separate consent and enjoyment feedback.
- Spend Time with All records an individual result for each contact, with group results expandable in the same dialog.
- Archive and Restore affect the directory. Mark Close and Keep Distance affect subjective perspective. Ending a friendship follows the existing closure rules. Remembrance can ease the player's grief without granting a mutual bond reward.

The optional notice data retains the actual score before and after, each bond dimension that changed, and the matching Journal entry. The web dialog reuses the existing meter and displays the actual Journal stat and cash changes. Old notices still use their original format. Decoding validates contact IDs and bounds without requiring a save migration or rewriting past notices.

## Verification

- Type checking, lint and the web production build passed.
- The full unit suite passed 402 of 402 tests, including all 396 baseline cases and six new tests.
- The dedicated browser test ages the player from three to four, plays with a parent and visits a grandparent, then checks the result meter, bond and player changes, matching Journal entry, current profile score and reload.
- The Social, Birth, Wealth, and Library & Property Chromium suites passed. They cover gifts, romantic outings, custody and parenting, newborn creation, personal banking, pregnancy, adoption, and persistence.
