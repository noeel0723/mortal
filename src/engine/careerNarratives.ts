import type { Job } from '../data/jobs.ts';
import type { Industry, PerformanceRating } from './careerTypes.ts';
import { pickStory, pickStoryTemplate } from './stories.ts';
import type { StoryTemplate } from './stories.ts';
import type { Life } from './types.ts';

const toTemplates = (prefix: string, lines: readonly string[]): StoryTemplate[] =>
  lines.map((text, index) => ({ id: `${prefix}.${String(index + 1).padStart(2, '0')}`, text }));

type RolePool =
  | 'software'
  | 'it-support'
  | 'data'
  | 'doctor'
  | 'dentist'
  | 'pharmacist'
  | 'veterinarian'
  | 'nurse'
  | 'medical-support'
  | 'teacher'
  | 'university'
  | 'education-support'
  | 'retail-floor'
  | 'retail-lead'
  | 'hospitality-service'
  | 'kitchen'
  | 'hospitality-lead'
  | 'design'
  | 'media'
  | 'lawyer'
  | 'legal-support'
  | 'accounting'
  | 'finance-analyst'
  | 'finance-support'
  | 'office-support'
  | 'policy'
  | 'management'
  | 'engineering'
  | 'research';

function rolePoolFor(job: Job): RolePool {
  if (job.leadership === 'Manager') {
    if (job.id === 'medical-director') return 'doctor';
    if (job.id === 'lead-counsel') return 'lawyer';
    if (job.id === 'accounting-manager') return 'accounting';
    if (job.id === 'finance-manager') return 'finance-analyst';
    if (job.id === 'store-manager') return 'retail-lead';
    return 'management';
  }
  switch (job.id) {
    case 'junior-developer': case 'software-engineer': case 'senior-software': return 'software';
    case 'it-support': case 'support-lead': return 'it-support';
    case 'data-assistant': return 'data';
    case 'doctor': case 'senior-doctor': return 'doctor';
    case 'dentist': case 'senior-dentist': return 'dentist';
    case 'pharmacist': case 'senior-pharmacist': return 'pharmacist';
    case 'veterinarian': case 'senior-veterinarian': return 'veterinarian';
    case 'registered-nurse': case 'senior-nurse': case 'charge-nurse': return 'nurse';
    case 'medical-assistant': case 'clinic-lead': return 'medical-support';
    case 'teacher': case 'senior-teacher': case 'department-head': return 'teacher';
    case 'lecturer': case 'senior-lecturer': case 'professor': return 'university';
    case 'teaching-assistant': case 'library-assistant': case 'peer-tutor': case 'behavioral-research-assistant': return 'education-support';
    case 'retail-assistant': case 'cashier': case 'weekend-cashier': return 'retail-floor';
    case 'retail-supervisor': return 'retail-lead';
    case 'barista': case 'restaurant-crew': case 'weekend-restaurant-crew': return 'hospitality-service';
    case 'cook': return 'kitchen';
    case 'restaurant-supervisor': return 'hospitality-lead';
    case 'graphic-designer': case 'senior-designer': case 'design-lead': return 'design';
    case 'communications-specialist': case 'media-assistant': case 'freelance-assistant': return 'media';
    case 'lawyer': case 'senior-lawyer': return 'lawyer';
    case 'legal-assistant': case 'legal-coordinator': return 'legal-support';
    case 'accountant': case 'senior-accountant': return 'accounting';
    case 'financial-analyst': case 'senior-analyst': return 'finance-analyst';
    case 'accounts-assistant': return 'finance-support';
    case 'policy-assistant': return 'policy';
    case 'office-assistant': case 'part-time-office-assistant': case 'records-clerk': return 'office-support';
    case 'office-coordinator': case 'administrator': return 'management';
    case 'junior-engineer': case 'senior-engineer': return 'engineering';
    case 'research-technician': return 'research';
    default: {
      const fallback: Record<Industry, RolePool> = {
        Technology: 'software',
        Healthcare: 'medical-support',
        Finance: 'finance-analyst',
        Education: 'teacher',
        Engineering: 'engineering',
        Administration: 'office-support',
        Hospitality: 'hospitality-service',
        Retail: 'retail-floor',
        Legal: 'legal-support',
        'Creative & Media': 'design',
      };
      return fallback[job.industry];
    }
  }
}

const workHarderCore: Record<RolePool, readonly string[]> = {
  software: [
    'I spent extra time tracking down a stubborn bug that had been holding up our latest release.',
    'I reviewed several pieces of code and found a simpler way to untangle a messy module.',
    'I stayed late to refactor a fragile service and tighten up our automated checks.',
    'I worked through a tricky deployment issue and documented the fix for the rest of the team.',
    'I dug into a slow database query and trimmed the response time before the next rollout.',
    'I cleaned up a backlog of edge-case tickets that had been sitting untouched for weeks.',
  ],
  'it-support': [
    'I worked through a stack of overdue support tickets and got several locked workstations back online.',
    'I stayed late tracing an intermittent network drop until every department had a stable connection.',
    'I updated our troubleshooting guides after walking half the office through the same login glitch.',
    'I replaced failing hardware before the morning rush and tested every terminal twice.',
    'I patiently guided frustrated staff through a system migration without losing a single file.',
  ],
  data: [
    'I spent extra hours cleaning inconsistent spreadsheets so the team’s quarterly tables matched.',
    'I audited a messy dataset, flagged missing records, and rebuilt the summary charts cleanly.',
    'I double-checked every formula in a reporting workbook before the analysts presented it.',
    'I organized our archive of survey entries so future queries ran without manual fixes.',
    'I caught a duplicate import early and prevented skewed figures from reaching the dashboard.',
  ],
  doctor: [
    'I took on a demanding caseload and saw several patients through a difficult stretch of care.',
    'I spent extra time reviewing patient charts and lab trends before discussing treatment plans with colleagues.',
    'I stayed past handover to check on a recovering patient whose symptoms had shifted overnight.',
    'I worked through a crowded clinic schedule while making sure every diagnosis was carefully explained.',
    'I pored over complex test results and adjusted a care plan before a setback could escalate.',
  ],
  dentist: [
    'I took extra care on a series of restorative procedures during a fully booked clinic day.',
    'I spent extra time reviewing X-rays and walking anxious patients calmly through their treatment options.',
    'I fit an urgent toothache appointment into a tight schedule and got the patient out of pain.',
    'I stayed after hours to review lab impressions and verify every fit before the next week’s visits.',
    'I worked carefully through a demanding set of appointments without rushing a single checkup.',
  ],
  pharmacist: [
    'I carefully checked a heavy queue of prescriptions and caught a potential drug interaction before dispensing.',
    'I spent extra time counseling patients on dosing schedules and side effects during a busy afternoon.',
    'I audited controlled inventory records and resolved a supplier shortage before refills were delayed.',
    'I stayed focused through a long shift verifying complex medication regimens with local prescribers.',
    'I reorganized high-turnover stock so urgent prescriptions could be filled faster and safely.',
  ],
  veterinarian: [
    'I handled a packed clinic day and stayed late monitoring a recovering pet after a delicate procedure.',
    'I spent extra time reviewing lab panels and walking worried owners through home care instructions.',
    'I worked through an unexpected run of urgent animal injuries and kept the exam rooms moving calmly.',
    'I double-checked dosing calculations for a tricky chronic case and followed up with the family afterward.',
    'I took extra care with a nervous rescue animal until the exam could be completed safely.',
  ],
  nurse: [
    'I stayed focused through an exhausting shift, keeping medications, vitals, and patient handovers on time.',
    'I spent extra time comforting an anxious patient while coordinating updates with the attending doctors.',
    'I noticed a subtle change in a patient’s chart early and escalated it before the ward got busy.',
    'I stepped in to cover an overflow room and kept every chart accurate through the end of the shift.',
    'I organized bedside supplies and streamlined our ward handover notes for the incoming crew.',
  ],
  'medical-support': [
    'I kept the exam rooms prepped and patient intake moving smoothly through an unusually crowded morning.',
    'I spent extra time double-checking patient intake records and scheduling follow-ups accurately.',
    'I stayed calm managing a backed-up waiting room and kept clinicians updated on priority arrivals.',
    'I reorganized clinical supply carts and verified appointment files ahead of the next day’s schedule.',
    'I followed up on pending test paperwork so patients weren’t left waiting for their results.',
  ],
  teacher: [
    'I stayed after class to help students who had been struggling to follow the week’s unit.',
    'I revised my lesson materials after noticing several students stumbling over the same concept.',
    'I spent the weekend writing clearer feedback on assignments so the class knew how to improve.',
    'I reworked an upcoming classroom activity to keep a restless group engaged through the final period.',
    'I met individually with quieter students to check their understanding before the next assessment.',
  ],
  university: [
    'I spent extra hours refining my lecture notes and updating seminar readings with stronger examples.',
    'I held extended office hours to walk students through their research drafts and methodology questions.',
    'I carefully marked a stack of term papers, leaving detailed comments on structure and evidence.',
    'I prepared a sharper discussion framework for a seminar that had been struggling to gain momentum.',
    'I reworked part of the syllabus mid-term to address gaps that surfaced during coursework.',
  ],
  'education-support': [
    'I spent extra time preparing study sheets and walking learners step-by-step through tricky exercises.',
    'I reorganized resource shelves and catalog entries so students could find reference material faster.',
    'I stayed late helping sort coursework materials and setting up the room for the next day’s sessions.',
    'I reviewed notes carefully and compiled clearer practice problems for learners preparing for exams.',
    'I checked in on students who fell behind and helped them catch up without feeling overwhelmed.',
  ],
  'retail-floor': [
    'I handled a hectic rush on the floor and kept the checkout queue moving without a single pricing error.',
    'I helped a steady stream of shoppers track down hard-to-find items during a packed afternoon.',
    'I stayed calm with an impatient customer and turned a tense exchange into a smooth checkout.',
    'I restocked depleted shelves ahead of the weekend crowd and tidied up the display aisles.',
    'I balanced my register to the cent after one of the busiest shifts of the season.',
  ],
  'retail-lead': [
    'I rearranged shift coverage on short notice so the store stayed staffed through a busy weekend.',
    'I stepped onto the floor during peak hours to clear a register bottleneck and back up the team.',
    'I audited stock counts, trimmed waste on slow-moving displays, and tightened our opening checklist.',
    'I smoothed over a customer escalation calmly and coached newer staff on handling returns.',
    'I stayed late preparing inventory orders ahead of a seasonal spike in foot traffic.',
  ],
  'hospitality-service': [
    'I kept orders accurate and tables smiling through a packed dinner rush without losing my rhythm.',
    'I stayed composed when a large group arrived unannounced and coordinated smoothly with the kitchen.',
    'I worked a demanding shift on my feet, dialing in orders quickly and clearing the backlog cleanly.',
    'I handled a mix-up at a busy table with grace and made sure the guests still left happy.',
    'I prepped stations ahead of the morning wave so service stayed brisk from the first ticket.',
  ],
  kitchen: [
    'I stayed locked in on the line through a relentless dinner service and kept every plate leaving on time.',
    'I came in early to sharpen prep work, organize station mise en place, and reduce ticket bottlenecks.',
    'I caught a missing ingredient before the rush and adapted the prep list without slowing the pass.',
    'I kept the grill and plating pace steady during a double-booked evening without a single send-back.',
    'I cleaned down and reorganized the cold storage after a grueling shift so the next crew started fresh.',
  ],
  'hospitality-lead': [
    'I balanced floor pacing with kitchen ticket times during a full house so guests weren’t left waiting.',
    'I covered a short-staffed shift myself and kept morale steady through the busiest hours of the night.',
    'I reviewed supplier deliveries and tightened prep schedules to cut down on end-of-night waste.',
    'I de-escalated a complaint at a crowded table and backed up the crew during clean-down.',
    'I reorganized shift rotations so newer staff paired with experienced hands on peak nights.',
  ],
  design: [
    'I refined several visual concepts until the layout, typography, and spacing felt right.',
    'I spent extra time polishing visual details and color balance after receiving client feedback.',
    'I explored a fresh compositional direction when the first draft felt too safe and stiff.',
    'I cleaned up our shared design files and component library so revisions moved twice as fast.',
    'I worked late tightening a presentation deck until every slide told a clear visual story.',
  ],
  media: [
    'I spent extra hours tightening copy and checking every detail before the campaign went out.',
    'I reworked a sluggish draft into a sharper angle that actually fit the audience brief.',
    'I stayed late coordinating assets, schedules, and final edits ahead of a tight publication window.',
    'I double-checked quotes, captions, and timelines so the release ran without last-minute scrambles.',
    'I pitched a practical backup plan when a shoot schedule slipped and kept production moving.',
  ],
  lawyer: [
    'I spent extra hours combing through case files and tightening the structure of my legal arguments.',
    'I carefully reviewed dense contract clauses before a key client meeting and flagged two hidden risks.',
    'I worked through a tangled precedent question that demanded far deeper research than expected.',
    'I stayed late preparing clear, methodical notes ahead of a high-stakes negotiation.',
    'I double-checked every filing deadline and citation so our brief went in airtight.',
  ],
  'legal-support': [
    'I spent extra time organizing discovery folders and cross-checking exhibit indexes before a deadline.',
    'I carefully proofread draft filings and verified dates, citations, and attachments line by line.',
    'I tracked down missing client paperwork and updated the case calendar ahead of the next hearing.',
    'I summarized a thick stack of correspondence so the legal team could review the key facts quickly.',
    'I audited our active matter files and cleared a backlog of routine compliance checks.',
  ],
  accounting: [
    'I combed through a stack of ledgers and tracked down several subtle reconciliation discrepancies.',
    'I spent extra time finalizing financial statements ahead of a tight reporting deadline.',
    'I audited expense entries line by line and cleaned up misclassified accounts before close.',
    'I worked through a knotty tax schedule calculation that had been holding up the quarter’s wrap-up.',
    'I rebuilt a fragile reconciliation sheet so monthly checks ran cleanly without manual patchwork.',
  ],
  'finance-analyst': [
    'I stress-tested our forecast assumptions and uncovered a cash-flow gap before leadership signed off.',
    'I spent extra hours refining a valuation model and clarifying the key sensitivities in the memo.',
    'I reconciled conflicting market figures and turned a dense dataset into a crisp briefing.',
    'I stayed late updating quarterly projections after sector benchmarks shifted unexpectedly.',
    'I reviewed historical performance trends and spotted a recurring margin leak others had missed.',
  ],
  'finance-support': [
    'I worked through a backlog of invoices and matched every receipt against the ledger cleanly.',
    'I double-checked payroll and vendor spreadsheets so no payment went out with an error.',
    'I organized archived statements and flagged two overdue accounts for timely follow-up.',
    'I verified daily transaction entries and cleared small rounding mismatches before month-end.',
    'I streamlined our filing checklist so routine billing batches took half the usual time.',
  ],
  'office-support': [
    'I cleared a backlog of filing, correspondence, and scheduling requests before the week wrapped up.',
    'I reorganized shared records so the team could pull up client histories without digging.',
    'I double-checked travel bookings, forms, and calendar invites to prevent a double-booked week.',
    'I handled an unusually busy front desk smoothly while still finishing every administrative task.',
    'I updated our contact logs and tidied up overdue paperwork that had piled up all month.',
  ],
  policy: [
    'I spent extra time cross-checking regulatory memos and summarizing key takeaways for the briefing.',
    'I reviewed public consultation notes carefully and organized recurring concerns into a clear report.',
    'I stayed late verifying citations and timeline details before a policy draft went up for review.',
    'I compared regional guidelines side by side to flag inconsistencies before implementation.',
    'I cleaned up archive references so the department’s background dossier was ready on schedule.',
  ],
  management: [
    'I helped my team untangle a bottleneck during a demanding week and reset realistic priorities.',
    'I spent the afternoon coordinating handoffs and smoothing out misunderstandings between colleagues.',
    'I reviewed our project schedule, rebalanced workloads, and kept the main deliverables on track.',
    'I stepped in to unblock an overdue approval so the team could finish their work without overtime.',
    'I checked in individually with staff to catch small roadblocks before they turned into delays.',
  ],
  engineering: [
    'I worked through a stubborn technical constraint and verified the revised tolerances on site.',
    'I spent extra time checking schematics and measurements before signing off on the next phase.',
    'I helped resolve a practical field issue that had slowed progress on the project all week.',
    'I stayed focused through a demanding stretch of inspections and documented every adjustment clearly.',
    'I double-checked load calculations and caught a specification mismatch before materials were ordered.',
  ],
  research: [
    'I spent extra time calibrating lab equipment and running repeat checks so our measurements held up.',
    'I carefully logged sample results and spotted an anomaly that saved the team from a bad run.',
    'I reorganized specimen records and cleaned up protocol notes ahead of the next round of tests.',
    'I stayed late completing a meticulous series of trials when the afternoon batch ran long.',
    'I audited our lab inventory and prepped reagents early so the next study stayed on schedule.',
  ],
};

function workHarderSuffix(life: Life, job: Job, employerName: string, colleagueName: string | undefined, stressed: boolean) {
  const pool = stressed
    ? [
        'The workload left me drained by the end of the day, though the results spoke for themselves.',
        'It was an exhausting stretch, and I felt the strain in my shoulders all evening.',
        `By the time I wrapped up at ${employerName}, I knew I needed a quieter pace afterward.`,
      ]
    : colleagueName
      ? [
          `${colleagueName} noticed the extra push and thanked me for keeping things moving.`,
          `Working alongside ${colleagueName} helped turn a demanding day into solid progress.`,
          `It felt good seeing the extra effort pay off at ${employerName}.`,
        ]
      : [
          `It felt rewarding to wrap up the shift knowing my work at ${employerName} was airtight.`,
          `The extra focus paid off and left me feeling sharper in my role as ${job.title}.`,
          'It was tiring, yet satisfying to see real progress by the end of the day.',
        ];
  return pickStory(life, `work-harder-end:${job.id}:${stressed ? 'strain' : 'steady'}`, pool, {});
}

export function workHarderStory(life: Life, job: Job, employerName: string, colleagueName?: string) {
  const rolePool = rolePoolFor(job);
  const core = pickStoryTemplate(life, `work-harder:${rolePool}`, toTemplates(`career.work_harder.${rolePool}`, workHarderCore[rolePool]), { embedded: true });
  const stressed = (life.career.current?.stress ?? 0) >= 62 || life.character.attributes.stress >= 62;
  const ending = workHarderSuffix(life, job, employerName, colleagueName, stressed);
  return `${core} ${ending}`;
}

export function firstDayStory(life: Life, job: Job, employerName: string) {
  const rolePool = rolePoolFor(job);
  const firstDays: Partial<Record<RolePool, readonly string[]>> = {
    software: [
      `I accepted the ${job.title} role at ${employerName}, set up my development environment, and started reading through the codebase.`,
      `I started as a ${job.title} at ${employerName}, getting oriented with the team’s repositories and sprint workflow.`,
    ],
    'it-support': [
      `I started as an ${job.title} at ${employerName} and spent my first shift learning the ticket queue and internal systems.`,
      `I accepted the ${job.title} position at ${employerName} and got straight into learning the office hardware setup.`,
    ],
    doctor: [
      `I joined ${employerName} as a ${job.title}, completed clinical onboarding, and reviewed my first patient rota.`,
      `I accepted the ${job.title} post at ${employerName} and stepped onto the floor ready to begin my rounds.`,
    ],
    nurse: [
      `I started as a ${job.title} at ${employerName}, toured the ward, and got up to speed on the shift handover routines.`,
      `I accepted the ${job.title} role at ${employerName} and shadowed the team through my first busy shift.`,
    ],
    teacher: [
      `I joined ${employerName} as a ${job.title}, reviewed the curriculum, and prepared my classroom for the new term.`,
      `I accepted the ${job.title} position at ${employerName} and spent my first days meeting faculty and mapping out lesson plans.`,
    ],
    university: [
      `I joined ${employerName} as a ${job.title}, settled into my office, and began preparing my teaching and seminar notes.`,
      `I accepted the ${job.title} appointment at ${employerName} and got acquainted with the department.`,
    ],
    'retail-floor': [
      `I started as a ${job.title} at ${employerName}, learned the register layout, and worked my first shift on the floor.`,
      `I accepted the ${job.title} job at ${employerName} and quickly picked up the store’s daily opening routines.`,
    ],
    'hospitality-service': [
      `I started as a ${job.title} at ${employerName}, learned the menu, and jumped straight into a lively first shift.`,
      `I accepted the ${job.title} job at ${employerName} and spent my first day learning the pace of service.`,
    ],
    kitchen: [
      `I started as a ${job.title} at ${employerName}, learned the station prep list, and worked my first service on the line.`,
      `I accepted the ${job.title} role at ${employerName} and got my station dialed in before the first dinner rush.`,
    ],
    design: [
      `I joined ${employerName} as a ${job.title}, reviewed the studio’s brand guidelines, and dug into my first brief.`,
      `I accepted the ${job.title} role at ${employerName} and settled in with the creative team.`,
    ],
    lawyer: [
      `I joined ${employerName} as a ${job.title}, reviewed my initial case docket, and met the partners overseeing my practice area.`,
      `I accepted the ${job.title} role at ${employerName} and dove straight into my first set of client files.`,
    ],
    accounting: [
      `I started as an ${job.title} at ${employerName}, got access to the ledger systems, and reviewed the upcoming reporting calendar.`,
      `I accepted the ${job.title} role at ${employerName} and began learning the firm’s audit and close procedures.`,
    ],
    engineering: [
      `I joined ${employerName} as a ${job.title}, reviewed the active project specifications, and toured the work sites.`,
      `I accepted the ${job.title} position at ${employerName} and got briefed on my first engineering assignment.`,
    ],
  };
  const fallback = [
    `I accepted a job as ${job.title} at ${employerName} and spent my first week learning the ropes.`,
    `I started my new role as ${job.title} at ${employerName} and got acquainted with my daily responsibilities.`,
    `I signed my contract as ${job.title} at ${employerName} and settled into the new workplace.`,
  ];
  return pickStoryTemplate(life, `start-job:${rolePool}`, toTemplates(`career.first_day.${rolePool}`, firstDays[rolePool] ?? fallback));
}

export function rejectionStory(
  life: Life,
  job: Job,
  employerName: string,
  stage: 'shortlist' | 'interview',
  hint: 'competition' | 'experience' | 'skills' | 'interview' | 'dismissal' | 'record' | 'general',
) {
  const reasonMap: Record<typeof hint, readonly string[]> = {
    interview: [
      `My interview answers didn’t convince the panel at ${employerName}, and they passed on offering me the ${job.title} role.`,
      `${employerName} decided not to move forward after my ${job.title} interview, noting they were looking for stronger situational judgment.`,
    ],
    experience: [
      `${employerName} declined my application for ${job.title}, choosing candidates with deeper ${job.industry.toLowerCase()} experience.`,
      `${employerName} passed on me for ${job.title}; other applicants brought more hands-on background in ${job.industry.toLowerCase()}.`,
    ],
    skills: [
      `${employerName} did not select me for ${job.title}, citing stronger technical and role-specific skills among other candidates.`,
      `${employerName} passed on my ${job.title} application; building stronger job-relevant skills should help next time.`,
    ],
    dismissal: [
      `${employerName} declined my ${job.title} application after reviewing my recent employment history.`,
      `${employerName} chose another applicant for ${job.title}, wary of my recent dismissal in the same industry.`,
    ],
    record: [
      `${employerName} did not move forward with my ${job.title} application following their background screening.`,
      `${employerName} passed on my ${job.title} candidacy after reviewing my background check.`,
    ],
    competition: [
      `${employerName} received a strong pool of applicants for ${job.title} and selected another candidate.`,
      `Competition for the ${job.title} opening at ${employerName} was tough, and my application didn’t make the cut.`,
    ],
    general: stage === 'interview'
      ? [
          `${employerName} thanked me for interviewing for ${job.title}, but offered the role to someone else.`,
          `After the ${job.title} interview, ${employerName} let me know they were going in another direction.`,
        ]
      : [
          `${employerName} did not shortlist my application for ${job.title} this hiring cycle.`,
          `${employerName} reviewed my ${job.title} application and decided to pursue other candidates.`,
        ],
  };
  return pickStoryTemplate(life, `job-reject:${stage}:${hint}`, toTemplates(`career.reject.${stage}.${hint}`, reasonMap[hint]));
}

const industryReviewGood: Record<Industry, readonly string[]> = {
  Technology: [
    'My annual review highlighted the steady progress I had made in tackling harder technical problems.',
    'The review praised my reliability in shipping clean work without creating surprises for the team.',
    'My evaluation noted that colleagues could count on my troubleshooting when tricky issues surfaced.',
  ],
  Healthcare: [
    'My annual review noted my calm judgment and steady attention to patients during demanding stretches.',
    'The evaluation recognized my dependability and thorough follow-through on clinical duties.',
    'My review commended how consistently I kept patient care organized even on crowded shifts.',
  ],
  Finance: [
    'My annual review commended the accuracy of my figures and my consistency around reporting deadlines.',
    'The review noted that colleagues could rely on my numbers even during the busiest close cycles.',
    'My evaluation praised the discipline I brought to reconciling accounts and flagging discrepancies early.',
  ],
  Education: [
    'My annual review acknowledged the consistency of my teaching and how clearly I supported learners.',
    'The evaluation praised my preparation and patience across a demanding academic year.',
    'My review noted how well my lesson planning kept students engaged through tougher material.',
  ],
  Engineering: [
    'My annual review highlighted the care I brought to technical specifications and project milestones.',
    'The evaluation praised my methodical approach to spotting problems before they slowed the build.',
    'My review commended the precision of my documentation and steady execution across projects.',
  ],
  Administration: [
    'My annual review praised how smoothly I kept schedules, records, and day-to-day coordination moving.',
    'The evaluation noted that my organization took real pressure off the rest of the office.',
    'My review highlighted how reliably I kept routine operations on track without needing reminders.',
  ],
  Hospitality: [
    'My annual review recognized how composed and reliable I stayed through the busiest service rushes.',
    'The evaluation noted my steady pace and positive attitude with guests and teammates alike.',
    'My review praised how smoothly I kept service moving during peak hours.',
  ],
  Retail: [
    'My supervisor noted in my annual review that I had become dependable during busy shifts on the floor.',
    'My annual review praised my consistency with customers and keeping the store running smoothly.',
    'The evaluation highlighted my reliability at the register and willingness to pitch in across the floor.',
  ],
  Legal: [
    'My annual review praised the care I brought to case preparation and tight filing deadlines.',
    'The evaluation highlighted my thorough research and steady judgment on complex matters.',
    'My review commended the clarity of my briefs and attention to procedural detail.',
  ],
  'Creative & Media': [
    'My annual review praised the originality and reliability I brought to tight creative turnarounds.',
    'The evaluation noted that my work consistently landed on brief without losing its spark.',
    'My review highlighted how smoothly I incorporated feedback while keeping the work cohesive.',
  ],
};

export function annualReviewStory(life: Life, job: Job, employerName: string, rating: Exclude<PerformanceRating, 'Medical Leave'>, _score: number) {
  const industryKey = job.industry.toLowerCase().replace(/[^a-z]+/g, '_');
  const goodExtra = industryReviewGood[job.industry].map((line) =>
    line.startsWith('My ') ? `At ${employerName}, my${line.slice(2)}` :
      line.startsWith('The ') ? `At ${employerName}, the${line.slice(3)}` :
        `At ${employerName}, ${line}`,
  );
  const byRating: Record<Exclude<PerformanceRating, 'Medical Leave'>, readonly string[]> = {
    Excellent: [
      `My annual review at ${employerName} was excellent, with my supervisor praising both my consistency and follow-through as ${job.title}.`,
      `${employerName} gave me an outstanding annual evaluation, highlighting the impact of my work as ${job.title}.`,
      ...goodExtra,
    ],
    Good: [
      `I received a positive annual review at ${employerName}, with my supervisor acknowledging the consistency of my work as ${job.title}.`,
      `${employerName} gave me a strong yearly review as ${job.title}, noting steady reliability across my duties.`,
      ...goodExtra,
    ],
    Satisfactory: [
      `My annual review at ${employerName} was satisfactory. I met the core expectations for ${job.title}.`,
      `${employerName} gave me a steady yearly review, saying my work as ${job.title} stayed on track.`,
      `My annual evaluation at ${employerName} met expectations, with clear room to push further next year.`,
      `At ${employerName}, my annual review came back satisfactory — steady enough, though nothing stood out dramatically.`,
      `${employerName} signed off on a solid, routine year in my role as ${job.title}.`,
    ],
    'Needs Improvement': [
      `My annual review at ${employerName} fell short of expectations, with concerns about my consistency as ${job.title}.`,
      `${employerName} flagged my performance as needing improvement and asked me to tighten up my output as ${job.title}.`,
      `My evaluation at ${employerName} came back with concerns, pointing to uneven follow-through this year.`,
      `${employerName} gave me a cautious review and made clear they expected steadier work next cycle.`,
    ],
    Poor: [
      `My annual review at ${employerName} came back poor, leaving my standing as ${job.title} under close scrutiny.`,
      `${employerName} gave me a poor annual review, citing serious gaps in my work as ${job.title}.`,
      `My yearly review at ${employerName} dropped sharply, putting real pressure on my position as ${job.title}.`,
      `${employerName} handed down a poor evaluation, warning that my output fell well short of expectations.`,
    ],
  };
  const ratingKey = rating.toLowerCase().replace(/\s+/g, '_');
  return pickStoryTemplate(life, `annual-review:${industryKey}:${ratingKey}`, toTemplates(`career.review.${industryKey}.${ratingKey}`, byRating[rating]));
}

export function promotionStory(life: Life, position: Job, employerName: string, requested: boolean) {
  const pool = requested
    ? [
        `My promotion request came through — ${employerName} promoted me to ${position.title}. The new salary applies to my next pay period.`,
        `${employerName} approved my move up to ${position.title}, with higher pay taking effect next pay period.`,
        `I stepped up to ${position.title} at ${employerName} after making my case. The new salary starts next pay period.`,
      ]
    : [
        `${employerName} promoted me to ${position.title} following my annual review. The new salary applies to my next pay period.`,
        `My consistent work paid off with a promotion to ${position.title} at ${employerName}, starting at a higher rate next pay period.`,
        `I was promoted to ${position.title} at ${employerName}, taking on greater responsibility and a higher pay band next period.`,
      ];
  const mode = requested ? 'req' : 'auto';
  return pickStoryTemplate(life, `promotion:${mode}`, toTemplates(`career.promotion.${mode}`, pool));
}

export function raiseStory(life: Life, employerName: string, job: Job, approved: boolean, kind: 'request' | 'merit', drawback?: string) {
  if (!approved) {
    return `${employerName} declined my raise request. ${drawback ?? 'The company decided not to adjust my pay this cycle.'}`;
  }
  const pool = kind === 'merit'
    ? [
        `My annual review at ${employerName} earned a merit raise as ${job.title} for the next pay period.`,
        `${employerName} awarded me a merit pay increase after my review, taking effect next pay period.`,
        `Strong performance as ${job.title} earned me a merit raise from ${employerName} for the upcoming period.`,
      ]
    : [
        `${employerName} approved my raise request based on my work as ${job.title}. The new rate applies to my next pay period.`,
        `After reviewing my track record at ${employerName}, they agreed to raise my salary starting next pay period.`,
        `My salary negotiation at ${employerName} succeeded, and my higher pay takes effect next pay period.`,
      ];
  return pickStoryTemplate(life, `raise:${kind}`, toTemplates(`career.raise.${kind}`, pool));
}

export function layoffStory(life: Life, job: Job, employerName: string) {
  return pickStoryTemplate(life, 'career-layoff', toTemplates('career.layoff', [
    `${employerName} downsized during the downturn, and my ${job.title} position was eliminated in the restructuring.`,
    `Budget cuts hit ${employerName} hard, and I was laid off from my role as ${job.title} through no fault of my own.`,
    `${employerName} reduced headcount amid rough economic conditions, ending my contract as ${job.title}.`,
  ]));
}

export function resignationStory(life: Life, job: Job, employerName: string) {
  return pickStoryTemplate(life, 'career-resign', toTemplates('career.resign', [
    `I resigned from my role as ${job.title} at ${employerName} and wrapped up my remaining handovers.`,
    `I handed in my notice at ${employerName} and stepped away from my job as ${job.title}.`,
    `I decided it was time for a change and left my position as ${job.title} at ${employerName}.`,
  ]));
}

export function retirementStory(life: Life, lastJob?: Job, employerName?: string) {
  const pool = lastJob && employerName
    ? [
        `I retired from the workforce after wrapping up my time as ${lastJob.title} at ${employerName}.`,
        `I said goodbye to my colleagues at ${employerName}, stepped down as ${lastJob.title}, and officially retired.`,
        `After years of work, I closed my chapter as ${lastJob.title} at ${employerName} and entered retirement.`,
      ]
    : [
        'I officially retired from the workforce and stepped into a quieter chapter of life.',
        'I closed my working years and entered retirement.',
      ];
  return pickStoryTemplate(life, `career-retire:${lastJob ? 'job' : 'none'}`, toTemplates(`career.retire.${lastJob ? 'job' : 'none'}`, pool));
}

export function demotionStory(life: Life, next: Job, employerName: string, supervisorName?: string) {
  const lead = supervisorName ?? 'My employer';
  return pickStoryTemplate(life, 'career-demotion', toTemplates('career.demotion', [
    `I fell short of the improvement plan at ${employerName}. ${lead} reassigned me to ${next.title} at a lower salary for the next pay period.`,
    `After another difficult review at ${employerName}, ${lead} moved me down to ${next.title} with an adjusted salary next period.`,
  ]));
}

export function dismissalStory(life: Life, job: Job, employerName: string, conduct: boolean) {
  const kind = conduct ? 'conduct' : 'perf';
  return pickStoryTemplate(life, `career-dismissal:${kind}`, toTemplates(`career.dismissal.${kind}`, conduct ? [
    `I did not meet the improvement plan at ${employerName}. Unresolved conduct concerns weighed heavily, and my ${job.title} contract was terminated.`,
    `${employerName} ended my employment as ${job.title} after ongoing conduct issues and unmet review targets.`,
  ] : [
    `I did not meet the improvement plan at ${employerName}. With no suitable lower role open, my ${job.title} contract was terminated.`,
    `${employerName} dismissed me from my role as ${job.title} after my performance failed to recover.`,
  ]));
}
