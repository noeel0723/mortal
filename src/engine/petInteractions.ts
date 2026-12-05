import { petBreedFor } from '../data/petBreeds.ts';
import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { activePetConditions, petLifeStage, petPronoun } from './petCare.ts';
import { householdOwnerIds, petLocal, petOwner } from './petOwnership.ts';
import { canLearn, petInteractionLimits } from './petTypes.ts';
import type { Pet, PetBehavior, PetCare, PetInteraction } from './petTypes.ts';
import type { Effect, Life } from './types.ts';

export const petInteractionAge = {
  'spend-time': 3, play: 3, feed: 6, groom: 6, walk: 10, enrichment: 8, train: 10,
} satisfies Record<PetInteraction, number>;

export function petInteractionIssue(life: Life, pet: Pet, interaction: PetInteraction) {
  if (life.character.causeOfDeath || life.pending) return 'Pet care is unavailable right now.';
  if (pet.status !== 'owned') return 'This pet is no longer in your care.';
  if (!pet.ownership.known || !petLocal(life, pet)) return 'You need to be with this pet in person.';
  if (!Object.hasOwn(petInteractionLimits, interaction) || (interaction === 'walk' && pet.species !== 'dog') ||
    (interaction === 'enrichment' && pet.species !== 'cat')) return 'This activity is not available for this pet.';
  if (life.character.age < petInteractionAge[interaction]) return `Available from age ${petInteractionAge[interaction]}.`;
  if (!householdOwnerIds(life).has(petOwner(pet)) && interaction !== 'play' && interaction !== 'spend-time') {
    return 'The owner handles this part of care.';
  }
  if ((pet.care.sessions[interaction] ?? 0) >= petInteractionLimits[interaction]) return 'No more sessions this year.';
  if (interaction === 'walk' || interaction === 'train') {
    if (pet.health < 35 || activePetConditions(pet).some(({ severity }) => severity === 3)) {
      return `${pet.name} needs rest and gentler care.`;
    }
  }
  return null;
}

type InteractionResult = {
  needs?: Partial<PetCare['needs']>;
  happiness: number;
  bond: number;
  player?: Effect;
  stories: readonly [string, string];
};

function interactionResult(life: Life, pet: Pet, interaction: Exclude<PetInteraction, 'train'>): InteractionResult {
  const { name, health, energy, personality } = pet;
  const pronoun = petPronoun(pet);
  const gentle = life.character.age < 14 || health < 55 || petLifeStage(life, pet) === 'Senior' || activePetConditions(pet).some(({ severity }) => severity >= 2);
  const playful = personality.includes('Playful') || energy > 70;
  const affectionate = personality.includes('Affectionate');
  const independent = personality.includes('Independent') || pet.independence > 70;
  const social = (pet.friendliness + pet.relationship) / 200;
  switch (interaction) {
    case 'feed': return { needs: { nutrition: 23, attention: 2 }, happiness: 2, bond: 1,
      stories: [`I prepared a meal for ${name} and made sure ${pronoun} had fresh water.`,
        `I set aside some time to feed ${name} and check how ${pronoun} was doing.`] };
    case 'play': {
      const game = pet.species === 'cat' ? 'a wand toy' : 'a favorite toy';
      return { needs: { stimulation: gentle ? 12 : 16 + Math.round(energy / 12), attention: 10 },
        happiness: 3 + Number(playful) + Math.round(social * 2), bond: 1 + Math.round(social * 3),
        player: { happiness: 1 }, stories: [gentle ? `I kept the game slow and gentle while I played with ${name}.` :
          `I played with ${name} using ${game}.`,
          `I let ${name} set the pace while we played${gentle ? ' and stopped before it became tiring' : ''}.`] };
    }
    case 'spend-time': return {
      needs: { attention: 19 + Math.round(social * 8) + (affectionate ? 5 : 0) }, happiness: 3 + Number(affectionate),
      bond: 2 + Math.round(social * 3) + Number(affectionate), player: { stress: -1 },
      stories: independent ?
        [`I kept ${name} company and let ${pronoun} choose when to come closer.`, `I sat near ${name} and gave ${pronoun} some quiet company.`]
        : [`I spent a quiet evening with ${name}. We stayed close while I unwound.`, `I put everything aside to spend time with ${name}.`],
    };
    case 'walk': return { needs: { stimulation: gentle ? 15 : 17 + Math.round(energy / 8), attention: 8 },
      happiness: gentle ? 3 : 4 + Number(playful), bond: 2, player: gentle ? { stress: -1 } : { athleticism: 1 },
      stories: gentle ?
        [`I took ${name} on a short, slow walk with plenty of breaks.`, `I walked ${name} along a quiet route and let ${pronoun} set the pace.`]
        : [`I took ${name} out for a walk and let ${pronoun} explore along the way.`, `I followed a different walking route with ${name} today.`] };
    case 'enrichment': return { needs: { stimulation: 15 + Math.round((energy + pet.intelligence) / 17), attention: 5 },
      happiness: 4 + Number(personality.includes('Curious')), bond: 2, stories: [
        `I set up a ${gentle ? 'quiet hiding spot' : 'puzzle toy'} for ${name} to explore at home.`,
        `I made a safe place for ${name} to investigate and let ${pronoun} explore in peace.`] };
    case 'groom': {
      const grooming = petBreedFor(pet.breedId)!.tendencies.grooming;
      const touch = personality.includes('Reserved') ? 'and gave some space between brushes' : 'and checked for tangles';
      return { needs: { cleanliness: 28 + Math.round(grooming / 8) }, happiness: personality.includes('Easygoing') ? 4 : 1, bond: 1,
        stories: [`I brushed ${name}’s coat ${touch}.`, `I gave ${name} a short grooming session at home.`] };
    }
  }
}

function trainingResult(life: Life, pet: Pet, behavior: PetBehavior, session: number): InteractionResult {
  const previous = pet.care.training[behavior] ?? 0;
  const aptitude = (pet.trainability * .30 + pet.intelligence * .16 + pet.relationship * .16 + pet.happiness * .13 +
    pet.health * .16 + (100 - pet.independence) * .09);
  const stage = petLifeStage(life, pet);
  const ageAdjustment = stage === 'Young' ? 5 : stage === 'Senior' ? -8 : 0;
  const random = npcRandom(life, `pet-training:${pet.id}:${behavior}:${session}`, life.year);
  const score = aptitude + ageAdjustment + random.integer(-22, 18) - 5 * (session - 1);
  const gain = score < 30 ? 0 : Math.min(39, Math.round((score - 23) / 1.85));
  const current = clamp(previous + gain);
  if (current > previous) pet.care.training[behavior] = current;
  const name = pet.name;
  const stories: InteractionResult['stories'] = current === 100 ?
    [`After some practice, ${name} finally learned ${behavior}.`, `${name} learned ${behavior} during our training session.`] : gain === 0 ?
      [`${name} had trouble focusing while we practiced ${behavior}. We stopped for the day.`,
        `I practiced ${behavior} with ${name}, but we made no progress this time.`] :
      [`I practiced ${behavior} with ${name}. Training reached ${current}%.`,
        `${name} made ${gain < 14 ? 'a little' : 'steady'} progress on ${behavior} (${current}%).`];
  return { needs: { stimulation: gain > 0 ? 12 : 5, attention: 5 }, happiness: gain > 0 ? 2 : 0,
    bond: gain > 0 ? 2 : 0, stories };
}

export function runPetInteraction(life: Life, pet: Pet, interaction: PetInteraction, behavior?: PetBehavior) {
  const issue = petInteractionIssue(life, pet, interaction);
  if (issue) return issue;
  const session = (pet.care.sessions[interaction] ?? 0) + 1;
  let result: InteractionResult;
  if (interaction === 'train') {
    if (!canLearn(pet.species, behavior) || pet.care.training[behavior] === 100) return 'Choose a behavior your pet can still learn.';
    result = trainingResult(life, pet, behavior, session);
  } else {
    result = interactionResult(life, pet, interaction);
  }
  const scale = 1 - (session - 1) * .22;
  for (const need of Object.keys(result.needs ?? {}) as (keyof PetCare['needs'])[]) {
    pet.care.needs[need] = clamp(pet.care.needs[need] + Math.round((result.needs?.[need] ?? 0) * scale));
  }
  pet.happiness = clamp(pet.happiness + Math.round(result.happiness * scale));
  const bondGain = pet.relationship > 80 ? Math.min(2, result.bond) : result.bond;
  pet.relationship = clamp(pet.relationship + Math.round(bondGain * scale));
  pet.care.sessions[interaction] = session;
  const story = npcRandom(life, `pet-session:${pet.id}:${interaction}`, life.year).integer(0, 1);
  const playerKey = `pet-player:${interaction}`;
  const effect = result.player && !life.usedActions.includes(playerKey) ? result.player : undefined;
  if (effect) life.usedActions.push(playerKey);
  record(life, 'family', result.stories[(story + session - 1) % 2]!, effect);
  return null;
}
