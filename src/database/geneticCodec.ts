import { validGeneticProfile } from '../engine/geneticInheritance.ts';
import { allContacts } from '../engine/npcs.ts';
import type { Life } from '../engine/types.ts';

export function validGeneticRecords(life: Life) {
  const people = new Map(allContacts(life).map((person) => [person.id, { genetics: person.genetics, born: life.social.profiles[person.id]?.born ?? life.year - person.age }]));
  people.set('self', { genetics: life.character.genetics, born: life.character.birthYear });
  for (const [id, { genetics, born }] of people) {
    if (genetics === undefined) continue;
    if (!validGeneticProfile(genetics)) return false;
    for (const parent of genetics.biologicalParents ?? []) {
      const record = people.get(parent);
      // A strict birth-year gap also rules out cycles in biological ancestry.
      if (!record || id === parent || born - record.born < 18 ||
        (life.social.children[id]?.adopted && life.social.parents[id]?.includes(parent))) return false;
    }
  }
  return true;
}
