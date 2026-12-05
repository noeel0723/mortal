import { institutionById, programById } from '../data/academics.ts';
import { countryOf } from '../data/geography.ts';
import { jobById } from '../data/jobs.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { professionForJob, professions } from '../data/professions.ts';
import type { ProfessionId } from '../data/professions.ts';
import { meetsJobQualification } from './academicRequirements.ts';
import { recordNotice } from './eventNotices.ts';
import { postTransaction } from './journal.ts';
import { recognitionReceipt } from './migrationTypes.ts';
import { currentResidency, internationalState } from './residency.ts';
import type { Life } from './types.ts';

export const regulatedProfessions = ['medicine', 'law', 'dentistry', 'pharmacy', 'veterinary', 'nursing'] as const;

function foreignCredentials(life: Life, profession: ProfessionId) {
  const country = countryOf(life.character.city);
  return life.academic.qualifications.filter((credential) => {
    const program = programById.get(credential.programId);
    const institution = program && institutionById.get(program.institutionId);
    return institution && institution.countryId !== country && professions[profession].jobs.some((id) =>
      meetsJobQualification(jobById.get(id)!, credential));
  });
}

export function needsRecognition(life: Life, id: string) {
  const profession = professionForJob(id);
  if (!profession || !regulatedProfessions.some((item) => item === profession)) return false;
  const country = countryOf(life.character.city);
  const job = jobById.get(id)!;
  const foreign = foreignCredentials(life, profession).some((credential) => meetsJobQualification(job, credential));
  const local = life.academic.qualifications.some((credential) => {
    const program = programById.get(credential.programId);
    return program && institutionById.get(program.institutionId)?.countryId === country && meetsJobQualification(job, credential);
  });
  return foreign && !local && !life.international?.recognitions.some((entry) => entry.country === country && entry.profession === profession);
}

export function recognitionQuote(life: Life, profession: typeof regulatedProfessions[number]) {
  const country = countryOf(life.character.city);
  const fee = Math.round(policyForCountry(country).immigration.fee * .6);
  const relevant = foreignCredentials(life, profession).length > 0;
  const recognized = life.international?.recognitions.some((entry) => entry.country === country && entry.profession === profession);
  const issue = life.pending || life.character.causeOfDeath ? 'Resolve the current life event first.' :
    !relevant ? 'An applicable qualification from another country is required.' :
    recognized ? 'This credential is already recognized.' :
    currentResidency(life).type === 'Expired Residency' ? 'Renew your residency before requesting recognition.' :
    life.character.bank < fee ? 'Your balance does not cover the fee.' : null;
  return { country, fee, issue, relevant, recognized };
}

export function recognizeQualification(life: Life, profession: string) {
  const recognized = regulatedProfessions.find((id) => id === profession);
  if (!recognized) return 'Choose a regulated profession.';
  const quote = recognitionQuote(life, recognized);
  if (quote.issue) return quote.issue;
  internationalState(life).recognitions.push({ country: quote.country, profession: recognized, year: life.year, fee: quote.fee });
  postTransaction(life, recognitionReceipt(quote.country, recognized), -quote.fee, 'training');
  recordNotice(life, 'career', 'Qualification Recognized', `My ${professions[recognized].title} qualification was recognized in ${life.character.country}.`);
  return null;
}
