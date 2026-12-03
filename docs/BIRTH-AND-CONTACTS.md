# Birth, first meetings, and personal balance

## Reproduction

At baseline `8e71aa0`, Random Life seed 29 generated a single father. On the third birthday, `advanceFamilyNetwork()` created Frankie Tamura (`npc-family-partner-parent-2-2029`), started an NPC union with the father, and stored the new NPC as an Acquaintance. The Relationships directory included that role immediately. The only record of the relationship was an NPC memory. The exact Alice Hollis record from the original report was unavailable for verification.

With the fix, the same NPC and union exist at age 3. Starting the following year, an active, non-separated union can produce an introduction during a visit if both NPCs live in the player’s city. Unmarried partners have a deterministic 55% chance per eligible year. An eligible married partner meets the player on the visit. The seed-29 visit happens at age 4, gives Frankie the verified origin “Through my father,” and exposes the same ID in Relationships. The existing kinship graph shows the step-parent label when the couple marries in the age-13 fixture.

## Contact provenance

| Path | When it becomes a contact | Journal and profile |
|---|---|---|
| Initial family | At birth | Names real parents and groups grandparents and older siblings. A single-parent household adds no speculative backstory. |
| Later relatives | Birth, adoption, wedding, or family visit | Uses the corresponding family entry and contextual origin. |
| Background family partner | A later local family visit during an active union | The visit records the introducer, partner and relationship status. The union and NPC history exist independently. |
| School and higher education | Class is formed on enrollment | One class introduction lists the teacher or instructor and classmates. |
| Workplace | Workplace roster is formed on hiring | One entry names the team. Existing coworker visibility thresholds still apply. |
| Neighborhood, clubs, library, hobbies | Successful interaction with a candidate | Existing action narrative and location supply the origin. Membership or candidate previews alone create no acquaintance. |
| Introductions through friends | The arranged meeting occurs | Uses the actual friend as source. Previously known contacts catch up. |
| Dating and casual encounters | Mutual match or completed encounter | The originating activity supplies the source. Declined, failed, and still-pending encounters do not add a new visible contact. |

`NpcProfile.unmet` marks stored background NPCs separately from existing NPC lifecycle dates. `firstMeeting` holds the verified year and source. Established contacts from older saves remain visible and omit verified origin fields when data is unavailable. Reads, reloads, and repeat encounters do not create or overwrite first-meeting history.

## Personal economy

New lives initialize personal bank and savings to zero, with an empty ledger and no portfolio assets. Parent salaries, savings, family support, gifts, and allowances continue through their existing paths. Older saves keep their original bank balances, including any historical birth-savings ledger entry.

## Reproduce in the browser

Run `npm run build:web`, serve the build or start the Vite development server, and run `npm run test:web:birth`. The test uses isolated browser contexts for Random Life, affluent Custom Life, and the seed-29 timeline. It checks the birth Journal, the age-3 hidden partner, the age-4 visit and profile origin, and IndexedDB reload without duplicate introductions.

## Verification

- Type checking, lint, and the production web build passed.
- The full unit suite passed 396 of 396 tests, including the 391 baseline tests and five birth and contact regression tests.
- Chromium passed Birth, Social, Lifespan, Avatar Game, Wealth, and Library & Property. The Library & Property fixture now checks the active accessory catalog and rendered PNG layers, alongside its existing property, pregnancy, adoption, and surgery assertions.
