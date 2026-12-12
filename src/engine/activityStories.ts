import { programById } from '../data/academics.ts';
import type { AcademicLevel } from './academicTypes.ts';
import type { activities } from './simulation.ts';
import { pickStoryTemplate } from './stories.ts';
import type { StoryTemplate } from './stories.ts';
import type { Life } from './types.ts';

const tpl = (id: string, text: string): StoryTemplate => ({ id, text });

type StudyField =
  | 'primary'
  | 'secondary'
  | 'high'
  | 'equivalency'
  | 'it-vocational'
  | 'culinary'
  | 'computing'
  | 'engineering'
  | 'medicine'
  | 'dental'
  | 'pharmacy'
  | 'veterinary'
  | 'nursing'
  | 'law'
  | 'psychology'
  | 'business'
  | 'economics'
  | 'education'
  | 'arts'
  | 'music'
  | 'sciences'
  | 'mathematics'
  | 'humanities'
  | 'general-higher';

function resolveStudyField(life: Life): StudyField {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return 'general-higher';
  const level: AcademicLevel = enrollment.level;
  if (level === 'primary') return 'primary';
  if (level === 'secondary') return 'secondary';
  if (level === 'high') return 'high';
  if (level === 'equivalency') return 'equivalency';
  const program = programById.get(enrollment.programId);
  const key = (program?.major ?? program?.baseProgramId ?? enrollment.programId).toLowerCase();
  if (key.includes('culinary')) return 'culinary';
  if (key === 'it-support' || key.includes('it-support')) return 'it-vocational';
  if (key.includes('computer-science') || key.includes('computing') || key.includes('information-technology')) return 'computing';
  if (key.includes('engineering')) return 'engineering';
  if (key.includes('dental')) return 'dental';
  if (key.includes('pharmacy')) return 'pharmacy';
  if (key.includes('veterinary')) return 'veterinary';
  if (key.includes('nursing')) return 'nursing';
  if (key.includes('medicine') || key.includes('medical')) return 'medicine';
  if (key.includes('law')) return 'law';
  if (key.includes('psychology')) return 'psychology';
  if (key.includes('economics')) return 'economics';
  if (key.includes('business') || key.includes('finance') || key.includes('accounting') || key.includes('marketing')) return 'business';
  if (key.includes('education')) return 'education';
  if (key.includes('music')) return 'music';
  if (key.includes('arts')) return 'arts';
  if (key.includes('biology') || key.includes('chemistry') || key.includes('physics')) return 'sciences';
  if (key.includes('mathematics')) return 'mathematics';
  if (key.includes('political-science') || key.includes('history') || key.includes('english') || key.includes('communications')) return 'humanities';
  return 'general-higher';
}

const studyByField: Record<StudyField, readonly StoryTemplate[]> = {
  primary: [
    tpl('edu.study.primary.01', 'I practiced my reading aloud and sounded out a few tricky new words until they came smoothly.'),
    tpl('edu.study.primary.02', 'I worked through a sheet of math problems and checked my answers twice before putting my pencil down.'),
    tpl('edu.study.primary.03', 'I reviewed a simple science worksheet and drew neat little diagrams to remember how it worked.'),
    tpl('edu.study.primary.04', 'I copied out my spelling words carefully until I could write the hardest ones without peeking.'),
    tpl('edu.study.primary.05', 'I used colored pencils to organize my notebook pages so I could find every lesson quickly.'),
    tpl('edu.study.primary.06', 'I finished my homework early and practiced a few extra number puzzles for fun.'),
  ],
  secondary: [
    tpl('edu.study.secondary.01', 'I went back over my class notes and worked through a stubborn set of practice questions.'),
    tpl('edu.study.secondary.02', 'I rewrote a rough draft for an assignment until the paragraphs actually connected cleanly.'),
    tpl('edu.study.secondary.03', 'I quizzed myself on key terms from science and history until the ones I kept forgetting stuck.'),
    tpl('edu.study.secondary.04', 'I spread my textbooks across the desk and finished the hardest homework subject first.'),
    tpl('edu.study.secondary.05', 'I made a quick set of flashcards for a tough chapter and drilled through them twice.'),
    tpl('edu.study.secondary.06', 'I redid the trickiest problems from last week’s worksheet until I didn’t hesitate on the steps.'),
  ],
  high: [
    tpl('edu.study.high.01', 'I put my phone out of reach and worked through a dense set of review questions for my upcoming tests.'),
    tpl('edu.study.high.02', 'I condensed a week of lectures into a single page of clear notes so I could spot the weak areas fast.'),
    tpl('edu.study.high.03', 'I talked through a difficult topic out loud until I could explain every step without checking the textbook.'),
    tpl('edu.study.high.04', 'I stayed focused on my toughest subject, pushing through the parts that usually made me lose patience.'),
    tpl('edu.study.high.05', 'I practiced writing timed short-answer responses so I wouldn’t freeze up on test day.'),
    tpl('edu.study.high.06', 'I mapped out how two separate chapters connected, and the bigger picture finally clicked.'),
  ],
  equivalency: [
    tpl('edu.study.equiv.01', 'I carved out a quiet hour to review practice passages and sharpen my reading comprehension.'),
    tpl('edu.study.equiv.02', 'I worked steadily through numeracy drills, marking the formulas I needed to revisit next time.'),
    tpl('edu.study.equiv.03', 'I organized my equivalency study sheets by topic and knocked out the section I had been putting off.'),
  ],
  'it-vocational': [
    tpl('edu.study.itvoc.01', 'I traced through a mock network fault step by step until I found the misconfigured setting.'),
    tpl('edu.study.itvoc.02', 'I practiced troubleshooting steps from our lab manual so I could diagnose hardware issues faster.'),
    tpl('edu.study.itvoc.03', 'I reviewed system administration checklists and tested my recall on common support scenarios.'),
  ],
  culinary: [
    tpl('edu.study.culinary.01', 'I reviewed kitchen prep ratios and practiced timing multiple components so nothing sat cold.'),
    tpl('edu.study.culinary.02', 'I went over food safety standards and mother sauces until the core techniques felt second nature.'),
    tpl('edu.study.culinary.03', 'I sketched out a clean station plan to cut wasted movement during practical kitchen assessments.'),
  ],
  computing: [
    tpl('edu.study.cs.01', 'I worked through a programming exercise and finally saw why my original solution had been failing.'),
    tpl('edu.study.cs.02', 'I traced an algorithm by hand on scrap paper until the edge cases made complete sense.'),
    tpl('edu.study.cs.03', 'I cleaned up a messy piece of coursework code and verified each test case one by one.'),
    tpl('edu.study.cs.04', 'I reviewed data structures and compared why one approach scaled far better than another.'),
  ],
  engineering: [
    tpl('edu.study.eng.01', 'I worked through a technical problem set that took three attempts before the math lined up cleanly.'),
    tpl('edu.study.eng.02', 'I checked my design calculations line by line and caught a unit error before it ruined the whole sheet.'),
    tpl('edu.study.eng.03', 'I sketched out free-body diagrams and reviewed how small load changes affected the structure.'),
  ],
  medicine: [
    tpl('edu.study.med.01', 'I reviewed anatomical diagrams and traced how the different body systems connected under stress.'),
    tpl('edu.study.med.02', 'I worked through clinical case vignettes, narrowing down the signs before checking the reference notes.'),
    tpl('edu.study.med.03', 'I drilled pharmacology pathways until I could keep similar treatments straight without hesitation.'),
  ],
  dental: [
    tpl('edu.study.dental.01', 'I reviewed oral anatomy charts and clinical care sequences for the upcoming practical.'),
    tpl('edu.study.dental.02', 'I studied diagnostic imaging examples and noted the subtle signs that separate routine from urgent cases.'),
    tpl('edu.study.dental.03', 'I went over restorative procedure steps carefully so every stage stayed crisp in my head.'),
  ],
  pharmacy: [
    tpl('edu.study.pharm.01', 'I reviewed drug interaction tables and dosage calculations until the checks felt automatic.'),
    tpl('edu.study.pharm.02', 'I worked through therapeutics case notes, comparing how different regimens fit patient profiles.'),
    tpl('edu.study.pharm.03', 'I drilled mechanisms of action and side-effect profiles for the next assessment.'),
  ],
  veterinary: [
    tpl('edu.study.vet.01', 'I compared clinical signs across different animal species so I wouldn’t mix up care protocols.'),
    tpl('edu.study.vet.02', 'I reviewed veterinary anatomy notes and walked through diagnostic flowcharts step by step.'),
    tpl('edu.study.vet.03', 'I worked through animal nutrition and triage case studies until my reasoning felt solid.'),
  ],
  nursing: [
    tpl('edu.study.nursing.01', 'I reviewed patient assessment checklists and practiced prioritizing care under busy ward scenarios.'),
    tpl('edu.study.nursing.02', 'I double-checked dosage calculations and bedside documentation standards from my notes.'),
    tpl('edu.study.nursing.03', 'I went over care-plan case studies, focusing on how to spot early changes in patient stability.'),
  ],
  law: [
    tpl('edu.study.law.01', 'I compared the reasoning across several case summaries and mapped where the courts drew the line.'),
    tpl('edu.study.law.02', 'I outlined a statutory problem question, testing how each argument held up against counterexamples.'),
    tpl('edu.study.law.03', 'I tightened up my case briefs so I could cite the key principles clearly in seminar.'),
  ],
  psychology: [
    tpl('edu.study.psych.01', 'I reviewed competing theories of human behavior and thought about how they showed up in everyday life.'),
    tpl('edu.study.psych.02', 'I went through research methodology notes, checking how study design shapes what a finding can claim.'),
    tpl('edu.study.psych.03', 'I worked through cognitive and developmental readings, summarizing the landmark studies side by side.'),
  ],
  business: [
    tpl('edu.study.biz.01', 'I examined a business case and worked out why the company’s original strategy had unraveled.'),
    tpl('edu.study.biz.02', 'I walked through financial statements and ratios until the numbers told a coherent story.'),
    tpl('edu.study.biz.03', 'I compared two competing market plans and noted where the operational assumptions were weakest.'),
  ],
  economics: [
    tpl('edu.study.econ.01', 'I worked through supply and policy models, testing how small shocks rippled across the graphs.'),
    tpl('edu.study.econ.02', 'I reviewed econometrics exercises and checked why a noisy variable skewed the estimate.'),
    tpl('edu.study.econ.03', 'I read through contrasting macroeconomic papers and mapped out where the authors disagreed.'),
  ],
  education: [
    tpl('edu.study.edu.01', 'I revised a sample lesson plan so students with different paces could still follow the core idea.'),
    tpl('edu.study.edu.02', 'I reviewed classroom assessment methods and thought through how to give feedback that actually helps.'),
    tpl('edu.study.edu.03', 'I went over curriculum design readings and outlined a clearer structure for my next seminar.'),
  ],
  arts: [
    tpl('edu.study.arts.01', 'I reworked a visual composition study after stepping back to see where the balance fell flat.'),
    tpl('edu.study.arts.02', 'I reviewed art history references and took notes on how light and framing guided the viewer’s eye.'),
    tpl('edu.study.arts.03', 'I spent focused time refining portfolio studies before the next critique.'),
  ],
  music: [
    tpl('edu.study.music.01', 'I worked through harmony exercises and listened closely to how each voice resolved.'),
    tpl('edu.study.music.02', 'I slowed a difficult passage down bar by bar until the phrasing held steady.'),
    tpl('edu.study.music.03', 'I reviewed score analysis notes and marked the structural shifts I had missed before.'),
  ],
  sciences: [
    tpl('edu.study.sci.01', 'I reviewed lab data and checked where measurement error could explain the unexpected spread.'),
    tpl('edu.study.sci.02', 'I worked through quantitative problem sets until the underlying laws felt intuitive rather than memorized.'),
    tpl('edu.study.sci.03', 'I organized experimental notes and mapped out the variables for the next lab report.'),
  ],
  mathematics: [
    tpl('edu.study.math.01', 'I worked through a stubborn proof line by line until the missing step finally clicked.'),
    tpl('edu.study.math.02', 'I drilled problem sets without checking the solutions early, forcing myself to test new angles.'),
    tpl('edu.study.math.03', 'I reviewed theorems from recent lectures and linked them back to concrete examples.'),
  ],
  humanities: [
    tpl('edu.study.hum.01', 'I annotated primary readings closely and narrowed down a sharper thesis for my essay.'),
    tpl('edu.study.hum.02', 'I compared two conflicting sources side by side and noted how each framed the same events.'),
    tpl('edu.study.hum.03', 'I revised an essay draft for clarity, cutting filler until the core argument stood on its own.'),
  ],
  'general-higher': [
    tpl('edu.study.gen.01', 'I rewrote my notes from memory and marked the concepts that still needed another pass.'),
    tpl('edu.study.gen.02', 'I worked through a tough set of coursework exercises and checked where I usually got tripped up.'),
    tpl('edu.study.gen.03', 'I organized my readings by theme and distilled the main arguments onto a single review sheet.'),
  ],
};

export function activityStory(life: Life, activity: keyof typeof activities, adviser?: string) {
  const level = life.academic.enrollment?.level;
  const field = resolveStudyField(life);
  const isPrimary = level === 'primary';
  const isHigher = level === 'undergraduate' || level === 'postgraduate';

  if (activity === 'study') {
    return pickStoryTemplate(life, `study:${field}`, studyByField[field]);
  }

  if (activity === 'library') {
    const templates: StoryTemplate[] = isPrimary ? [
      tpl('edu.lib.primary.01', 'I picked out a colorful picture encyclopedia in the school library and read through the animal pages.'),
      tpl('edu.lib.primary.02', 'I found a quiet chair in the school library and finished my reading log without distractions.'),
      tpl('edu.lib.primary.03', 'I asked the school librarian for a book about a topic from class and read two chapters before the bell.'),
      tpl('edu.lib.primary.04', 'I sat by the low bookshelves in the school library and finished a short adventure book in one sitting.'),
    ] : isHigher ? [
      tpl('edu.lib.higher.01', 'I claimed a quiet carrel in the campus library and dug into reference texts that filled the gaps in my lecture notes.'),
      tpl('edu.lib.higher.02', 'I spread my readings across a library table and worked through the densest chapter first.'),
      tpl('edu.lib.higher.03', 'I pulled two scholarly guides from the stacks and compared how each framed the same question.'),
      tpl('edu.lib.higher.04', 'A couple of uninterrupted hours in the university library helped me catch up on assigned research.'),
      tpl('edu.lib.higher.05', 'I tracked down a cited article in the library archives and left with far stronger notes for my next paper.'),
      tpl('edu.lib.higher.06', 'Studying on the quiet top floor of the campus library kept me focused long after I would have quit at home.'),
    ] : [
      tpl('edu.lib.school.01', 'I used the school library to look up a question we had left unanswered in class.'),
      tpl('edu.lib.school.02', 'I found a reference book in the school library and used it to fill a gap in my notes.'),
      tpl('edu.lib.school.03', 'I tucked myself into a quiet corner of the school library and caught up on assigned reading.'),
      tpl('edu.lib.school.04', 'I pulled two study guides off the shelves and compared how they explained the same topic.'),
      tpl('edu.lib.school.05', 'I used a free period in the school library to outline my upcoming assignment cleanly.'),
      tpl('edu.lib.school.06', 'Working at a long library table away from hallway noise helped me finish my reading ahead of schedule.'),
    ];
    return pickStoryTemplate(life, `library:${level ?? 'gen'}`, templates);
  }

  if (activity === 'socialize') {
    const templates: StoryTemplate[] = isPrimary ? [
      tpl('edu.soc.primary.01', 'I traded jokes with a few classmates at recess and learned a new playground game.'),
      tpl('edu.soc.primary.02', 'I sat with a different group at lunch and ended up comparing what everyone packed.'),
      tpl('edu.soc.primary.03', 'I chatted with classmates while lining up after class and laughed over a silly drawing.'),
    ] : isHigher ? [
      tpl('edu.soc.higher.01', 'I grabbed coffee between lectures with a few students from my program and swapped notes on the term.'),
      tpl('edu.soc.higher.02', 'A quick chat after seminar turned into a lively debate about our coursework and future plans.'),
      tpl('edu.soc.higher.03', 'I stayed in the student lounge with a few peers and caught up on life outside classes.'),
    ] : [
      tpl('edu.soc.school.01', 'I joined a conversation between classes and found out what my classmates get up to on weekends.'),
      tpl('edu.soc.school.02', 'I walked part of the way home with a few classmates and traded stories about our teachers.'),
      tpl('edu.soc.school.03', 'We spent the lunch break debating which class assignment had been the hardest so far.'),
      tpl('edu.soc.school.04', 'I sat with a different group during the break and learned a few names I had never caught before.'),
    ];
    return pickStoryTemplate(life, `socialize:${level ?? 'gen'}`, templates);
  }

  if (activity === 'academic-talk') {
    const mentor = adviser ?? (isHigher ? 'my professor' : 'my adviser');
    return pickStoryTemplate(life, `academic-talk:${level ?? 'gen'}`, [
      tpl('edu.talk.01', `I brought a recent assignment to ${mentor} and left with clear feedback on what to tighten up.`),
      tpl('edu.talk.02', `I met with ${mentor} with a shortlist of questions and mapped out a better study plan for the term.`),
      tpl('edu.talk.03', `I talked through my recent progress with ${mentor} and got practical advice I could apply right away.`),
      tpl('edu.talk.04', `A brief check-in with ${mentor} helped me see which habits were helping most and where I was losing ground.`),
    ]);
  }

  if (activity === 'exams') {
    return pickStoryTemplate(life, `exams:${level ?? 'gen'}`, [
      tpl('edu.exams.01', 'I timed myself on a practice exam and flagged the questions that still slowed me down.'),
      tpl('edu.exams.02', 'I broke my exam prep into focused blocks and tackled my weakest subject while my head was fresh.'),
      tpl('edu.exams.03', 'I turned my old notes into mock questions and tested how much I could recall without peeking.'),
      tpl('edu.exams.04', 'I worked through past prompts under time pressure so structuring clear answers felt steadier.'),
      tpl('edu.exams.05', 'I reviewed my earlier mistakes line by line until the pattern behind them finally clicked.'),
    ]);
  }

  if (activity === 'extracurricular') {
    return pickStoryTemplate(life, 'extracurricular', [
      tpl('edu.extra.01', 'I helped set up the room early and stayed afterward to wrap up what our group had started.'),
      tpl('edu.extra.02', 'I tried a different role during our session and found I enjoyed keeping things organized.'),
      tpl('edu.extra.03', 'I teamed up with another member to test a fresh idea during our club session.'),
      tpl('edu.extra.04', 'I pitched in to tidy up after our meeting and stayed to chat about plans for next month.'),
    ]);
  }

  // 'go-to-library'
  return pickStoryTemplate(life, 'go-to-library', [
    tpl('edu.publib.01', 'I visited the public library, grabbed a book from the returns cart, and read the first chapter by the window.'),
    tpl('edu.publib.02', 'I wandered the library aisles and came home with a story I picked purely out of curiosity.'),
    tpl('edu.publib.03', 'I found a quiet table at the library and lost track of time in a collection of short stories.'),
    tpl('edu.publib.04', 'I asked the librarian for a recommendation and ended up enjoying something I would never have picked alone.'),
    tpl('edu.publib.05', 'I spent a quiet hour in the reading room flipping through essays and local magazines.'),
    tpl('edu.publib.06', 'I sat near the sunlit windows at the public library and read steadily until closing time approached.'),
  ]);
}
