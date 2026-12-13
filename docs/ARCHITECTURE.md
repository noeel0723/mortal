# Mortal architecture

| Area | Responsibility |
| --- | --- |
| `app/` | Expo Router layouts and native screens |
| `web/` | Mobile browser screens, Vite entry point, and IndexedDB adapter |
| `src/components/` | Shared controls, character card, and stat meters |
| `src/engine/` | Pure TypeScript character creation, random generator, coursework, admissions, and turn processing |
| `src/data/` | Fictional places, names, institution and program catalog, and contextual event definitions |
| `src/database/` | SQLite schema migration, save validation, and persistence |
| `src/stores/` | Zustand's active save, mutation lock, and transient feedback |
| `src/theme/`, `src/i18n/` | Visual tokens, emoji registry, and shared English strings |

A screen dispatches a typed action to Zustand. The engine returns a new snapshot or a rule error. Zustand publishes the new snapshot after the repository commits it. Each slot stores its complete simulation payload, including the random generator state, pending decision, scheduled consequences, journal, family, academic state, and ledger. Native and Vite use the same view models in `src/educationView.ts` to display academic options and eligibility.

The browser entry point uses the same engine and Zustand store with IndexedDB. Updates check the save revision in the same read-write transaction as the write. The static web build caches its app shell through a service worker on secure origins.

The SQLite database uses `PRAGMA user_version` for storage migrations. Each life separately carries a payload version. Conditional updates use the slot revision to prevent stale writes. A malformed or unsupported save surfaces an error when opened and remains in the list until explicitly deleted. Haptics preferences are stored separately.

## NPC identity and social state

The shared lookup resolves NPC IDs across the original parent, education, employer, and library collections plus the new social roster. Only newly generated acquaintances and relatives enter the social roster. Profiles, romances, ancestry, and childcare reference those identities by ID. School and workplace roles stay attached to their original records.

Version 7 initializes missing personality and financial snapshots deterministically. Versions 1–6 retain the previous migration paths and existing journal, assets, illness references, and decisions. New timelines and family links are recorded only when gameplay creates them. The codec validates unique IDs, parent age gaps and references, active relationship consistency, and the participant for an unresolved contextual decision.

The annual loop ages each collection once. The rotating scheduler permits up to 18 detailed NPC updates, with reserves of 11 core, four established, and three peripheral contacts. Newly generated identities use 36 active slots and up to 112 stored slots. Deceased relatives and former generated family partners release active slots while their IDs, profiles, and family references stay available. Memories keep the last 12 entries per NPC and romance histories the last 30.

`npcUnions.ts` is the shared writer for independent partnerships. Each union uses the two original contact IDs and its start year. Separation records whether the couple has resumed living as partners. An ended union keeps its closure date and reason. There can be one open union per NPC and up to 128 records. When loading older saves, a recorded union takes precedence over a stale informal partner pointer. A legacy union with a deceased participant closes using the known age at death. Save version 11 accepts the added fields and retains existing ancestry and decisions.

`household.ts` reconciles dependent residence during player relocation and around annual settlement when the NPC location changes. Both parent IDs remain in `social.parents`. The custody record determines the primary household, support direction, childcare liability, and which parent can arrange or pay for a visit.

Contextual NPC events use the existing pending event ID and a saved participant ID. Scheduled and ordinary life events resolve first. At most one NPC invitation enters the decision slot once it is free. Informational notices keep their journal order and wait behind any decision.

The shared codec upgrades version 1–10 life payloads to version 11 on load for both SQLite and IndexedDB. It preserves the character, calendar, bank and ledger, journal, contact identities and friendships, RNG position, pending decision, delayed outcomes, and existing academic and career data. Version 1 initializes the old school stage and restores a diploma for a completed school stage, with earlier grades and attendance unavailable. Versions 1 and 2 acquire stable portraits. Versions 1–3 start with a neutral career and finance state. Versions 1–4 start with empty active illnesses and unread notices. Versions 1–5 start at the family residence with empty ownership and library friendships. Both storage schemas remain at version 1 because the change is confined to the payload.

Version 5 stores active illnesses by patient ID and unread notices by journal entry index. Acknowledging the oldest unread notice leaves the entry in the journal. Mandatory choices take precedence over those notices, and both clients save each response before opening the next pop-up.

The engine stores portrait choices and contact gender identity in each life payload. Older contacts get appearance data from a cosmetic seed derived from the existing life seed and contact ID. The same pixel renderer in `src/portraits/` builds 96×96 portraits from the same saved traits, gender and age on web and native. Hair and clothing use shared attachment points across age stages. Foreground hair can cover temples, earrings and eyeglass arms, and tinted lenses preserve the art underneath. Portrait changes run through normal saved turns and the cosmetic generator leaves the simulation RNG position intact.

The optional personal-care record stores the starting appearance reference, consultation, and completed or interrupted procedures. `src/engine/plasticSurgery.ts` quotes and settles elective care. Its complication case follows the existing medical pipeline. `src/personalCareView.ts` provides shared predictions, quotes, and status rows. Prescription lens selection remains separate from clinical diagnosis and from the pixels drawn for the selected frame.

The job and employer catalogs in `src/data/` define salaries, requirements, hours, and promotion paths. `src/engine/career.ts` and `finance.ts` own career and financial mutations. Vacancies use a separate seed derived from the life seed and year, while application decisions use the saved simulation RNG. `src/careerView.ts` supplies both clients with listings, statuses, summaries, and category labels. Legacy transactions retain their original fields, with known tuition and scholarship labels classified for display.

Engine and store tests use the Node test runner. Persistence tests use a real on-disk or in-memory SQLite database through a Node adapter that implements the same repository boundary as Expo SQLite. Browser smoke tests exercise the app through its real IndexedDB store.

## Catalog-first gameplay pages

Use the existing Vehicles directory and owned vehicle pages as the web reference for catalog rows, compact summaries, and details on demand.

1. Use `FlatDirectory` and `MenuRow` for browsing multiple entities or categories. Keep each row focused on the information needed to choose an entry.
2. Start an entity management page with a `PrimaryCatalog` row. Make the entire row interactive and show the existing icon or portrait, the entity name, relevant status, and a useful meter or value when available. Use `CatalogProfile` when the row opens a compact read-only profile.
3. Place the main gameplay actions immediately below the primary row. Add secondary groups and history navigation as needed. Keep eligibility, warnings, costs, and limits visible where they affect a choice.
4. Use `DetailDialog` in `details` mode for compact supporting information. Use existing view models for rows and meters. Keep a close control and allow the content to scroll. Viewing details is a presentation operation with no simulation writes.
5. Use the existing Decision popup for choosing, accepting, purchasing, or confirming an action.
6. Use the existing tap-to-dismiss Outcome popup for resolved gameplay results.
7. Keep dedicated pages for substantial records, large catalogs, complex forms, and specialized editors. A compact individual record can open in a Detail popup from its list.
8. Move small, passive information-only pages into Detail popups where practical. Preserve existing linked routes and keep the originating page, selected entity, and scroll position when opening or closing a popup.
9. Reuse shared typography, spacing, icons, controls, and focus handling. Keep rows readable at narrow widths and defer local popups to pending gameplay decisions, notices, and offers.
10. Preserve meaningful information, existing routes to gameplay actions, and the restrictions enforced by the current engine.

## Personal development

`src/data/skills.ts` defines stable skill IDs, categories, training methods, age gates, and attribute and talent associations. `src/data/skillLinks.ts` maps existing academic labels and job tags to those IDs. Both clients use `src/skillView.ts` for availability and presentation and dispatch the same actions to the shared engine.

Version 8 adds a sparse skill ledger. Untouched skills resolve from the seed at zero proficiency. Practice records aptitude, experience, dates, progress, and aggregate history. Per-skill competition records retain the last six outcomes and a lifetime award total. A child can have up to three compact interest records keyed by the existing NPC ID. Annual counters reset when the calendar advances. Seeded rolls for training, children, and competitions use separate streams so they do not advance the main event RNG.

`src/database/skillCodec.ts` validates skill progress and the original Mind & Body counters. The optional `Life.lifestyle` record, validated by `src/database/lifestyleCodec.ts`, separates long-term habits, dated achievements, gym state, and recent yearly snapshots from skills. Older version 11 saves load with no new history. The first lifestyle action creates current baseline values and Age Up records the first elapsed snapshot.

`src/engine/lifestyleProgress.ts` closes the elapsed lifestyle year using captured obligations and participation, after essential bills and mortality have been processed. It uses the elapsed world's prices for automatic membership renewals. The history keeps 32 snapshots and a separate set of up to 15 routine achievements. Nearby relevant NPC profiles follow successful ticks from the existing tiered scheduler, with up to 16 records.

### Lifetime healthcare

`src/data/medicalCatalog.ts` defines clinical conditions and city specialties. These use the existing case array and case IDs. `src/engine/advancedMedical.ts` checks action eligibility and runs visits. `src/engine/medicalProgress.ts` processes the new lifecycles inside `advanceIllnesses`, guarded by the same annual marker as basic healthcare. `src/engine/medicalFinance.ts` splits charges between patient, public care, and private insurance. This records only the patient's net outflow in the existing financial ledger.

The optional `clinical` data on a case holds its treatment plan, current hospital episode, and functional recovery. The medical timeline holds significant shared or personal milestones and a small window of routine entries. The save codec validates both without manufacturing data for older saves. Reproductive records and scheduled births stay in their existing modules.

`src/medicalView.ts` builds the same menus, case choices, and quotes for native and browser layouts. The engine revalidates the patient, eligibility, and quoted payment when a visit is confirmed. Opening a menu performs no simulation.

`src/activityView.ts`, `src/lifestyleView.ts`, and `src/socialView.ts` expose shared controls and quotes to both clients. Cinema reads `src/data/cinemaCatalog.json`, a fixed snapshot containing film identifiers, titles, and release years. The engine filters by the in-game year and calculates local prices. Opening a dialog advances its display round in UI state and confirmation records the exact film and charge.

## Living world

`src/engine/world.ts` advances a dedicated RNG stream and replaces the shared world snapshot once per year. The save keeps full national year rows, the latest industry, city, and employer conditions, and compact dated news IDs. `src/data/worldEvents.ts` defines eligibility, active effects, and fictional headlines. `src/worldView.ts` formats the same state for the browser and native clients.

`src/engine/pricing.ts` centralizes integer-cent prices and salary bands. An accepted contract or salary change retains the factor for its specific role and date. The codec checks each payment against the band that applied at the time. Legacy offers, contracts, and raises retain their original nominal bands. New assets keep city and acquisition quote indices. A migrated asset keeps its ID, year, and source, with its current city as the recorded origin and its acquisition price unknown.

The annual transaction settles payroll and bills using elapsed conditions, progresses Veyra, then uses the new world for career and NPC market decisions. The repository writes that complete turn with the existing revision check. `worldCodec.ts` validates contiguous years, index compounding, reference integrity, bounds, and news durations. Version 9 starts older lives with a neutral report at their current year and no invented news or historical prices.

## Wealth and portable saves

`wealth.ts` calculates the estate from the saved cash, deposit balance, holdings, asset quotes, loans, and arrears. `finance.ts` calls the shared banking, investment, pension, and asset engines inside the single annual settlement. `journal.ts` keeps the transaction amount in integer cash cents. Typed details link transfers, loan payments, and asset trades to their subledgers and record noncash values such as savings interest, cost basis, and the employer pension contribution. `wealthCodec.ts` validates the state and reconciles these financial records.

An owned asset has a separate ownership ID and a catalog ID. Version 10 assigns stable instance IDs to earlier records and remaps the active residence. It retains acquisition year, city, source, and the earlier acquisition price when known. New financial state starts with empty savings, loan, pension, and fund histories. Annual net worth snapshots begin with the next settled year.

`portableSave.ts` wraps a life in a separately versioned JSON envelope. Imports enforce a 4 MiB UTF-8 limit, validate both the source and migrated payload, and reconcile cash with the full ledger. The store inserts each import under a new ID. Web uses file upload and a Blob download, while native uses the document picker, a temporary cache file, and the system share sheet. Both routes use existing local repositories and serialized store actions.

## Relationship state

`relationships.ts` derives attraction and satisfaction from the existing bond and contextual indicators. The sparse relationship registry uses existing NPC IDs. It stores agreements, the latest open or resolved conflict for each category, up to four evidence records for the current incident, a bounded memory ring, first milestones, visits, and promises. Significant events can also write one of up to 32 dated episodes per contact. When an old episode is compacted, its kind retains a count and date range. Support episodes are compacted first. Ancestry and historical unions have independent records. `relationshipCodec.ts` validates the data and accepts version 11 saves with no episode fields.

Annual relationship evaluation uses elapsed personal outcomes and current locations. Contextual events use the existing pending decision slot, and relationship notices use the journal order. Hidden boundary evidence stays out of the concern view until discovery. Browser and native share the action validation and view models.
