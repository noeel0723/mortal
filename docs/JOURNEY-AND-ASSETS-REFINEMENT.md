# Journey and Assets refinement

## Contextual conversations

The six existing social outcomes each have ten general reactions. Thirty additional role-specific lines cover parents and children, grandparents, siblings, extended family, friends, acquaintances, classmates, educators, colleagues and supervisors, and partners. Conversations also have five conditional reactions for early childhood, existing tension, and high empathy. Topic pools account for school, employment, shared interests, family roles, and the younger participant’s age. The story distinguishes a phone call when the contact is elsewhere.

The selector combines the life seed, simulation year, contact ID, activity key, outcome and conversation topic. It looks at the latest 160 Journal entries for reactions embedded in complete stories. An unused contextual reaction takes priority, followed by unused general reactions. After the pool cycles, the most recent eligible line is excluded whenever an alternative exists. Selection uses a separate deterministic random stream. The same stored text feeds the Journal, action result, and NPC or relationship memories where those records apply.

The existing thresholds, bond weights, and diminishing returns still decide how the interaction went. Unavailable contacts use the reason supplied by the availability check. Existing connection-action stories retain their specific context for activities such as Play Together, Visit Family, and Seek Comfort.

## Life Journal

The web Journal renders one heading for each age from birth to the current attained age. Entries are grouped in their original order, and an empty year displays its heading alone. Age Up scrolls to the latest section. This is derived from the saved age and Journal, so direct reload and portable saves reproduce empty years without additional records.

## Finances

The Finances row opens a read-only dialog over Assets. Escape, the close button, and the backdrop dismiss it and restore focus to the row. The summary uses the same cents and currency formatter as the rest of Mortal.

| Row | Source |
| --- | --- |
| Name | The character’s current full name |
| Bank Balance | `estate.cash` |
| Savings | `estate.savings`, including the player’s share of joint savings |
| Investment Portfolio | `estate.portfolio` at the current valuations |
| Annual Income | Current gross salary, eligible pension, occupied rental income, individual savings interest, and bond distributions |
| Monthly Outflow | Projected annual essentials, childcare, outgoing child support, scheduled loan payments, occupied rental turnover, salary tax, and pension contributions, less the projected spouse contribution to shared bills, divided by twelve |
| Assets | `estate.liquid + estate.property + estate.vehicles`, using the current player share |
| Liabilities | `estate.liabilities`, including unpaid bills and loan balances |
| Net Worth | `estate.total`, including negative values |

The income and outflow estimates use the current year’s amounts and adult eligibility. They assume current employment and rental occupancy continue. One-off transactions, incoming family transfers, past arrears payments, and discretionary purchases are outside the projection. Existing arrears remain visible in Liabilities. A newborn has zero estimated income and outflow. The annual ledger and settlement rules still govern actual payments.

## Navigation

- **Assets → Finances** opens the summary. **Transaction History → View Detailed Finances** retains the historical breakdown, annual valuations, and access to Loans & Debts.
- **Assets → Properties → Vehicles** opens vehicle management. **Properties → Housing** contains the player’s residence, household, moving choices, owned houses, and housing ownership history.
- **Assets → Go Shopping... → Shopping** offers Vehicles and Real Estate. **Vehicles** contains the existing Cars and Motorcycles catalogs. **Real Estate** opens the existing houses catalog.
- Owned asset links return to their corresponding inventory or filtered ownership history. Catalog links return through their own category. Existing listing IDs, quotes, purchase checks, operations, and art are shared with the previous routes.
- Activities retains its flat Love-only directory.

## Browser screenshots

The screenshots use an isolated newborn save at 390 px. The same layout was checked at 320 px and 1180 px.

| Assets | Finances |
| --- | --- |
| ![Assets with Go Shopping button](journey-assets/assets-390.png) | ![Read-only Finances popup](journey-assets/finances-390.png) |

| Properties | Shopping |
| --- | --- |
| ![Properties hub with Vehicles and Housing](journey-assets/properties-390.png) | ![Shopping directory with Vehicles and Real Estate](journey-assets/shopping-390.png) |

Set `MORTAL_JOURNEY_SCREENSHOTS` to an output folder when running `npm run test:web:journey-assets` to reproduce the four views at every checked width.

## Regression checks

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Passed |
| `npm test` | 410 passed on the full rerun. A run alongside browser QA temporarily reported a missing Mature eyebrow PNG. The file was present, its isolated suite passed, and the full rerun passed without any avatar changes. |
| `npm run build:web` | Passed. Vite reported a large bundle chunk. |
| `npm run test:web:journey-assets` | Passed at 320 px, 390 px, and 1180 px. Verified two consecutive empty birthdays, subsequent events, reload, portable Journal data, dialog focus restoration, and navigation. |
| `npm run test:web:activities`, `npm run test:web:relationship-effects`, `npm run test:web:social` | Passed. The Activities directory still contains Love only. |
| `npm run test:web:library-property`, `npm run test:web:wealth`, `npm run test:web:world` | Passed. Verified purchases in all three catalogs, vehicle sale and history, banking, valuations, and offline catalog reload. |
| `npm run test:web:birth`, `npm run test:web:career` | Passed. Verified birth data and detailed finance navigation. |
| `npm run test:web:avatar-game`, `npm run test:web:portrait-rendering` | Passed against the production build. |
