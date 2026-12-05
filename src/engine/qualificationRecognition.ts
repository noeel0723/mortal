import { institutionById, programById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import { countries, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { jobById } from '../data/jobs.ts';
import type { Job } from '../data/jobs.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { professionForJob, professionIds, professions, specialties } from '../data/professions.ts';
import type { ProfessionId } from '../data/professions.ts';
import { recognitionPolicies } from '../data/recognitionPolicies.ts';
import { meetsJobQualification, recognizedCredential } from './academicRequirements.ts';
import type { Qualification } from './academicTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { postTransaction } from './journal.ts';
import { recognitionReceipt } from './migrationTypes.ts';
import { npcSpecialtyCredentials } from './npcQualifications.ts';
import { remember } from './npcs.ts';
import { currentResidency, internationalState, migrantResidence } from './residency.ts';
import type { NpcProfile } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';

export const legacyRegulatedProfessions = ['medicine', 'law', 'dentistry', 'pharmacy', 'veterinary', 'nursing'] as const;
export const regulatedProfessions = professionIds.filter((id) => Object.values(recognitionPolicies).some((rules) => rules[id]));

export function credentialCountry(credential: Pick<Qualification, 'programId'>) {
  const program = programById.get(credential.programId);
  return program && institutionById.get(program.institutionId)?.countryId;
}

export function relevantCredential(profession: ProfessionId, credential: Qualification) {
  return professions[profession].jobs.some((id) => meetsJobQualification(jobById.get(id)!, credential)) ||
    professions[profession].specialties.some((id) => {
      const specialty = specialties[id];
      return !!specialty && recognizedCredential(specialty.level, specialty.tags, credential) &&
        specialty.tags.some((tag) => credential.careerEligibility.includes(tag));
    });
}

export function credentialCleared(life: Life, profession: ProfessionId, credential: Qualification, country = countryOf(life.character.city)) {
  const source = credentialCountry(credential);
  return !recognitionPolicies[country][profession] || !source || source === country ||
    !!life.international?.recognitions.some((entry) => entry.country === country && entry.profession === profession &&
      (entry.credential === credential.programId || entry.credential === undefined && credential.year <= entry.year));
}

export function needsRecognition(life: Life, id: string, country = countryOf(life.character.city)) {
  const profession = professionForJob(id);
  if (!profession || !recognitionPolicies[country][profession]) return false;
  const job = jobById.get(id)!;
  const credentials = life.academic.qualifications.filter((credential) => meetsJobQualification(job, credential));
  return credentials.length > 0 && !credentials.some((credential) => credentialCleared(life, profession, credential, country));
}

export function recognitionQuote(life: Life, profession: ProfessionId, program?: string, applicationId?: string) {
  const application = life.international?.applications.find(({ id }) => id === applicationId);
  const origin = countryOf(life.character.city);
  const country = application ? countryOf(application.city) : origin;
  const rule = recognitionPolicies[country][profession];
  const [years, minimum, share] = rule ?? [0, 0, 0];
  const fee = Math.round(policyForCountry(country).immigration.fee * share);
  const credentials = life.academic.qualifications.filter((credential) => {
    const source = credentialCountry(credential);
    return !!source && source !== country && relevantCredential(profession, credential) &&
      (!application || application.jobs?.some((offer) => offer.result === 'offered' && offer.expires >= life.year &&
        professionForJob(offer.jobId) === profession && meetsJobQualification(jobById.get(offer.jobId)!, credential)));
  });
  const credential = program ? credentials.find(({ programId }) => programId === program) :
    credentials.find((item) => !credentialCleared(life, profession, item, country)) ?? credentials[0];
  const recognized = !!credential && credentialCleared(life, profession, credential, country);
  const history = life.career.history.reduce((sum, job) => sum +
    (professionForJob(job.initialJobId) === profession ? job.endedYear - job.startedYear : 0), 0);
  const current = life.career.current;
  const experience = history + (current && professionForJob(current.initialJobId) === profession ? life.year - current.startedYear : 0);
  const assessment = Math.round((credential?.performance ?? life.character.attributes.smarts) * .5 +
    life.character.attributes.smarts * .3 + life.character.attributes.discipline * .2 + Math.min(8, experience * 2));
  const issue = life.pending || life.character.causeOfDeath ? 'Resolve the current life event first.' :
    applicationId && (!application || application.pathway !== 'employment' || application.origin !== origin ||
      (application.status !== 'conditional' && application.status !== 'approved') ||
      life.year > (application.decisionYear ?? application.year) + 2) ? 'A current immigration job offer is required.' :
    !rule ? 'This profession does not require credential recognition here.' :
    !credential ? 'An applicable qualification from another country is required.' :
    recognized ? 'This credential is already recognized.' :
    !application && currentResidency(life).type === 'Expired Residency' ? 'Renew your residency before requesting recognition.' :
    experience < years ? `Requires ${years} year(s) working in this profession.` :
    assessment < minimum ? `Credential assessment ${assessment}/${minimum}. Improve relevant competence or professional experience.` :
    life.character.bank < fee ? 'Your balance does not cover the fee.' : null;
  return { country, fee, issue, relevant: !!rule && !!credential, recognized, credential, years, assessment, minimum };
}

export function recognizeQualification(life: Life, profession: string, program?: string, application?: string) {
  const selected = regulatedProfessions.find((id) => id === profession);
  if (!selected) return 'Choose a regulated profession.';
  const quote = recognitionQuote(life, selected, program, application);
  if (quote.issue || !quote.credential) return quote.issue ?? 'Choose an eligible qualification.';
  const credential = quote.credential.programId;
  internationalState(life).recognitions.push({ country: quote.country, profession: selected, year: life.year, fee: quote.fee, credential,
    ...(application ? { application } : {}) });
  postTransaction(life, recognitionReceipt(quote.country, selected, credential), -quote.fee, 'training');
  recordNotice(life, 'career', 'Qualification Recognized',
    `${countries[quote.country].name} recognized my ${quote.credential.title} credential for ${professions[selected].title}.`);
  return null;
}

export function npcCredentialCleared(profile: NpcProfile, profession: ProfessionId, program: Program, country: CountryId) {
  return !recognitionPolicies[country][profession] || institutionById.get(program.institutionId)?.countryId === country ||
    !!profile.credentialRecognitions?.some((entry) => entry.country === country && entry.profession === profession && entry.program === program.id);
}

function foreignNpcQualification(person: Contact, profile: NpcProfile, job: Job) {
  const country = countryOf(person.city);
  const profession = professionForJob(job.id);
  const rule = profession && recognitionPolicies[country][profession];
  if (!profession || !rule || (!job.qualification && !job.tags.length)) return;
  const qualified = npcSpecialtyCredentials(person.age, profile).filter((program) => program.level !== 'equivalency' &&
    meetsJobQualification(job, { level: program.level, careerEligibility: program.careerEligibility }));
  if (qualified.some((program) => npcCredentialCleared(profile, profession, program, country))) return;
  const program = qualified[0];
  return program ? { country, profession, rule, program } : undefined;
}

export function npcNeedsRecognition(life: Life, person: Contact, profile: NpcProfile, job: Job) {
  return !!life.international?.npcResidences?.[person.id] && !!foreignNpcQualification(person, profile, job);
}

export function considerNpcRecognition(life: Life, person: Contact, profile: NpcProfile, openings: readonly Job[]) {
  if (migrantResidence(life, person)?.status === 'Expired Residency' ||
    profile.credentialRecognitions?.some(({ year }) => year === life.year)) return;
  for (const job of openings) {
    const candidate = foreignNpcQualification(person, profile, job);
    if (!candidate) continue;
    const { country, profession, rule: [years, minimum, share], program } = candidate;
    const experience = profile.professionalYears?.[profession] ?? 0;
    const fee = Math.round(policyForCountry(country).immigration.fee * share);
    const grades = profile.educationHistory?.find(({ program: id }) => id === program.id)?.grades ?? 58;
    const assessment = grades * .5 + profile.traits.ambition * .15 + profile.traits.confidence * .15 +
      profile.traits.discipline * .2 + Math.min(8, experience * 2);
    if (experience < years || assessment < minimum || profile.savings - profile.commitments < fee) continue;
    profile.savings -= fee;
    profile.credentialRecognitions = [...(profile.credentialRecognitions ?? []), { country, profession, program: program.id, year: life.year, fee }];
    remember(life, person, `Had their ${program.qualification} recognized in ${countries[country].name}.`);
    return;
  }
}
