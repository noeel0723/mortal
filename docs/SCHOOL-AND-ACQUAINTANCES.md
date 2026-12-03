# School and Acquaintances on web

## School

The School page opens with the current institution, school stage, and one grades indicator. The flat School Actions menu links to Class, Faculty, School Nurse, Study Harder, Visit Library, Change Schools, and Extracurricular Activities. Drop Out appears from age 16. Institution Details still links to Academic Records. Prepare for Exams and Socialize with Classmates are hidden on the School page. Higher education keeps its existing program controls.

Change Schools offers the local public and community campuses and allows one transfer per school year. The transfer keeps enrollment progress and grades, ends the current club membership, and uses the existing roster generator with a campus-specific cohort ID. Returning to an earlier campus in the same stage reuses its roster. Previously met contacts and histories keep their IDs. The School Nurse page summarizes current health and opens the existing Doctors flow if care is needed.

Class and Faculty render the same portrait component and face framing used in Relationships. The school rows use a 52 px square, up from about 38 px, and Relationships still uses 56 px. Class and Faculty open the existing character profiles.

## Acquaintances

The web Relationships directory links to School, University, Work, Neighborhood, Community / Clubs, or Other when those sources have contacts. Each acquaintance has one catalog source, derived from the existing school or employer association and first-meeting provenance. Search and sorting carry between the hub and the source list. Profiles return to their source list. Earlier school or work contacts keep their records and existing interaction eligibility.

Classmates and coworkers start with their saved friendship flag off. Current coworkers are visible in the web Work catalog before they qualify for the existing Become Friends action. A successful explicit offer moves a contact into Friends. Repeated positive contact can also promote a willing acquaintance after meaningful interactions in separate years and sufficient trust, familiarity, and willingness. The automatic promotion preserves the action’s original effects. Both paths preserve the original contact ID, first meeting, and relationship memories.

## Extracurricular Activities

Primary school offers Art, Music, Science, and Swimming. Secondary school adds Drama, Debate, Basketball, and Football. High school adds Student Council. Basketball and Football use deterministic tryouts based on health and discipline, with one attempt per sport each school year. The player can join one activity at a time and leave from its detail page.

Membership is saved on the existing enrollment as an optional field. A transfer, graduation, or withdrawal ends it. Joining and leaving are narrated in the Journal. A year of regular attendance can give one point in the club’s associated attribute and a small happiness boost. Joining may introduce a peer as a School acquaintance when the contact roster has room. Rejoining the same club in the same cohort reuses that peer.

## Browser previews

Captured at 390 px after the portrait layers finished loading. The same flows were checked at 320 px and 1180 px.

- [School](school-experience/school-390.png)
- [Class](school-experience/class-390.png)
- [Acquaintances hub](school-experience/acquaintances-390.png) and [School contacts](school-experience/school-acquaintances-390.png)
- [Extracurricular Activities](school-experience/extracurriculars-390.png)

Set `MORTAL_SCHOOL_SCREENSHOTS` when running `npm run test:web:school-experience` to capture the same screens at all three widths.

## Validation

- `npm run typecheck`, `npm run lint`, and `npm run build:web` passed.
- `npm test` passed all 415 unit tests, including five focused tests for source catalogs, friendship, enrollment, and clubs.
- `test:web:school-experience`, `test:web:education`, and `test:web:career` passed. Coverage includes the portrait size ratio, class and faculty profiles, school care, transfers, club membership, Work and School catalogs, friendship promotion, and legacy IndexedDB saves.
- `test:web:social`, `test:web:relationship-effects`, `test:web:library-property`, and `test:web:birth` passed. Existing NPC profiles and first-meeting records remain accessible through their catalog.
- `test:web:avatar-game`, `test:web:teen-activation`, and `test:web:activities` passed.
