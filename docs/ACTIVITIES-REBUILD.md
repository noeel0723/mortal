# Activities rebuild

The web Activities page is a flat, full-width directory. Its rows use an accessible title and description and a decorative chevron. Back from a destination returns to Activities, and Close Activities returns to the Journal.

## Catalog

| ID | Title | Description | Icon | Route | Visibility |
|---|---|---|---|---|---|
| `accessories` | Accessories | Change what you wear | `hat` | `accessories` | All ages |
| `adoption` | Adoption | Meet children available for adoption | `adoption` | `adoption` | All ages |
| `doctor` | Doctor | Seek medical care. | `medical` | `doctor` | All ages |
| `fertility` | Fertility | Visit a fertility clinic | `dna` | `fertility` | All ages |
| `identity` | Identity | Define your identity | `person` | `identity` | All ages |
| `love` | Love | Find love and meet new people | `rose` | `love` | All ages |
| `mind-body` | Mind & Body | Make time for your wellbeing | `meditation` | `mind-body` | All ages |
| `nightlife` | Nightlife | Go out after dark | `nightlife` | `nightlife` | All ages |
| `plastic-surgery` | Plastic Surgery | Consult a cosmetic surgeon | `surgery` | `plastic-surgery` | All ages |
| `salon-spa` | Salon & Spa | Book grooming and spa services | `massage` | `salon-spa` | All ages |

`web/activityCatalog.ts` defines the typed menu entries. An optional visibility predicate can check the current life for future entries. Eligibility is still enforced by the destination and engine actions. In particular, Love stays visible for younger players and the existing age restrictions still apply to dating and intimate encounters.

Identity offers Gender, Name Change and Sexuality. The selected gender is listed on My Profile and used for dating. Straight and Gay use the current gender to find opposite- or same-gender candidates, and Bisexual allows candidates of either supported gender on web. The Dating App provides optional age and net-worth filters for each search. New dating actions require no player relationship goal. Existing relationships and family records survive identity edits, and legacy Dating Profile links open Love.

Accessories offers Eyewear, Headwear and Outfit. Eyewear and Headwear preview and save the selected slot. The Accessory Shop handles purchases and owned accessories. Outfit opens the existing wardrobe, including basic outfit changes and owned clothing. The Optometrist still links directly to the Eyewear editor for prescription frames.

Adoption lists five candidates per city and year before placements, with portraits, ages and behavior. Candidate IDs include the application city and year. Child profiles show a family background from a catalog of 30, the placement fee and the current eligibility. Adults qualify through a current job or a rented or occupied owned home, subject to the existing placement checks. Adopt records the selected child in the same year. Saved applications retain their original city, review date, candidate ID and appearance snapshot. The review can resolve original IDs from before the city namespace, and placed children keep their existing IDs.

Mind & Body offers Walk, Meditate, Library and Gym. Walk lets players choose an Easy, Steady or Brisk pace and a duration of 15, 30, 45 or 60 minutes. Age and health can restrict the available combinations. Configured walks share the annual walk limit. Meditate uses the existing stress-relief action. Library opens the public library and its book catalog. Gym opens the existing membership and workout options. The broader wellness controls are under Life Statistics → Wellbeing & Routines.

### Nightlife V1

| Outing | Age | Base price before local adjustments | Effects |
|---|---|---|---|
| Go to a Bar | 18+ | $18 | Happiness and stress relief, with a chance to meet someone or lose Health and Energy after drinking. |
| Club Night | 18+ | $48 | Higher chances to meet people and build Charisma, with optional flirting and a higher chance of intoxication. |
| House Party | 18+ | $26 | A known host or an open party can lead to a shared experience, a new contact or social conflict. |
| Late Night Hangout | 13+ | $9 | Quiet time alone or with a friend or partner. Context and repeated contact determine whether the bond grows, stays steady or worsens. |
| Afterparty | 18+ | $22 | A successful sober bar, club or house-party outing can open an invitation. Existing consent and protection choices still determine the encounter. |

The first four outings use the existing limit of two per year, and Afterparty can be used once per year. Closing a result, navigating and reloading preserve an eligible Afterparty opportunity. Another completed gameplay action or Age Up expires it. Old availability markers without a current qualifying outing expire. An already pending invitation still follows the existing decision flow.

Shared campus and workplace contacts can meet for institutional interactions. Recreational outings require a shared city of residence or an explicitly arranged, current visit. Players can arrange a visit to an eligible contact from their interaction menu. Nightlife introductions appear in Relationships → Acquaintances → Nightlife with their first-meeting source. Friendship still uses its existing progression.

After drinking, Rest or Age Up restores the actual amount of Nightlife Energy loss that remains. A recovery consumes the corresponding amount once. Legacy saves recover the amount supported by their current-age Journal entries. A legacy marker without a recorded loss leaves Energy as saved.

Salon & Spa offers Barber, Dye Job, Massage, Nail Salon, Tanning Salon and Waxing Salon. Each opens a service-specific dialog with options, the current local price and a booking button. Barber and Dye Job show an avatar preview. Massage reduces Stress. Spray tanning and waxing affect Looks and record the service in the existing salon history.

Fertility offers Donate Sperm, IVF, Surrogate and Vasectomy. Each appointment shows the local price or clinic payment and any eligibility issue. IVF uses the existing pregnancy flow for the player and a willing partner. Surrogacy uses the same birth flow with the player as the sole intended parent. Vasectomy is saved in the clinic record and prevents future natural conception through the player.

Plastic Surgery lists eight procedures. Each eligible procedure opens the shared consultation dialog with its surgeon choices, reputation and price. Booking, outcomes and follow-up reuse Cosmetic Recovery. A successful, completed enlargement can add a private reaction based on the NPC’s stable preference. Gender Reassignment records the surgery and its recovery outcome, with gender identity managed under Identity.

## Entries paused by the initial reset

| Former section | Entries removed from the directory | Preserved implementation and dependencies |
|---|---|---|
| Love | Section heading | Discover, Dating Profile, My Love Life, casual encounters, consent, age gates, relationship progression and memories. Relationships also still opens Love Life. |
| Healthcare | Doctors | The Doctors screen, medical cases, coverage, appointments, reproductive care and emergencies. An active visible condition can open Doctors from a dismissible health notice. My Profile offers the same route while the player has a recorded condition. Existing clinical-care and surgery recovery links continue to work. |
| Appearance | My Appearance, Customize Appearance or Change Hairstyle, Accessories, Facial Hair, Wardrobe, Tattoo & Piercing, Appearance History | Existing editors, ownership, shop and style routes, layered portraits, and the accessory shop nested under Accessories. |
| Wellbeing | Former grouped Mind & Body directory | Life Statistics → Wellbeing & Routines opens rest, exercise, nutrition, cinema, lifestyle management and history. |
| Personal Care | Personal Hygiene, full Barbershop & Salon directory, Skin & Hair Care, Oral Care, Beauty & Grooming, Care Routine | Existing style and procedure screens, consultations, recovery and follow-up. Salon & Spa exposes six selected services. Oral and other clinical-style screens retain their existing medical links. |
| Social Activities | Meet a Neighbor, Join a Hobby Group, Go to Library | Neighborhood, Clubs & Communities and Library routes, discovery, memberships, NPC contacts, and first-meeting provenance. |
| Skill Training | Sports, Music, Creative, Knowledge & Learning, Practical | Existing training routes, skills and hobbies. Life Statistics still opens My Skills. |
| Finance | Loans & Debts | The existing Loans route, debt lifecycle, finances and the Assets links to banking and investments. |
| Travel | Take a Day Trip | Existing travel action, costs, eligibility and effects. Its Activities shortcut is paused. |

Browser fixtures open preserved routes directly when they have no visible navigation. New entries reuse the existing game data, avatar previews and engine actions where available.

## Typography and layout

Activities uses the existing bundled **DM Sans Variable**. The page title uses approximately 21 px at weight 800. Rows use a 17–18 px title, 14 px description, the shared 32–36 px icon sizing and roughly 76 px of height with 16 px side padding. The flat separators, white surface, description spacing and chevron are scoped to Activities. Hover, pressed and keyboard focus use Mortal’s existing row states.

## Registering the next feature

Review the destination’s age gates, save behavior, action effects and dependencies before registering a module. Keep the ID stable. Add one concise title and action-oriented description, choose an existing icon and route, and use a visibility rule when access is contextual. Extend the Activities browser test for the new entry and test adjacent systems that still link to the destination.

## Initial reset verification

- `npm run typecheck`, `npm run lint`, and `npm run build:web` passed. All 402 unit tests passed with `npm test`.
- `npm run test:web:activities` passed on the Vite development server and the production build at viewport widths of 320, 390 and 1280 px. It checks the single accessible Love row, white full-width layout, DM Sans loading, unbroken description, keyboard activation, back and close routes, younger-player restrictions, and unchanged save data.
- The Social and Relationship Effects suites passed with their existing dating, partner, family and interaction assertions.
- The Health and Advanced Medical suites passed, including access from an illness notification or My Profile, emergency and routine care, mandatory decisions, reload, and rendered portraits.
- Avatar Game, Personal Style, Library & Property, Skills, Wealth, and Birth also passed. Their existing behavioral assertions run through remaining navigation or isolated saves at preserved routes.

## Mind & Body and Salon & Spa verification

- All 425 unit tests passed. These include configured walking, age and fitness restrictions, service pricing, stress relief and saved salon records.
- The production browser checks passed for Activities, Mind & Body and Salon & Spa, Health, Skills, Library & Property, Social and Personal Style. They cover navigation at 320, 390 and 1280 px, Library return links, recovery routines, PNG previews for hair services, service prices, a completed payment and reload.

## Nightlife V1 consistency verification

- Typecheck, lint and the production web build passed. All 447 unit tests passed. The focused regressions covered negative and neutral Hangouts, diminishing returns, exact Energy recovery, visit eligibility, Afterparty expiration and consent, Nightlife first-meeting provenance, and legacy adoption applications.
- The Activities, Social, Education, Career, Family Care and Relationship Effects browser suites passed against the production build. Activities verifies that Afterparty survives navigation and reload, expires after meditation, charges once, and allows the player to decline. It also verifies the Nightlife acquaintance directory.
