import { isExoticSpecies, petBreedFor } from '../data/petBreeds.ts';
import type { Emoji } from '../theme/tokens.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { pickStoryTemplate } from './stories.ts';
import { petHealthStatus, petLifeStage, petPronoun } from './petCare.ts';
import { householdOwnerIds, petLocal, petOwner } from './petOwnership.ts';
import { canLearn, exoticAcquisitionAge, petInteractionAllowed, petInteractionLimits } from './petTypes.ts';
import type { Pet, PetBehavior, PetCare, PetInteraction } from './petTypes.ts';
import type { Effect, Life } from './types.ts';

export const petInteractionAge = {
  'spend-time': 3, play: 3, feed: 6, groom: 6, walk: 10, enrichment: 8, train: 10,
  'clean-habitat': 6, visit: exoticAcquisitionAge, observe: exoticAcquisitionAge, 'support-care': exoticAcquisitionAge,
} satisfies Record<PetInteraction, number>;

export const petInteractionTitles: Record<PetInteraction, string> = {
  'spend-time': 'Spend Time Together',
  play: 'Play',
  feed: 'Feed',
  groom: 'Groom',
  'clean-habitat': 'Clean Habitat',
  walk: 'Walk',
  enrichment: 'Enrichment',
  train: 'Train',
  visit: 'Visit',
  observe: 'Observe',
  'support-care': 'Support Care',
};

export const petInteractionIcons: Record<PetInteraction, Emoji> = {
  'spend-time': 'together',
  play: 'pet',
  feed: 'food',
  groom: 'wash',
  'clean-habitat': 'home',
  walk: 'dogWalk',
  enrichment: 'pet',
  train: 'guidance',
  visit: 'location',
  observe: 'eye',
  'support-care': 'support',
};

export function petInteractionIssue(life: Life, pet: Pet, interaction: PetInteraction) {
  if (life.character.causeOfDeath || life.pending) return 'Pet care is unavailable right now.';
  if (pet.status !== 'owned') return 'This pet is no longer in your care.';
  if (!pet.ownership.known || !petLocal(life, pet)) return 'You need to be in the same city to interact with this animal.';
  if (!Object.hasOwn(petInteractionLimits, interaction) || !petInteractionAllowed(pet.species, interaction)) {
    return 'This activity is not available for this animal.';
  }
  if (life.character.age < petInteractionAge[interaction]) return `Available from age ${petInteractionAge[interaction]}.`;
  if (isExoticSpecies(pet.species)) {
    if (petOwner(pet) !== 'self') return 'Only the registered sponsor can arrange sanctuary visits.';
  } else if (!householdOwnerIds(life).has(petOwner(pet)) && interaction !== 'play' && interaction !== 'spend-time') {
    return 'The owner handles this part of care.';
  }
  if ((pet.care.sessions[interaction] ?? 0) >= petInteractionLimits[interaction]) return 'No more sessions this year.';
  const status = petHealthStatus(pet);
  if (status === 'Deceased') return `${pet.name} is no longer available for care.`;
  if (isExoticSpecies(pet.species)) {
    if (status === 'Critical' && interaction !== 'support-care') {
      return `${pet.name} is under close veterinary supervision at the sanctuary.`;
    }
    return null;
  }
  if (status === 'Critical' && interaction !== 'spend-time' && interaction !== 'feed') {
    return `${pet.name} needs rest and veterinary care. Offer food or stay nearby.`;
  }
  if (status === 'Serious' && (interaction === 'walk' || interaction === 'train')) {
    return `${pet.name} needs gentler care while recovering.`;
  }
  return null;
}

type InteractionResult = {
  needs?: Partial<PetCare['needs']>;
  happiness: number;
  bond: number;
  player?: Effect;
  stories: readonly [string, string, ...string[]];
};

function interactionResult(life: Life, pet: Pet, interaction: Exclude<PetInteraction, 'train'>): InteractionResult {
  const { name, health, energy, personality, species } = pet;
  const pronoun = petPronoun(pet);
  const objectPronoun = pronoun === 'she' ? 'her' : 'him';
  const stage = petLifeStage(life, pet);
  const status = petHealthStatus(pet);
  const gentle = life.character.age < 14 || health < 55 || stage === 'Senior' || status === 'Serious' || status === 'Recovering';
  const playful = personality.includes('Playful') || energy > 70;
  const affectionate = personality.includes('Affectionate');
  const independent = personality.includes('Independent') || pet.independence > 70;
  const ownedYears = Math.max(0, life.year - (pet.ownership.knownSince ?? pet.acquisition.year));
  const longTerm = ownedYears >= 5 && pet.relationship >= 60;
  const social = (pet.friendliness + pet.relationship) / 200;
  switch (interaction) {
    case 'feed': {
      const stories: InteractionResult['stories'] = species === 'rabbit' ? [
        `I refreshed ${name}’s timothy hay, added leafy greens, and refilled the water bowl.`,
        `I set out fresh greens and pellets for ${name} and watched ${objectPronoun} nibble happily.`,
      ] : species === 'hamster' ? [
        `I topped up ${name}’s seed mix, tucked in a small piece of vegetable, and checked the water bottle.`,
        `I scattered a bit of fresh food around ${name}’s habitat so ${pronoun} could forage.`,
      ] : species === 'bird' ? [
        `I refreshed ${name}’s seed and pellet dish, added fresh produce, and changed the water.`,
        `I set out ${name}’s food cup and watched ${objectPronoun} hop right over to inspect it.`,
      ] : species === 'guinea-pig' ? [
        `I stocked ${name}’s enclosure with fresh hay and crisp greens rich in vitamin C.`,
        `${name} started wheeking eagerly as soon as I brought over fresh vegetables and hay.`,
      ] : [
        `I prepared a meal for ${name} and made sure ${pronoun} had fresh water.`,
        `I set out ${name}’s usual food and checked on ${objectPronoun} before heading back to my day.`,
        `${name} trotted over as soon as the food bowl clinked against the floor.`,
        status === 'Critical' || status === 'Serious' ? `I brought food closer so ${name} didn’t have to leave the resting spot.` :
          `I refilled ${name}’s bowls on schedule and paused a moment to watch ${objectPronoun} eat.`,
      ];
      return { needs: { nutrition: 22, attention: 2 }, happiness: status === 'Critical' ? 0 : 1, bond: 1, stories };
    }
    case 'play': {
      const cat = species === 'cat';
      const curious = personality.includes('Curious');
      const stimulation = cat ?
        (gentle ? 12 : 16 + Math.round((energy + pet.intelligence) / 24)) :
        (gentle ? 11 : 15 + Math.round(energy / 14));
      const stories: InteractionResult['stories'] = species === 'rabbit' ? [
        `I set up a cardboard tunnel and floor space so ${name} could hop around and explore.`,
        `I offered ${name} chew toys and watched ${objectPronoun} dart back and forth across the pen.`,
        `${name} nudged a foraging ball around the room before pausing for a quick rest.`,
      ] : species === 'hamster' ? [
        `I rearranged a few tunnels and foraging toys for ${name} to explore during evening activity.`,
        `I set up a safe playpen with hideouts so ${name} could scamper around and investigate.`,
      ] : species === 'bird' ? [
        `I rotated ${name}’s perch toys and offered a foraging puzzle to keep ${objectPronoun} engaged.`,
        `${name} chirped excitedly while playing with a hanging bell and tossing shredded paper.`,
      ] : species === 'guinea-pig' ? [
        `I set up soft tunnels and hideouts during floor time so ${name} could explore and popcorn around.`,
        `${name} scurried happily between fleece tunnels while letting out excited little wheeks.`,
      ] : gentle ? [
        stage === 'Senior' ? `I kept the game short so ${name} could rest whenever ${pronoun} wanted.` : `I played a quiet game with ${name} and took plenty of breaks.`,
        cat ? `I set up a quiet hiding spot and moved a soft wand toy slowly so ${name} could set the pace.` : `We played close to ${name}’s resting spot, where ${pronoun} could set the pace.`,
        `I kept things gentle and ended the game while ${name} was still comfortable.`,
      ] : cat ? [
        `I played with ${name} using a wand toy and let ${pronoun} stalk it across the room.`,
        curious ? `I set out a puzzle toy for ${name}, who spent a while figuring out how to get the treats inside.` :
          `${name} watched from the edge of the room before darting in to join the game.`,
        playful ? `${name} was still batting at the toy just as I put it away.` :
          `I set up a cozy spot for ${name} to explore and let ${pronoun} decide when playtime was over.`,
      ] : [
        `I tossed a favorite toy across the room for ${name} to chase down.`,
        `${name} nudged a toy into my hand, and we spent a lively spell playing together.`,
        `We turned an ordinary break into a playful round of tug and fetch with ${name}.`,
        playful ? `${name} was still ready for another round just as I put the toy away.` : `I let ${name} set the pace and decide when playtime was done.`,
      ];
      return {
        needs: { stimulation, attention: 7 },
        happiness: 3 + Number(playful || (cat && curious)) + Math.round(social * 2),
        bond: 1 + Math.round(social * 2),
        player: { happiness: 1 },
        stories,
      };
    }
    case 'spend-time': {
      const stories: InteractionResult['stories'] = species === 'rabbit' ? [
        `I sat quietly on the floor near ${name} until ${pronoun} hopped over and settled beside me.`,
        `I spent a calm evening next to ${name}’s pen, speaking softly while ${pronoun} relaxed.`,
      ] : species === 'hamster' ? [
        `I sat beside ${name}’s habitat in the evening and offered gentle company while ${pronoun} explored.`,
        `I spent a quiet few minutes letting ${name} sniff my hand at ${pronoun === 'she' ? 'her' : 'his'} own pace.`,
      ] : species === 'bird' ? [
        `I spent time talking and whistling beside ${name}’s perch while ${pronoun} chirped along.`,
        `I sat close to ${name} while unwinding, and ${pronoun} fluffed up comfortably on the perch.`,
      ] : species === 'guinea-pig' ? [
        `I sat with ${name} wrapped in a soft towel while ${pronoun} settled in with gentle purrs.`,
        `I spent a quiet break beside ${name}’s enclosure talking softly while ${pronoun} rested.`,
      ] : independent ? [
        `I kept ${name} company and let ${pronoun} choose when to come closer.`,
        `I sat near ${name} and gave ${pronoun} some quiet company.`,
        `${name} found a spot just far enough to have some space, and we stayed there together.`,
      ] : [
        species === 'cat'
          ? `${name} curled up beside me while I was relaxing at home, purring softly.`
          : `I spent a quiet evening with ${name}. We stayed close while I unwound.`,
        `I put everything aside to spend unhurried time with ${name}.`,
        status === 'Critical' ? `I stayed beside ${name} while ${pronoun} rested.` :
          `I sat down for a break and ${name} settled comfortably beside me.`,
        ...(longTerm && (species === 'dog' || species === 'cat') ? [
          `After ${ownedYears} years with ${name} around, the quiet sound of ${pronoun === 'she' ? 'her' : 'his'} paws following me through the house felt completely natural.`,
        ] : []),
      ];
      return {
        needs: { attention: 19 + Math.round(social * 8) + (affectionate ? 5 : 0) }, happiness: 3 + Number(affectionate),
        bond: 2 + Math.round(social * 3) + Number(affectionate), player: { stress: -1 },
        stories,
      };
    }
    case 'walk': return { needs: { stimulation: gentle ? 15 : 17 + Math.round(energy / 8), attention: 8 },
      happiness: gentle ? 2 : 3 + Number(playful), bond: 2, player: gentle ? { stress: -1 } : { athleticism: 1 },
      stories: gentle ?
        [
          `I took ${name} on a short, slow walk with plenty of breaks along the shade.`,
          `I walked ${name} along a quiet route and let ${pronoun} set the pace.`,
          `We kept the walk brief and easy so ${name} could enjoy the fresh air without tiring out.`,
        ]
        : [
            `I took ${name} out for a walk, and we stayed outside a little longer than usual while ${pronoun} explored.`,
            `I followed a different neighborhood route with ${name} today, letting ${objectPronoun} sniff every corner.`,
            `${name} bounded eagerly down the block while we made a full loop around the park.`,
            ...(longTerm ? [`${name} already knew every turn on our usual walk, trotting ahead with easy confidence.`] : []),
          ] };
    case 'enrichment': return { needs: { stimulation: 15 + Math.round((energy + pet.intelligence) / 17), attention: 5 },
      happiness: 2 + Number(personality.includes('Curious')), bond: 1, stories: [
        `I set up a ${gentle ? 'quiet hiding spot' : 'puzzle toy'} for ${name} to explore at home.`,
        `I made a safe place for ${name} to investigate and let ${pronoun} explore in peace.`] };
    case 'groom': {
      const grooming = petBreedFor(pet.breedId)!.tendencies.grooming;
      const touch = personality.includes('Reserved') ? 'and gave some space between brushes' : 'and checked for tangles';
      return { needs: { cleanliness: 25 + Math.round(grooming / 8) }, happiness: personality.includes('Easygoing') ? 2 : 0, bond: 1,
        stories: species === 'rabbit' || species === 'guinea-pig'
          ? [`I gently brushed ${name}’s fur ${touch}.`, `I spent a calm session grooming ${name} and keeping ${pronoun === 'she' ? 'her' : 'his'} coat neat.`]
          : [`I brushed ${name}’s coat ${touch}.`, `I gave ${name} a short grooming session at home.`] };
    }
    case 'clean-habitat': {
      const stories: InteractionResult['stories'] = species === 'rabbit' ? [
        `I cleaned ${name}’s hutch and litter tray and laid down fresh bedding.`,
        `I tidied up ${name}’s living space so ${pronoun} had a clean, comfortable pen.`,
      ] : species === 'hamster' ? [
        `I spot-cleaned ${name}’s habitat, replaced soiled bedding, and refreshed the nesting area.`,
        `I tidied ${name}’s enclosure and added fresh paper bedding for burrowing.`,
      ] : species === 'bird' ? [
        `I cleaned ${name}’s cage tray, wiped down the perches, and rinsed the food bowls.`,
        `I freshened up ${name}’s cage liner and perches so the space stayed clean and bright.`,
      ] : [
        `I swapped out ${name}’s fleece liners and cleaned the enclosure from corner to corner.`,
        `I tidied ${name}’s enclosure and laid down fresh, dry bedding.`,
      ];
      return { needs: { cleanliness: 28, attention: 4 }, happiness: 2, bond: 1, stories };
    }
    case 'visit': return {
      needs: { attention: 16, stimulation: 8 }, happiness: 2, bond: 2, player: { happiness: 1 },
      stories: [
        `I visited the wildlife sanctuary and spent time at the viewing deck checking in on ${name}.`,
        `A sanctuary keeper escorted me to the viewing area while ${name} patrolled the shaded enclosure.`,
        `I stopped by the wildlife sanctuary to see ${name} resting calmly in the afternoon sun.`,
      ],
    };
    case 'observe': return {
      needs: { attention: 10, stimulation: 10 }, happiness: 1, bond: 2, player: { stress: -1 },
      stories: [
        `I spent a quiet hour observing ${name}’s routine from the sanctuary observation platform.`,
        `I watched ${name} move smoothly across the sanctuary grounds and spoke with the keepers about ${pronoun === 'she' ? 'her' : 'his'} behavior.`,
        `Observing ${name} in a naturalistic habitat at the sanctuary was calm and absorbing.`,
      ],
    };
    case 'support-care': return {
      needs: { nutrition: 10, cleanliness: 10, stimulation: 14, attention: 10 }, happiness: 2, bond: 2, player: { happiness: 1 },
      stories: [
        `I met with sanctuary keepers to review ${name}’s care plan and support new habitat enrichment.`,
        `I coordinated with the wildlife sanctuary team on ${name}’s seasonal diet and welfare check.`,
        `The keepers showed me how my sponsorship supports ${name}’s enclosure upkeep and veterinary oversight.`,
      ],
    };
  }
}

function trainingResult(life: Life, pet: Pet, behavior: PetBehavior, session: number): InteractionResult {
  const previous = pet.care.training[behavior] ?? 0;
  const aptitude = (pet.trainability * .33 + pet.intelligence * .19 + pet.relationship * .14 + pet.happiness * .11 +
    pet.health * .15 + (100 - pet.independence) * .08);
  const stage = petLifeStage(life, pet);
  const ageAdjustment = stage === 'Young' ? 4 : stage === 'Senior' ? -4 : 0;
  const random = npcRandom(life, `pet-training:${pet.id}:${behavior}:${session}`, life.year);
  const score = aptitude + ageAdjustment + random.integer(-22, 18) - 5 * (session - 1);
  const gain = score < 28 ? 0 : Math.min(36, Math.round((score - 20) / 1.9));
  const current = clamp(previous + gain);
  if (current > previous) pet.care.training[behavior] = current;
  const name = pet.name;
  const stories: InteractionResult['stories'] = current === 100 ?
    [`After some practice, ${name} finally learned ${behavior}.`, `${name} learned ${behavior} during our training session.`] : gain === 0 ?
      [`${name} had trouble focusing while we practiced ${behavior}. We stopped for the day.`,
        `I practiced ${behavior} with ${name}, but we made no progress this time.`] :
      [`I practiced ${behavior} with ${name}. Training reached ${current}%.`,
        `${name} made ${gain < 14 ? 'a little' : 'steady'} progress on ${behavior} (${current}%).`];
  return { needs: { stimulation: gain > 0 ? 10 : 4, attention: 4 }, happiness: gain > 0 ? 1 : 0,
    bond: gain > 0 ? 2 : 0, player: current === 100 ? { discipline: 1 } : undefined, stories };
}

export function runPetInteraction(life: Life, pet: Pet, interaction: PetInteraction, behavior?: PetBehavior) {
  const issue = petInteractionIssue(life, pet, interaction);
  if (issue) return issue;
  const session = (pet.care.sessions[interaction] ?? 0) + 1;
  const beforeRelationship = pet.relationship;
  const beforeHappiness = pet.happiness;
  const beforeTraining = interaction === 'train' && behavior ? (pet.care.training[behavior] ?? 0) : undefined;
  let result: InteractionResult;
  if (interaction === 'train') {
    if (!canLearn(pet.species, behavior) || pet.care.training[behavior] === 100) return 'Choose a behavior your pet can still learn.';
    result = trainingResult(life, pet, behavior, session);
  } else {
    result = interactionResult(life, pet, interaction);
  }
  const totalUsed = Object.values(pet.care.sessions).reduce((sum, count) => sum + (count ?? 0), 0);
  const sessionScale = session === 1 ? 1 : session === 2 ? .55 : .25;
  const totalScale = totalUsed < 3 ? 1 : totalUsed < 6 ? .6 : totalUsed < 9 ? .3 : .1;
  const scale = sessionScale * totalScale;
  for (const need of Object.keys(result.needs ?? {}) as (keyof PetCare['needs'])[]) {
    pet.care.needs[need] = clamp(pet.care.needs[need] + Math.round((result.needs?.[need] ?? 0) * scale));
  }
  pet.happiness = clamp(pet.happiness + Math.round(result.happiness * scale));
  const bondGain = pet.relationship > 80 ? Math.min(2, result.bond) : result.bond;
  pet.relationship = clamp(pet.relationship + Math.round(bondGain * scale));
  pet.care.sessions[interaction] = session;
  const petTemplates = result.stories.map((text, index) => ({
    id: `pet.${pet.species}.${interaction}.${String(index + 1).padStart(2, '0')}`,
    text,
  }));
  const narrative = pickStoryTemplate(life, `pet-session:${pet.id}:${interaction}:${session}`, petTemplates);
  const playerKey = `pet-player:${interaction}`;
  const effect = result.player && !life.usedActions.includes(playerKey) ? result.player : undefined;
  if (effect) life.usedActions.push(playerKey);
  const afterTraining = interaction === 'train' && behavior ? (pet.care.training[behavior] ?? 0) : undefined;
  const notice = recordNotice(life, 'family', petInteractionTitles[interaction], narrative, effect);
  notice.details = {
    kind: 'pet-interaction',
    pet: pet.id,
    interaction,
    relationship: { before: beforeRelationship, after: pet.relationship },
    ...(pet.happiness !== beforeHappiness ? { happiness: { before: beforeHappiness, after: pet.happiness } } : {}),
    ...(interaction === 'train' && behavior && beforeTraining !== undefined && afterTraining !== undefined && afterTraining !== beforeTraining
      ? { training: { behavior, before: beforeTraining, after: afterTraining } } : {}),
  };
  return null;
}
