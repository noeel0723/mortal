# Doctor Activity V1

The web Activities directory contains **Doctor** and **Love**, in that order. Doctor uses the same flat, white rows, DM Sans typography and page header as Activities. Its four rows open in-place appointment dialogs. Escape or the close button returns focus to the service row. Back returns to Activities or the originating gameplay page.

## Doctor services

| Service | Description | Appointments |
| --- | --- | --- |
| Medical Doctor | Visit a doctor. | Three existing city providers for symptomatic cases. General Checkup is available to eligible players without a current general-care case or urgent or inpatient care. A selected case can expose specialist referral, dental care, rehabilitation, hospital steps or an ongoing plan. |
| Emergency Room | Receive urgent care. | Urgent illness and injury cases. Stabilization clears urgency and leaves the underlying case available for follow-up. An indicated admission is available for qualifying clinical cases. |
| Optometrist | Get your eyes examined. | Routine Eye Exam, examination for temporary eye strain or persistent vision limitation, eye specialist when indicated, prescription follow-up and prescribed frames. |
| Psychiatrist | Seek mental health support. | Counseling for stress, low mood, grief or a scheduled follow-up. Clinical mental-health cases offer psychotherapy, clinician-managed medication and plan actions subject to their own rules. |

Choose a case when more than one belongs to the selected service. Unknown diagnoses appear as symptoms. Provider rows show the quoted patient fee and reputation where available. Public and private contributions appear when the current quote includes them. The result dialog uses the committed Journal entry and associated medical record to show the provider or service, available diagnosis, actual payment, recorded stat changes and next steps. Recovery, partial improvement, unchanged symptoms, follow-up and counseling use deterministic narrative variants. Assessments, referrals and complications have their own outcome text.

## Context and preserved services

| Entry point | Care available |
| --- | --- |
| Health notice in the Journal, School Nurse and My Profile | Open Doctor and return to the originating screen. School Nurse retains its own assessment. |
| Eligible contact's relationship page | **Arrange Medical Care** limits the appointment dialog to that patient's shared cases. Treatment still checks consent, proximity, the player's age and funds. NPCs can continue arranging their own treatment using their own funds. |
| My Profile → Health Records | Review existing medical history and insurance. Premiums, deductibles, annual limits, policy status and renewal controls use the existing coverage service. |
| Medical Doctor → applicable case | Follow referral, admission, inpatient treatment, monitoring, discharge, specialist care, rehabilitation and care-plan actions. Paused plans can be resumed when eligible. |
| Medical Doctor → applicable dental case or Oral Care → Dental Care in Doctor | Dental examination or dental specialist care. |
| Optometrist or prescription result → Manage Prescription Frames | Open the existing Accessories editor. The prescription remains a prerequisite and equipped frames continue using the persisted accessory state. |
| Love → Reproductive Care | Eligible adults can access STI screening and treatment, hepatitis B vaccination and birth control. Existing reproductive eligibility still applies. |
| Pregnancy notice or My Profile → Reproductive Care | Prenatal Care for a current player pregnancy. Eligibility and the one-visit-per-pregnancy restriction remain in the existing clinic. |

Monitor Symptoms, separate cardiometabolic screening, seasonal respiratory vaccination, and blood and plasma donation are deferred from the general web directory. Their action handlers and records remain available to the simulation. Medical history remains available through My Profile. The automated routing audit exercises all 31 existing illness types through the four services.

## Billing and persistence

The same engine quotes and validates each appointment when confirmed. Basic care and advanced appointments retain their respective pricing rules. Eligible minors can use covered basic care at zero personal balance, and urgent public coverage contributes only the permitted shortfall. The ledger charges the player's net cost once. Accompanying a contact preserves the existing player-paid rule, separate from a contact's independent treatment.

When a player under 18 books their own paid appointment and their balance is too low, the clinic asks an eligible living parent to cover the full remaining clinic fee. The decision uses each parent's savings, commitments, empathy, loyalty, materialism and relationship with the player. An approval debits only that parent's savings and appears as a family contribution in the medical record. A refusal leaves the appointment, treatment and balances unchanged. Free care, public emergency coverage and automatic annual follow-ups keep their existing billing rules.

Appointment selection is local to the web screen. Existing case IDs, diagnoses, archived history, active admissions, treatment plans, insurance policies, pregnancy records and transaction entries use the same save format and migration paths.

## Browser verification

The focused browser test captures the Activities directory, Doctor directory, provider picker and treatment result at 320, 390 and 1280 px. Set `MORTAL_DOCTOR_SCREENSHOTS` to a local directory and run `npm run test:web:doctor-activity` against the local web server to reproduce the captures.

| View | Captured viewport |
| --- | --- |
| [Activities](doctor-activity/activities-390.png) | 390 px |
| [Doctor directory](doctor-activity/doctor-1280.png) | 1280 px |
| [Provider selection](doctor-activity/providers-320.png) | 320 px |
| [Treatment result](doctor-activity/result-390.png) | 390 px |

## Regression checks

- `npm run typecheck`, `npm run lint` and `npm run build:web` passed. The build still reports Vite's large-chunk warning.
- `npm test` passed all 418 tests, including the 415 baseline tests and three focused Doctor tests.
- The Activities, Doctor Activity, Health, Advanced Medical, School Experience, Social and Personal Style browser suites passed. They cover service order, focus and navigation, coverage and fees, a healthy checkup, emergency stabilization, prescription frames, clinical referrals, hospitalization, care plans and prenatal persistence.
- The Wealth, Journey Assets, Birth, Avatar Game and Relationship Effects browser suites also passed. They exercised portable saves, ledger accounting, reloads, avatar equipment and relationship results.

## Remaining limitations

- A healthy General Checkup uses the existing clinic appointment. Individual providers are offered for symptomatic general-care visits.
- Standard general-care visits use their existing public-care rules. Private insurance applies where the advanced-care quote includes it.
- A documented finding can require a later assessment, monitoring appointment or Age Up. Treatment remains subject to the underlying case rules.
