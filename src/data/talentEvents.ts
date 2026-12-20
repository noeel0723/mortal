import { activeCombatCareer } from '../engine/combat.ts';
import { activePrison } from '../engine/prisonState.ts';
import { isSchoolStage } from '../engine/school.ts';
import { skillAt, skillRandom } from '../engine/skills.ts';
import type { Life, LifeEvent } from '../engine/types.ts';
import { hasTalent } from './talents.ts';

const awakeFree = (life: Life) => !life.character.causeOfDeath && !activePrison(life);

export const talentEvents: readonly LifeEvent[] = [
  {
    id: 'street-mugger',
    ages: [16, 65],
    category: 'community',
    probability: .11,
    cooldown: 6,
    decline: 'comply',
    eligible: awakeFree,
    modifier: (life) => hasTalent(life, 'combat') || hasTalent(life, 'sports') ? 1.4 : 1,
    text: 'A mugger steps out of an alley and demands my wallet.',
    choices: [
      {
        id: 'fight',
        label: 'Fight back',
        emoji: 'martialArts',
        outcome: 'I defended myself against the mugger.',
        effects: {},
        resolve: (life) => {
          const martial = skillAt(life, 'martial-arts').proficiency;
          const proFighter = !!activeCombatCareer(life);
          if (hasTalent(life, 'combat') || martial >= 60 || proFighter) {
            return {
              noticeTitle: 'Mugger Defeated',
              outcome: 'I kept my composure, countered their lunge, and took the mugger down until bystanders stepped in.',
              effects: { reputation: 8, happiness: 6, discipline: 3 },
              skill: { id: 'martial-arts', amount: 3, ceiling: 95 },
            };
          }
          const roll = skillRandom(life.seed, `mugger:${life.year}`).next();
          if (hasTalent(life, 'sports') && life.character.attributes.athleticism >= 70 && roll < 0.45) {
            return {
              noticeTitle: 'Broke Free',
              outcome: 'I shoved the mugger back using my strength and bolted to a crowded street.',
              effects: { reputation: 3, happiness: 2, stress: 2 },
            };
          }
          const loss = Math.min(life.character.bank, 12_000);
          return {
            noticeTitle: 'Injured in Mugging',
            outcome: 'The mugger overpowered me, took my cash, and left me bruised on the pavement.',
            effects: { ...(loss > 0 ? { bank: -loss } : {}), health: -10, stress: 8, happiness: -6 },
            illness: 'muscle-strain',
          };
        },
      },
      {
        id: 'run',
        label: 'Sprint away',
        emoji: 'running',
        outcome: 'I sprinted away from the alley.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'sports') || life.character.attributes.athleticism >= 68) {
            return {
              noticeTitle: 'Clean Getaway',
              outcome: 'I exploded into a full sprint and left the mugger far behind.',
              effects: { athleticism: 2, happiness: 3, stress: 1 },
            };
          }
          const loss = Math.min(life.character.bank, 6_000);
          return {
            outcome: 'I tripped trying to run and dropped some cash before reaching a busy corner.',
            effects: { ...(loss > 0 ? { bank: -loss } : {}), stress: 5, happiness: -3 },
          };
        },
      },
      {
        id: 'comply',
        label: 'Hand over cash',
        emoji: 'decline',
        outcome: 'I handed over what was in my pocket and walked away unharmed.',
        effects: {},
        resolve: (life) => {
          const loss = Math.min(life.character.bank, 8_000);
          return {
            outcome: loss > 0
              ? 'I handed over the cash in my wallet and walked away unharmed.'
              : 'I showed my empty pockets and backed away unharmed.',
            effects: { ...(loss > 0 ? { bank: -loss } : {}), stress: 3 },
          };
        },
      },
    ],
  },
  {
    id: 'school-bully',
    ages: [10, 18],
    category: 'school',
    probability: .18,
    cooldown: 4,
    decline: 'ignore',
    eligible: (life) => awakeFree(life) && isSchoolStage(life.academic.enrollment?.level),
    modifier: (life) => hasTalent(life, 'combat') || hasTalent(life, 'acting') || hasTalent(life, 'creator') ? 1.35 : 1,
    text: 'A louder student blocks my locker and starts mocking me in front of the hallway.',
    choices: [
      {
        id: 'stand-up',
        label: 'Stand your ground',
        emoji: 'martialArts',
        outcome: 'I stood my ground against the bully.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'combat') || skillAt(life, 'martial-arts').proficiency >= 35) {
            return {
              noticeTitle: 'Bully Backed Down',
              outcome: 'I held my stance calmly without flinching, and the bully backed off in front of everyone.',
              effects: { reputation: 6, discipline: 3, happiness: 4, stress: -3 },
            };
          }
          return {
            outcome: 'A brief shoving match broke out before a teacher stepped in and warned us both.',
            effects: { stress: 5, happiness: -3 },
          };
        },
      },
      {
        id: 'outsmart',
        label: 'Turn the crowd with wit',
        emoji: 'acting',
        outcome: 'I replied with a sharp comeback.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'acting') || hasTalent(life, 'creator') || life.character.attributes.charisma >= 68) {
            return {
              noticeTitle: 'Won the Hallway',
              outcome: 'My deadpan delivery got the whole hallway laughing, leaving the bully embarrassed.',
              effects: { charisma: 4, reputation: 5, happiness: 5, stress: -2 },
            };
          }
          return {
            outcome: 'My comeback landed awkwardly, though the crowd moved on quickly.',
            effects: { stress: 3, happiness: -2 },
          };
        },
      },
      {
        id: 'ignore',
        label: 'Walk away',
        emoji: 'decline',
        outcome: 'I brushed past the locker and didn’t give them the reaction they wanted.',
        effects: { discipline: 2, stress: 2 },
      },
    ],
  },
  {
    id: 'open-mic-stage',
    ages: [12, 45],
    category: 'community',
    probability: .14,
    cooldown: 5,
    decline: 'watch',
    eligible: awakeFree,
    modifier: (life) => hasTalent(life, 'singing') || hasTalent(life, 'acting') ? 1.8 : 0.7,
    text: 'The host at a local showcase spots me and offers a surprise open-mic slot.',
    choices: [
      {
        id: 'sing',
        label: 'Take the mic and sing',
        emoji: 'singing',
        outcome: 'I sang a song on stage.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'singing') || skillAt(life, 'singing').proficiency >= 50) {
            return {
              noticeTitle: 'Showstopper Performance',
              outcome: 'My voice hushed the room before the crowd erupted in applause and cheers.',
              effects: { charisma: 4, reputation: 6, happiness: 7 },
              skill: { id: 'singing', amount: 4, ceiling: 95 },
              fameGain: 4,
              followersGain: 800,
            };
          }
          return {
            outcome: 'I hit a few shaky notes, but the friendly crowd applauded my courage.',
            effects: { charisma: 2, happiness: 2 },
            skill: { id: 'singing', amount: 2, ceiling: 85 },
          };
        },
      },
      {
        id: 'act',
        label: 'Perform a short monologue',
        emoji: 'acting',
        outcome: 'I delivered a live monologue.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'acting') || skillAt(life, 'acting').proficiency >= 50) {
            return {
              noticeTitle: 'Stole the Show',
              outcome: 'I commanded the stage effortlessly and earned a standing ovation from the crowd.',
              effects: { charisma: 4, reputation: 5, happiness: 6 },
              skill: { id: 'acting', amount: 4, ceiling: 95 },
              fameGain: 4,
              followersGain: 700,
            };
          }
          return {
            outcome: 'The crowd gave polite applause as I wrapped up my short piece.',
            effects: { charisma: 1, happiness: 1 },
            skill: { id: 'acting', amount: 2, ceiling: 85 },
          };
        },
      },
      {
        id: 'watch',
        label: 'Stay in the crowd',
        emoji: 'decline',
        outcome: 'I smiled, declined the mic, and enjoyed the rest of the showcase.',
        effects: { happiness: 2, stress: -2 },
      },
    ],
  },
  {
    id: 'viral-moment',
    ages: [14, 50],
    category: 'life',
    probability: .13,
    cooldown: 5,
    decline: 'ignore',
    eligible: awakeFree,
    modifier: (life) => hasTalent(life, 'creator') ? 2.0 : 0.75,
    text: 'A spontaneous clip I filmed today is suddenly climbing fast online.',
    choices: [
      {
        id: 'ride-wave',
        label: 'Post a sharp follow-up',
        emoji: 'star',
        outcome: 'I posted a follow-up clip.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'creator') || life.character.attributes.charisma >= 72) {
            return {
              noticeTitle: 'Went Viral!',
              outcome: 'My follow-up hit the trending page overnight, bringing fan tips and a rush of new followers.',
              effects: { bank: 15_000, charisma: 4, reputation: 6, happiness: 6 },
              skill: { id: 'communication', amount: 3, ceiling: 95 },
              fameGain: 6,
              followersGain: 2500,
            };
          }
          return {
            outcome: 'The follow-up sparked a fun wave of comments before the trend cooled down.',
            effects: { charisma: 2, happiness: 3 },
            followersGain: 400,
          };
        },
      },
      {
        id: 'ignore',
        label: 'Keep life private',
        emoji: 'decline',
        outcome: 'I muted notifications and let the online buzz fade quietly.',
        effects: { stress: -3, discipline: 1 },
      },
    ],
  },
  {
    id: 'street-sprint-hero',
    ages: [16, 55],
    category: 'community',
    probability: .10,
    cooldown: 6,
    decline: 'call-help',
    eligible: awakeFree,
    modifier: (life) => hasTalent(life, 'sports') || hasTalent(life, 'combat') ? 1.7 : 0.7,
    text: 'A passerby cries for help after a thief snatches their bag down the block.',
    choices: [
      {
        id: 'chase',
        label: 'Chase the thief down',
        emoji: 'running',
        outcome: 'I sprinted after the bag snatcher.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'sports') || hasTalent(life, 'combat') || life.character.attributes.athleticism >= 72) {
            return {
              noticeTitle: 'Neighborhood Hero',
              outcome: 'I closed the gap in seconds, recovered the bag, and earned a grateful reward from the owner.',
              effects: { bank: 10_000, reputation: 7, happiness: 6, athleticism: 2 },
            };
          }
          return {
            outcome: 'I ran as fast as I could, but the thief vanished around a corner.',
            effects: { energy: -6, stress: 2 },
          };
        },
      },
      {
        id: 'call-help',
        label: 'Alert nearby security',
        emoji: 'support',
        outcome: 'I flagged down security and gave a clear description of the suspect.',
        effects: { reputation: 2, happiness: 1 },
      },
    ],
  },
  {
    id: 'tense-negotiation',
    ages: [18, 58],
    category: 'community',
    probability: .11,
    cooldown: 6,
    decline: 'accept',
    eligible: awakeFree,
    modifier: (life) => hasTalent(life, 'acting') || hasTalent(life, 'creator') ? 1.6 : 0.75,
    text: 'A stubborn manager refuses to honor a booking I already paid for.',
    choices: [
      {
        id: 'persuade',
        label: 'Use calm charm & persuasion',
        emoji: 'acting',
        outcome: 'I talked things through with the manager.',
        effects: {},
        resolve: (life) => {
          if (hasTalent(life, 'acting') || hasTalent(life, 'creator') || life.character.attributes.charisma >= 72) {
            return {
              noticeTitle: 'Smooth Persuasion',
              outcome: 'I read the room perfectly, turned on the charm, and walked out with a complimentary upgrade.',
              effects: { charisma: 3, happiness: 6, reputation: 3 },
              skill: { id: 'acting', amount: 2, ceiling: 92 },
            };
          }
          return {
            outcome: 'After a tense back-and-forth, the manager grudgingly offered a partial credit.',
            effects: { stress: 2 },
          };
        },
      },
      {
        id: 'accept',
        label: 'Let it go',
        emoji: 'decline',
        outcome: 'I decided it wasn’t worth the headache and moved on with my evening.',
        effects: { stress: -2 },
      },
    ],
  },
];
