# Activities rebuild

This document records the initial reset. The current directory also includes Doctor, described in [Doctor Activity V1](DOCTOR-ACTIVITY-V1.md).

The web Activities page is a flat, full-width directory with one active row. **Love** opens the existing `love` route with the description “Find love and meet new people” and Mortal’s rose icon. The directory uses the existing menu button, with an accessible title and description and a decorative chevron. The viewport below it is white. Back from Love returns to Activities, and Close Activities returns to the Journal.

## Catalog

| ID | Title | Description | Icon | Route | Visibility |
|---|---|---|---|---|---|
| `love` | Love | Find love and meet new people | `rose` | `love` | All ages |

`web/activityCatalog.ts` defines the typed menu entries. An optional visibility predicate can check the current life for future entries. Eligibility is still enforced by the destination and engine actions. In particular, Love stays visible for younger players and the existing age restrictions still apply to dating and intimate encounters.

## Entries paused in Activities

| Former section | Entries removed from the directory | Preserved implementation and dependencies |
|---|---|---|
| Love | Section heading | Discover, Dating Profile, My Love Life, casual encounters, consent, age gates, relationship progression and memories. Relationships also still opens Love Life. |
| Healthcare | Doctors | The Doctors screen, medical cases, coverage, appointments, reproductive care and emergencies. An active visible condition can open Doctors from a dismissible health notice. My Profile offers the same route while the player has a recorded condition. Existing clinical-care and surgery recovery links continue to work. |
| Appearance | My Appearance, Customize Appearance or Change Hairstyle, Accessories, Facial Hair, Wardrobe, Tattoo & Piercing, Appearance History | Existing editors, ownership, shop and style routes, layered portraits, and the accessory shop nested under Accessories. |
| Wellbeing | Mind & Body | Rest, exercise, routines, cinema, and the lifestyle simulation. Life Statistics still opens Wellbeing History. |
| Personal Care | Personal Hygiene, Barbershop & Salon, Skin & Hair Care, Oral Care, Beauty & Grooming, Care Routine, Plastic Surgery | Existing style and procedure screens, consultations, recovery and follow-up. Oral and other clinical-style screens retain their existing medical links. |
| Family Services | Adoption | Adoption candidates, applications, review, family records, and the existing Adoption route. Family and relationship actions remain in their original screens. |
| Social Activities | Meet a Neighbor, Join a Hobby Group, Go to Library | Neighborhood, Clubs & Communities and Library routes, discovery, memberships, NPC contacts, and first-meeting provenance. |
| Skill Training | Sports, Music, Creative, Knowledge & Learning, Practical | Existing training routes, skills and hobbies. Life Statistics still opens My Skills. |
| Finance | Loans & Debts | The existing Loans route, debt lifecycle, finances and the Assets links to banking and investments. |
| Travel | Take a Day Trip | Existing travel action, costs, eligibility and effects. Its Activities shortcut is paused. |

The removed entries have no replacement directory. Browser fixtures open preserved routes directly when they have no remaining visible navigation. Existing game data, native rendering, age rules, avatar assets, and engine actions are outside this web layout change.

## Typography and layout

Activities uses the existing bundled **DM Sans Variable**. The page title uses approximately 21 px at weight 800. Rows use a 17–18 px title, 14 px description, the shared 32–36 px icon sizing and roughly 76 px of height with 16 px side padding. The flat separators, white surface, description spacing and chevron are scoped to Activities. Hover, pressed and keyboard focus use Mortal’s existing row states.

## Registering the next feature

Review the destination’s age gates, save behavior, action effects and dependencies before registering a module. Keep the ID stable. Add one concise title and action-oriented description, choose an existing icon and route, and use a visibility rule when access is contextual. Extend the Activities browser test for the new entry and test adjacent systems that still link to the destination.

## Verification

- `npm run typecheck`, `npm run lint`, and `npm run build:web` passed. All 402 unit tests passed with `npm test`.
- `npm run test:web:activities` passed on the Vite development server and the production build at viewport widths of 320, 390 and 1280 px. It checks the single accessible Love row, white full-width layout, DM Sans loading, unbroken description, keyboard activation, back and close routes, younger-player restrictions, and unchanged save data.
- The Social and Relationship Effects suites passed with their existing dating, partner, family and interaction assertions.
- The Health and Advanced Medical suites passed, including access from an illness notification or My Profile, emergency and routine care, mandatory decisions, reload, and rendered portraits.
- Avatar Game, Personal Style, Library & Property, Skills, Wealth, and Birth also passed. Their existing behavioral assertions run through remaining navigation or isolated saves at preserved routes.
