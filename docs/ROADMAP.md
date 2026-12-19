# Mortal roadmap

## Lifespan avatar sequence

1. Adult Avatar System
2. Age Progression Architecture
3. Teen Facial System
4. Shared Hairstyle System
5. Teen Basic Outfit System
6. Teen Gameplay Activation
7. Child Avatar Foundation and Technical Validation
8. Infant Avatar Foundation and Technical Validation
9. Mature Avatar Foundation
10. Elder Avatar Foundation
11. Cross-age Appearance Compatibility, Shared Wardrobe and Accessories
12. NPC Appearance Generation V2
13. Genetic Inheritance System
14. Complete Lifespan Integration, Production Activation, and Optimization
15. Full Development Save Reset
16. Fresh World and Gameplay Testing

Phase 9 added cross-age catalog queries. Phase 10 applied them to fresh NPC styling, and Phase 11 added deterministic inheritance from recorded biological parents. Phase 12 enables modular web rendering for supported appearances on all twelve anatomical templates. Its release audit records the asset inventory, fallback behavior, transition, offline and performance checks. The separate development save reset requires explicit authorization for the intended development storage and precedes fresh-world testing. [Lifespan production release](../assets/avatars/LIFESPAN-PRODUCTION-RELEASE.md) · [Genetic inheritance audit](../assets/avatars/GENETIC-INHERITANCE-AUDIT.md) · [NPC Appearance V2 audit](../assets/avatars/NPC-APPEARANCE-V2-AUDIT.md) · [Cross-age audit](../assets/avatars/CROSS-AGE-COMPATIBILITY-AUDIT.md)

Phase 12.1 restricts new web selections and purchases to compatible artwork and retains legacy fallback. Phase 13 provides backup, verification, reset, and restoration for the explicitly selected Vite origin. Phase 14 starts after the owner verifies an empty Saved Lives list. [Catalog cleanup audit](../assets/avatars/FINAL-CATALOG-CLEANUP-AUDIT.md) · [Development save reset](DEVELOPMENT-SAVE-RESET.md)

## Phase 1 · Playable core

The application includes random and custom lives, a persistent journal, age progression, 50 contextual event templates, mandatory decisions and delayed consequences, and local save slots. Basic school, family, activities, bank, milestones, and the life summary connect to the same simulation state.

## Phase 2.1 · Advanced education

Implemented school performance and graduation, higher and vocational education, adult reentry, scholarships and tuition, academic records, and extended peer relationships. Browser and native clients share one simulation and migrate existing version 1 lives on load.

Validation covered 29 engine and SQLite tests, 2,000 seeded lives across all four graduation plans, and a browser scenario from an IndexedDB version 1 save through university graduation. The simulator checked ledger reconciliation, funding holds, and qualification dates for vocational, undergraduate, and postgraduate study.

## Phase 2.2 · Career and employment

Version 0.2.2 adds the job market, qualification-based hiring, part-time work during study, performance reviews, promotions, retirement, workplace relationships, and categorized finances with arrears. Schools and campus still run through the existing progression.

Validation passed with 44 automated tests, 2,000 seeded lives, and both education and career browser scenarios. The simulation reconciled 92,540 salaried years and exercised promotions, dismissals, and retirement. Android and iOS production bundles exported successfully. Physical-device testing remains pending.

## Phase 2.3 · Love, family, and independent NPC life

Version 0.2.3 introduced adult dating, friendship tiers, engagement, marriage, divorce, adoption, child development, family records, and NPC-led decisions. The consistency patch below describes the current limits and family outcomes.

Validation passed with 68 automated tests and five browser scenarios, including the social flow from a V6 save at 320 and 390 pixels. The 2,000-life simulation exercised 973 weddings, 1,853 children including 1,031 adoptions, and 47 divorces. Web, Android, and iOS production bundles built successfully. Expo dependency checking ran in offline mode.

## Phase 2.4 · Personal growth, skills, and lifestyle

Version 0.2.4 adds individual skill progression, talent discovery, amateur competitions, creative showcases, hobbies, and lifestyle choices. School, employment, relationships, and parenting can develop or use those skills. Save format 8 migrates older lives with an empty skill history. Professional leagues and entertainment industries remain part of future phases.

The 2,000-life simulation reached 91,503 salaried years and 1,402 promotions. The table reports each life’s highest proficiency, age at first Elite skill among those who reached it, and lifetime skill expenses in integer cents. Expenses include competition fees and children’s lessons. Employment and promotion columns count lives, so they can be compared with each strategy’s sample size.

| Strategy | Lives | Peak proficiency (P10 / P50 / P90) | Elite reached | Median age at Elite | Expenses (P10 / P50 / P90, cents) | Employed | Promoted |
| --- | ---: | --- | ---: | ---: | --- | ---: | ---: |
| Incidental development | 333 | 65 / 65 / 65 | 0 | — | 0 / 0 / 9,000 | 313 | 227 |
| Recreational | 334 | 80 / 87 / 93 | 89 | 69 | 0 / 8,100 / 9,000 | 293 | 211 |
| Sports | 334 | 100 / 100 / 100 | 334 | 16 | 450 / 4,500 / 13,200 | 307 | 198 |
| Paid learning | 333 | 100 / 100 / 100 | 333 | 20 | 100,300 / 116,450 / 136,850 | 317 | 203 |
| Career-focused | 333 | 100 / 100 / 100 | 333 | 27 | 0 / 0 / 9,000 | 304 | 207 |
| Creative | 333 | 100 / 100 / 100 | 333 | 19 | 15,600 / 20,725 / 30,650 | 300 | 211 |

## Phase 3.0 · The Living World

Version 0.3.0 adds deterministic economic cycles, markets for ten industries and three cities, employer conditions, and fictional news. Save version 9 adds annual national history and keeps legacy offers, contracts, wealth, assets, and skill records. Company accounting, mortgages, and investments remain future work.

### Skill balancing

Both runs used the same 2,000 seeds and existing training strategies. The second applies a steeper curve above 55 with benefits for varied methods and recent public events. Practice remains free. Course, coaching, and activity fees kept their nominal prices. The isolated balancing runs had identical employment and promotion counts for each strategy.

| Strategy | Elite before → after | Peak P10/P50/P90 before → after | First Elite age P10/P50/P90 before → after | Training expense P10/P50/P90, cents | Employed / promoted |
| --- | --- | --- | --- | --- | --- |
| Incidental | 0 → 0 of 333 | 65/65/65 → 65/65/65 | — | 0/0/9,000 | 313/227 |
| Recreational | 89 → 0 of 334 | 80/87/93 → 72/76/79 | 60/69/74 → — | 0/8,100/9,000 | 293/211 |
| Sports | 334 → 288 of 334 | 100/100/100 → 89/92/94 | 15/16/18 → 29/34/41 | 450/4,500/13,200 | 307/198 |
| Paid learning | 333 → 312 of 333 | 100/100/100 → 90/92/93 | 18/20/23 → 35/41/48 | 100,300/116,450/136,850 | 317/203 |
| Career-focused | 333 → 174 of 333 | 100/100/100 → 86/90/93 | 20/27/37 → 44/54/64 | 0/0/9,000 | 304/207 |
| Creative | 333 → 333 of 333 | 100/100/100 → 93/94/96 | 17/19/22 → 33/40/49 | 15,600/20,725/30,650 | 300/211 |

Aptitude groups use each life’s highest-performing skill, so group membership can change when another skill becomes their best. Higher aptitude is associated with earlier Elite attainment, while lower aptitude still reaches it with sustained effort. Peak medians moved from 100 to 89 in the low group, 91 in the middle group, and 92 in the high group.

| Peak skill aptitude | Elite before → after | Median first Elite age before → after | Median training expense, cents, before → after | Employed / promoted before → after |
| --- | --- | --- | --- | --- |
| Under 45 | 374/547 → 257/544 | 22 → 45 | 7,200 → 7,200 | 511/359 → 508/356 |
| 45–72 | 667/977 → 544/978 | 20 → 40 | 5,425 → 5,425 | 889/603 → 890/604 |
| 73 and above | 381/476 → 306/478 | 18 → 35 | 6,000 → 5,425 | 434/295 → 436/297 |

### Economy validation

A separate 2,000-life run with the world system enabled recorded 91,684 salaried years, 34 relocations, 1,508 promotions, and 443 economic redundancies. The table compares median world indicators and individual outcomes. Working-age observations include people intentionally out of work or studying. Salaries and arrears are grouped with the conditions when they accrued. Reviews and layoffs use the following year’s conditions.

| Regime | Years observed | Growth | Inflation | Unemployment | Adult years without work | Annual salary median, cents | Review median | Promotions | Redundancies |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Expansion | 52,743 | 1.46% | 1.76% | 5.93% | 2,635/30,601 | 122,624 | 97 | 511 | 0 |
| Boom | 19,181 | 3.53% | 2.69% | 4.17% | 985/11,045 | 124,959 | 97 | 205 | 0 |
| Stagnation | 30,366 | 0.41% | 1.64% | 7.07% | 1,523/17,764 | 121,027 | 98 | 287 | 0 |
| Recession | 29,944 | −1.89% | 1.14% | 9.17% | 1,512/17,735 | 119,305 | 97 | 249 | 301 |
| Crisis | 7,860 | −3.92% | 2.07% | 12.75% | 417/4,720 | 116,649 | 97 | 57 | 142 |
| Recovery | 18,939 | 1.25% | 1.30% | 7.79% | 960/11,469 | 120,092 | 97 | 199 | 0 |

| Lifetime or world metric | P10 | P50 | P90 |
| --- | ---: | ---: | ---: |
| Annual inflation | 0.62% | 1.67% | 3.08% |
| National unemployment | 4.60% | 6.82% | 10.03% |
| Consumer price index | 115.16 | 199.14 | 250.00 |
| Annual growth | −2.37% | 0.93% | 2.91% |
| Consecutive years without work | 1 | 1 | 47 |
| Lifetime gross salary, cents | 2,815,468 | 5,393,271 | 11,110,214 |
| Final savings, cents | 0 | 1,582,524 | 6,017,669 |
| Final arrears, cents | 0 | 0 | 1,087,825 |
| Direct job changes | 0 | 1 | 1 |

The price index reached its 250 ceiling in the upper part of the distribution. The longest periods without work include a strategy that abstains from employment for the full working-age span. A total of 377 lives ended with arrears.

## Phase 3.1 · Wealth, banking, and asset management

Version 0.3.1 adds an estate overview, savings, fixed-rate personal loans, asset management, rental income, a pension, and four fictional funds. Save version 10 keeps earlier holdings and acquisition data, assigns stable asset IDs, and tracks new financial history from the first applicable turn. Players can export and import local JSON saves. Home and vehicle financing will require a complete collateral and default lifecycle.

### Financial balance and performance

The headless run follows 2,000 seeded lives across eight financial strategies with different jobs, education, and family outcomes. The runner checks yearly cash changes and lifetime ledger reconciliation. Results describe the simulated choices and seed mix.

| Outcome | P10 | P50 | P90 |
| --- | ---: | ---: | ---: |
| Final net worth | −$6,654.60 | $28,218.69 | $73,597.18 |
| Final savings deposits | $0.00 | $0.00 | $56,353.06 |
| Final liabilities | $0.00 | $0.00 | $6,629.43 |
| Net investment result among investors | $815.41 | $1,829.24 | $2,803.49 |
| Lifetime pension among recipients | $3,345.09 | $8,330.25 | $15,772.23 |
| Age Up at age 50 or later | 0.15 ms | 0.51 ms | 1.03 ms |
| Final save size | 170,281 B | 226,582 B | 281,199 B |
| Final save serialization | 1.43 ms | 2.73 ms | 5.66 ms |

Of the 2,000 lives, 538 ended with a home (26.9%) and 498 with at least one vehicle (24.9%). Banks approved 1,554 of 2,003 applications, declined 449, and recorded six defaults. Of 410 investors, three ended with a loss. A total of 1,406 lives received a pension and 297 ended with unpaid living bills. Cash and estate checks passed for all lives.

Median final net worth ranged from $18,271.14 for long-term renters to $44,570.56 for mixed households. The long-term saver, fund investor, homeowner, and property investor groups all had positive medians. Wealth results also reflect each group's employment and family patterns.

The pre-update run took about 73 seconds. The Phase 3.1 run took 278.3 seconds while browser and native verification were running. It also executes additional financial strategies and assertions. Node timings measure engine turns and serialization.

The same age-84 sample life with seed 82 and no optional actions grew from 78,945 to 91,695 bytes when annual financial snapshots were added. In a single local Node probe, median Age Up from age 50 was 0.43 ms before the update and 0.84 ms after. Mean serialization across 500 runs was 0.61 ms before and 1.17 ms after. These timings vary with local load.

The consumer price index had a median of 199.05 and reached its ceiling of 250 at P90. Cost growth flattens in long lives near that ceiling. Raising it would expand essential bills and purchase prices beyond the tested currency scale while salaries only partially follow inflation. The market salary factor stays within 0.80–1.85 to keep job bands within the existing economy. These decisions preserve the recorded nominal amounts for contracts and assets.

## v0.3.2 · Relationship Overhaul

Relationship progression and agreements now drive conflict, discovery, and repair. Version 11 keeps the existing social history and starts tracking agreements, concerns, and milestones from this release. Browser and native share the same NPC decisions.

The simulation focuses on the player’s relationships. Trade-offs include capped memories and the latest conflict episode per category. Visits are modeled for one contact for the current calendar year. Native production export verifies bundling. Device behavior is tracked separately.

### Relationship simulation

The runner completed 2,000 seeded lives with 250 lives per strategy. Satisfaction is sampled from active relationships during the simulated years. Duration uses the relationship records retained at the end of each life. Conflict counts use the latest retained episode per category, and a life can contribute multiple breakups.

| Strategy | Median duration | Median annual satisfaction | Lives with a marriage | Resolved / retained conflicts | Recorded endings |
| --- | ---: | ---: | ---: | ---: | --- |
| Healthy | 58 years | 67/100 | 89.6% | 173 / 301 | 1 neglect |
| Neglectful | 6 years | 34/100 | 0% | 0 / 1,003 | 1,003 neglect, 1 death |
| Conflict-heavy | 3 years | 10/100 | 0% | 6 / 563 | 261 conflict, 15 neglect |
| Single | — | — | 0% | 0 / 0 | — |
| Married | 59 years | 63/100 | 94.8% | 150 / 295 | 13 neglect |
| Divorced | 20 years | 55/100 | 99.6% | 136 / 338 | 239 player, 3 conflict, 7 neglect |
| Non-exclusive | 31 years | 46/100 | 0% | 1 / 891 | 405 neglect |
| Broken agreement | 7 years | 37/100 | 0% | 2 / 3,425 | 1,114 betrayal, 643 neglect |

In the non-exclusive strategy, 238 lives maintained more than one mutually non-exclusive relationship at the same time. That strategy focused on periodic calls and left many concerns unresolved. The broken-agreement strategy deliberately broke exclusive agreements and varied the response to discovery. The results describe these programmed choices. Player enjoyment remains a question for playtesting.

## Final relationship consistency patch

The Living NPC engine now retains marriages that ended in divorce or bereavement alongside later relationships. The family can include multiple older siblings, both branches of grandparents, both in-laws, and several children of an adult sibling or child. Custody adjusts when separated parents move apart, and repeatable milestones have their own dated history. Guidance influences school performance or confidence while family members remain free to make their own decisions.

The 2,000-life simulation checks reciprocal active partnerships, capacity, ancestry, and ledger integrity. It reports family outcomes, Age Up timing, save sizes, and how long each NPC tier waits for detailed updates. Physical-device playtesting remains separate from browser tests and native export.

In the final run, 659 lives had four grandparents. NPCs recorded 14,374 marriages, including 1,717 remarriages, and 4,286 divorces. Late Age Up took 1.28 ms at the median and 3.29 ms at the 90th percentile. End-of-life saves measured 340 KiB and 479 KiB at those percentiles. The longest waits for a detailed update were two years for core contacts, five for established contacts, and 23 for peripheral contacts. The benchmark measures this workstation’s engine runtime.

## v0.3.3 – v0.4.0 · Global World, Sports Careers, Generational Legacy & Audio

- **Global World, Travel & International Migration:** Expanded from Veyra to 11 countries and 53 cities with national policies, passports, domestic/international vacations with country flags, visas, residency, credential recognition, and citizenship.
- **Pets & Veterinary Care:** Added pet adoption/stores, training, interactions, household ownership, relocation rules, and veterinary medicine.
- **Crime, Justice, Prison & Living Law:** Added criminal cases, civil disputes, victim incidents, custodial prison life, parole, and NPC legal events.
- **Professional Sports Careers (Football & Basketball):** Completed Phases 1–5 for both Football and Basketball including youth/academy pathways, drafts/scouting, leagues, transfers/trades, playoffs/cups, national teams, injuries, team relationships, and career legacy.
- **Expanded Real Estate, Vehicles & Asset Gifting:** Expanded to 40 vehicles and 21 economy-calibrated homes, folder-based lifespan hairstyles, unified outcome/decision popups, and NPC asset gifting.
- **Phase 5 · Generational Legacy (v0.4.0):** Added **Will & Testament** (equal split, sole heir, charity), progressive estate settlement, **Continue as Child / Grandchild** with lineage/genetics/asset inheritance across unlimited generations (including post-2100 timelines), dynasty history, and codec validation (`legacyCodec.ts`).
- **Fame & Entertainment:** Added Music Artist, Film & TV Actor, and Content Creator careers (age 16+) with BitLife-style Fame, Public Image, Audience Hype, and Scandal Heat meters, record labels, charts/certifications, tours, auditions/agencies, viral drops, sponsorships, celebrity PR, annual royalties/awards, and `fameCodec.ts`.
- **Business & Entrepreneurship (CEO):** Added full company lifecycle across all 10 industries (startup capital calibrated to city economy, staffing & pay, pricing & marketing, R&D/culture/PR investments, treasury & dividends, annual P&L tied to national economic regimes, IPO, buyout exits, equity valuation in net worth, family-business inheritance in Generational Legacy, and `businessCodec.ts`).
- **Minimalist Audio / SFX (v0.4.0):** Added offline Web Audio synthesized sound cues for gameplay actions with a persistent Mute/Unmute toggle in Settings and the top header.

## Future expansions · Next updates

- **Specialized careers:** Politics, plus additional individual pro sports (`Tennis`, `Combat Sports`, `Volleyball`, `Swimming`, `Athletics`).
- **Wealth & financing expansion:** Mortgages & vehicle loans with collateral/default lifecycles, expanded stock/real-estate investment instruments.
- **Quality & release readiness:** Expanded automated test coverage for newer subsystems, native Expo UI parity with web features, multi-language localization (starting with Indonesian), and release preparation.
