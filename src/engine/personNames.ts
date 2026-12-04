export type NameOrder = 'family-first';

export function fullName(given: string, surname: string, order?: NameOrder) {
  if (!surname) return given;
  return order === 'family-first' ? `${surname} ${given}` : `${given} ${surname}`;
}

export const characterName = ({ firstName, lastName, nameOrder }: {
  firstName: string; lastName: string; nameOrder?: NameOrder;
}) => fullName(firstName, lastName, nameOrder);
