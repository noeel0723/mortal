import { petBreedFor } from '../data/petBreeds.ts';
import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { petHealthStatus, petLifeStage, petPronoun } from './petCare.ts';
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
  const status = petHealthStatus(pet);
  if (status === 'Deceased') return `${pet.name} is no longer available for care.`;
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
  const { name, health, energy, personality } = pet;
  const pronoun = petPronoun(pet);
  const stage = petLifeStage(life, pet);
  const status = petHealthStatus(pet);
  const gentle = life.character.age < 14 || health < 55 || stage === 'Senior' || status === 'Serious' || status === 'Recovering';
  const playful = personality.includes('Playful') || energy > 70;
  const affectionate = personality.includes('Affectionate');
  const independent = personality.includes('Independent') || pet.independence > 70;
  const social = (pet.friendliness + pet.relationship) / 200;
  switch (interaction) {
    case 'feed': return { needs: { nutrition: 22, attention: 2 }, happiness: status === 'Critical' ? 0 : 1, bond: 1,
      stories: [`I prepared a meal for ${name} and made sure ${pronoun} had fresh water.`,
        `I set out ${name}’s usual food and checked on ${pronoun === 'she' ? 'her' : 'him'} before I left.`,
        status === 'Critical' || status === 'Serious' ? `I brought food closer so ${name} didn’t have to leave the resting spot.` :
          `I made time for ${name}’s meal before getting back to my own routine.`] };
    case 'play': {
      const cat = pet.species === 'cat';
      const curious = personality.includes('Curious');
      const stimulation = cat ?
        (gentle ? 12 : 16 + Math.round((energy + pet.intelligence) / 24)) :
        (gentle ? 11 : 15 + Math.round(energy / 14));
      return {
        needs: { stimulation, attention: 7 },
        happiness: 3 + Number(playful || (cat && curious)) + Math.round(social * 2),
        bond: 1 + Math.round(social * 2),
        player: { happiness: 1 },
        stories: gentle ? [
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
          `I played with ${name} using a favorite toy.`,
          `${name} brought a toy over, and we spent a while playing together.`,
          playful ? `${name} was ready to start another round just as I put the toy away.` : `I let ${name} choose when we were done playing.`,
        ],
      };
    }
    case 'spend-time': return {
      needs: { attention: 19 + Math.round(social * 8) + (affectionate ? 5 : 0) }, happiness: 3 + Number(affectionate),
      bond: 2 + Math.round(social * 3) + Number(affectionate), player: { stress: -1 },
      stories: independent ?
        [`I kept ${name} company and let ${pronoun} choose when to come closer.`, `I sat near ${name} and gave ${pronoun} some quiet company.`,
          `${name} found a spot just far enough to have some space, and we stayed there together.`]
        : [`I spent a quiet evening with ${name}. We stayed close while I unwound.`, `I put everything aside to spend time with ${name}.`,
          status === 'Critical' ? `I stayed beside ${name} while ${pronoun} rested.` :
            `I sat down for a break and ${name} settled beside me.`],
    };
    case 'walk': return { needs: { stimulation: gentle ? 15 : 17 + Math.round(energy / 8), attention: 8 },
      happiness: gentle ? 2 : 3 + Number(playful), bond: 2, player: gentle ? { stress: -1 } : { athleticism: 1 },
      stories: gentle ?
        [`I took ${name} on a short, slow walk with plenty of breaks.`, `I walked ${name} along a quiet route and let ${pronoun} set the pace.`]
        : [`I took ${name} out for a walk and let ${pronoun} explore along the way.`, `I followed a different walking route with ${name} today.`] };
    case 'enrichment': return { needs: { stimulation: 15 + Math.round((energy + pet.intelligence) / 17), attention: 5 },
      happiness: 2 + Number(personality.includes('Curious')), bond: 1, stories: [
        `I set up a ${gentle ? 'quiet hiding spot' : 'puzzle toy'} for ${name} to explore at home.`,
        `I made a safe place for ${name} to investigate and let ${pronoun} explore in peace.`] };
    case 'groom': {
      const grooming = petBreedFor(pet.breedId)!.tendencies.grooming;
      const touch = personality.includes('Reserved') ? 'and gave some space between brushes' : 'and checked for tangles';
      return { needs: { cleanliness: 25 + Math.round(grooming / 8) }, happiness: personality.includes('Easygoing') ? 2 : 0, bond: 1,
        stories: [`I brushed ${name}’s coat ${touch}.`, `I gave ${name} a short grooming session at home.`] };
    }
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
  const story = npcRandom(life, `pet-session:${pet.id}:${interaction}`, life.year).integer(0, result.stories.length - 1);
  const playerKey = `pet-player:${interaction}`;
  const effect = result.player && !life.usedActions.includes(playerKey) ? result.player : undefined;
  if (effect) life.usedActions.push(playerKey);
  record(life, 'family', result.stories[(story + session - 1) % result.stories.length]!, effect);
  return null;
}
