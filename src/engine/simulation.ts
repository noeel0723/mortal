import { venueFor } from '../data/localVenues.ts';
import { advancePersonalStyle, applyStyle, finishStyleOnDeath, logStyle } from './personalStyle.ts';
import { eventById, events, firstClassroomPeerAvailable } from '../data/events.ts';
import { libraryEvents, libraryFriendEvent } from '../data/libraryEvents.ts';
import { academicActionIssue, advanceAcademics, chooseEducationPath, isTuitionDue, performAcademicAction } from './academics.ts';
import { answerAcademicDecision, isAcademicDecision, offerAcademicDecision } from './academicDecisions.ts';
import { activityStory } from './activityStories.ts';
import { adoptChild, advanceAdoption } from './adoption.ts';
import { accessoryIssue, applyAccessories, appearanceChanged, appearanceIssue, mergeAppearance, validFace, validHair } from './appearance.ts';
import { customizeBirthGenetics } from './geneticInheritance.ts';
import { advanceCareer, answerRecruitment, applyCareerEffect, closeCareerYear, endEmployment, performCareerAction, studyWorkload } from './career.ts';
import { endSportsOnDeath, performSportsAction, sportsEntryIssues, sportsParticipation, sportsSeasonTitle } from './sportsCareer.ts';
import { openFootballMarket } from './footballContracts.ts';
import { openBasketballMarket } from './basketballContracts.ts';
import { activeFootballInjury, finishFootballRecovery } from './footballInjury.ts';
import { activeBasketballInjury, finishBasketballRecovery } from './basketballInjury.ts';
import { reviewNationalSelection } from './footballNational.ts';
import { reviewBasketballNationalSelection } from './basketballNational.ts';
import { reflectFootballCoachInteraction } from './footballTeam.ts';
import { reflectBasketballCoachInteraction } from './basketballTeam.ts';
import { academyParticipationIssue, advanceFootballDevelopment, reconcileFootballLocation } from './footballDevelopment.ts';
import { advanceBasketballDevelopment, basketballYouthParticipationIssue, reconcileBasketballLocation } from './basketballDevelopment.ts';
import { performPetAction } from './pets.ts';
import { activeCaseIssue, closeJusticeOnDeath, performJusticeAction } from './justice.ts';
import { closePrisonBoundary, performPrisonAction, reconcilePrisonCare, settlePrisonYear } from './prison.ts';
import { activePrison, incarcerationIssue } from './prisonState.ts';
import { advanceCivilFinance, advanceVictimsAndCivil, closeUnavailableCivil } from './civilJustice.ts';
import { entertainmentLocationIssue, performEntertainment } from './entertainment.ts';
import { performLivingLaw, settleSupervision } from './livingLaw.ts';
import { advanceNpcJustice, introduceReleasedInmates, livingLawState, reassessLegalCare, reconcileNpcPetCare } from './npcJustice.ts';
import { advancePets } from './petProgress.ts';
import { advanceNpcPets } from './petHousehold.ts';
import { noteHouseholdPetChanges, syncPetOwners } from './petOwnership.ts';
import { offerPetEvent } from './petEvents.ts';
import { interviewEvent, jobOfferEvent } from './careerTypes.ts';
import { developChildInterests } from './childSkills.ts';
import { advanceConnections, applyConnection } from './connectionActions.ts';
import { searchDatingPool, updateDatingProfile } from './datingDiscovery.ts';
import { answerCasualFollowup } from './casualConnections.ts';
import { npcAnnualHealthDecay, recordContactDeath, recordPlayerDeath, respondToDeath, shouldNpcDieNaturally } from './death.ts';
import { captureAnnualFinances, settleAnnualCore, settleAnnualObligations } from './finance.ts';
import { postFreelanceAd } from './freelance.ts';
import { enqueueNotice, eventTitle, recordNotice, resultMeter } from './eventNotices.ts';
import { recordStudyPractice, studyPracticeBenefit } from './academicFeedback.ts';
import { hospitalizationIssue, isHospitalized, onMedicalLeave } from './medicalFunction.ts';
import { respondToMedicalCare } from './medicalCare.ts';
import { professionalEvent } from './careerTypes.ts';
import { finishProfessionalTraining } from './professionalDevelopment.ts';
import { answerProfessionalDecision, offerProfessionalDecision } from './professionalDecisions.ts';
import { relationshipResult, relationshipSnapshot, socialMood } from './activityEffects.ts';
import { applyFamilyDriving, offerFirstDrivingLessons } from './familyDriving.ts';
import {
  applyAskForCar, applyAskForMotorcycle, applyDriveVehicle, offerParentalVehicleGift, processDeferredParentalVehicleGift,
  respondToVehicleGift,
} from './vehicles.ts';
import { ageFamilyOpportunities, applyFamily, deliverPregnancies } from './familyLife.ts';
import { lastNameOf, respondToSurname } from './familyNames.ts';
import { applyFertility } from './fertility.ts';
import { advanceFriendships, friendshipExperience, friendshipResponse, friendshipStage } from './friendships.ts';
import { giveGift } from './gifts.ts';
import { advanceIllnesses, canStartIllness, startIllness, visitHealthcare } from './health.ts';
import { performMedical } from './advancedMedical.ts';
import { exertionInjury } from './medicalFunction.ts';
import { archivePatientCases } from './medicalRecords.ts';
import { playerPatient } from './healthTypes.ts';
import { applyHousehold, reconcileCustody } from './household.ts';
import { sharedHobbies, spendTimeOnHobby } from './hobbies.ts';
import { physicalSkill, skills } from '../data/skills.ts';
import { contactIssue, performRelationshipActivity, relationshipIssue } from './interactions.ts';
import { clamp, currentEventEntry, recentLifeEvents, record, recordLifeEvent, settleScheduledConsequences } from './journal.ts';
import { befriendLibraryGuest, visitLibrary } from './library.ts';
import { doDayTrip } from './lifestyle.ts';
import { activeGym, closeLifestyleYear, elapsedLifestyleContext, longTermAgingOffset, noteLifestyle, optionalLeisureBenefit, performAdvancedLifestyle } from './lifestyleProgress.ts';
import { advanceHobbyYear, noteHobbySelection, performPersonalHobby } from './personalHobbies.ts';
import { discloseRecreationPreference } from './npcRecreation.ts';
import { expireRecreationInvitation, offerRecreationInvitation, performSocialRecreation } from './socialRecreation.ts';
import { cloneLifestyle, physicalTrainingLoad } from './lifestyleState.ts';
import { doWellbeing, recoverAnnualStress, wellbeingIssue } from './wellbeing.ts';
import { advanceClubMemberships, advanceNeighborhood, performLocalSocial } from './localSocial.ts';
import { applyLove } from './love.ts';
import { changeIdentity } from './identity.ts';
import { advanceNpcLives, ageNewPeople, archiveInactiveNpcs, cloneSocial, closeChildDependency, isFamily, npcRandom, remember, settleNpcYear, syncNpcs } from './npcs.ts';
import { expireAfterparty, performNightlife } from './nightlife.ts';
import { selectPassport, startVacation, updatePassport } from './vacations.ts';
import { advanceImmigration, applyForImmigration, emigrate, reviewImmigration } from './migration.ts';
import { updateImmigrationEvidence } from './immigrationEvidence.ts';
import { naturalize, updateResidence } from './residency.ts';
import { recognizeQualification } from './qualificationRecognition.ts';
import { finishVacation } from './vacationExperience.ts';
import { travelEvent } from './travelTypes.ts';
import { accountForEnergyRecovery, recoverNightlifeEnergy } from './nightlifeFatigue.ts';
import { progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { giftAsset } from './assetGifts.ts';
import { applyPropertyAction, movingAge } from './property.ts';
import { performHouseAddAmenity, performHouseUseAmenity, performVehicleRideTogether } from './propertyExperiences.ts';
import { advanceAppearance, cancelConsultation, closeAppearanceOnDeath, consultSurgery, finishSurgery, performSurgery, personalCareState } from './plasticSurgery.ts';
import { seededRandom } from './random.ts';
import { advanceReproductiveHealth, cloneReproductiveHealth } from './reproductiveHealth.ts';
import { relocate } from './relocation.ts';
import { conversationStory } from './relationshipStories.ts';
import { spendTimeWithAll } from './relationshipTime.ts';
import { answerSocialEvent, applyIntimacy, isSocialEvent, offerSocialEvent } from './socialEvents.ts';
import { activeFor, advanceEarlyConnections, advanceRelationships, applyRelationshipCare, inPersonIssue, openConcern, recordSocialExperience, relationshipMemory, successfulContact, takingSpace, trackConnection } from './relationships.ts';
import { currentClass, findContact, isPeer, isSchoolStage } from './school.ts';
import { ageSkills, cloneSkills, incidentalPractice, setHobby, trainSkill } from './skills.ts';
import { developAcademicSkills } from './skillIntegration.ts';
import { holdShowcase } from './skillShowcases.ts';
import { advanceWorkplace, advanceWorkplaceDepartures, ageWorkplace, canMakeFriend, coworkerAcquaintanceThreshold, isWorkContact, reconcileLegacyWorkplace } from './workplace.ts';
import { answerWorkplaceDecision, isWorkplaceEvent, offerWorkplaceDecision } from './workplaceEvents.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { advanceSocialGraph, introduceThroughFriend } from './socialGraph.ts';
import { progressWorlds } from './internationalWorld.ts';
import { cloneWealth, performWealth, recordValuation } from './wealth.ts';
import { cloneLegacy, updateWill } from './legacy.ts';
import { advanceBusiness, cloneBusiness, closeBusinessOnDeath, performBusinessAction } from './business.ts';
import { advanceFame, cloneFame, maybeAnnounceOfficialFame, performFameAction } from './fame.ts';
import { advanceAdultLife, cloneAdult, performAdultAction } from './adultLife.ts';
import { advanceAlimonyAndAffairs, resolveDivorceSettlement } from './divorceSettlement.ts';
import { advanceCombat, cloneCombat, performCombatAction } from './combat.ts';
import { advanceSocialMedia, cloneSocialMedia, performSocialMediaAction } from './socialMedia.ts';
import { advancePolitics, clonePolitics, closePoliticsOnDeath, performPoliticsAction } from './politics.ts';
import { advanceSyndicate, cloneSyndicate, closeSyndicateOnDeath, performSyndicateAction } from './syndicate.ts';
import { advanceService, cloneService, closeServiceOnDeath, performServiceAction } from './service.ts';
import { advanceLuxury, cloneLuxury, performLuxuryAction } from './luxury.ts';
import { advanceRoyalty, cloneRoyalty, closeRoyaltyOnDeath, performRoyaltyAction } from './royalty.ts';
import { advanceBrandEmpire, cloneBrandEmpire, performBrandEmpireAction } from './brandEmpire.ts';
import { advanceSpace, cloneSpace, closeSpaceOnDeath, performSpaceAction } from './space.ts';
import { advanceMogul, cloneMogul, performMogulAction } from './mogul.ts';
import { advanceWorldEra, cloneWorldEra } from './worldEras.ts';
import { respondSportsAward } from './sportsAwards.ts';
import { stats } from './types.ts';
import type { Action, Contact, Effect, Life, LifeEvent, LifeNotice } from './types.ts';

export const maxAge = 115;

export const activities = {
  'go-to-library': { age: 5, effects: { smarts: 2, happiness: 1 }, title: 'Library Visit', meter: 'smarts' },
  study: { age: 6, effects: { discipline: 1, stress: 1, energy: -3 }, title: 'Study Session', meter: 'discipline' },
  library: { age: 6, effects: { smarts: 2, energy: -1 }, title: 'School Library Visit', meter: 'smarts' },
  socialize: { age: 6, effects: { happiness: 3 }, title: 'Time with Classmates', meter: 'happiness' },
  extracurricular: { age: 6, effects: { discipline: 2, happiness: 2 }, title: 'Club Activity', meter: 'discipline' },
  'academic-talk': { age: 6, effects: { stress: -2 }, title: 'Academic Feedback', meter: 'stress' },
  exams: { age: 6, effects: { discipline: 1, stress: 3, energy: -4 }, title: 'Exam Practice', meter: 'discipline' },
} as const;
type Activity = Extract<Action, { type: 'activity' }>['activity'];

const academicEffects = {
  study: { performance: 3, attendance: 1, stress: 3 },
  library: { performance: 1, attendance: 0, stress: -3 },
  socialize: { performance: 0, attendance: 2, stress: -6 },
  exams: { performance: 4, attendance: 0, stress: 5 },
} as const;
type AcademicActivity = keyof typeof academicEffects;

export function isAcademicActivity(activity: Activity): activity is AcademicActivity {
  return Object.hasOwn(academicEffects, activity);
}

const importantYearlyNotices = new Set([
  'Graduation', 'School Year Repeated', 'Academic Dismissal', 'Enrollment Terminated', 'Scholarship Warning', 'Scholarship Ended',
  'Promotion', 'Demotion', 'Dismissal', 'Layoff', 'Conditional Job Offer', 'Admission Offer',
  'Pregnancy', 'Pregnancy Loss', 'A New Sibling', 'Adoption Day', 'Serious Diagnosis', 'Serious Symptoms', 'Symptoms Worsened', 'Hospital Admission', 'Treatment Plan Paused',
  'Victim Incident', 'Civil Dispute', 'Prison Admission', 'Released on Parole', 'Sentence Completed',
  'A Family Wedding', 'Co-parenting Adjustment',
  'Adoption Application Closed', 'A Friendship Ended', 'Conditional Immigration Approval', 'Immigration Application Approved',
  'Their Decision',
  'Academy graduation', 'Academy place lost', 'Academy evaluation', 'Professional trial invitation', 'Scouting interest',
  'Youth basketball completed', 'Youth program place lost', 'Youth basketball evaluation', 'Basketball tryout invitation', 'Basketball scouting interest',
  'Football contract window',
  'Basketball free agency', 'Basketball trade market', 'First-Round Selection', 'Second-Round Selection', 'Went Undrafted',
  'Football injury', 'Football recovery', 'Lasting football impact', 'Football honors',
  'Basketball injury', 'Basketball recovery', 'Lasting athletic impact', 'Basketball honors',
  'International debut', 'International representation committed', 'National selection changed',
]);

function showYearlyNotice(life: Life, notice: LifeNotice) {
  if (notice.title === 'Graduation' && life.pending === 'graduation-plan') return false;
  const detail = notice.details;
  if (detail?.kind === 'death') {
    const person = findContact(life, detail.person);
    const latePartner = life.social.romances.some(({ person, ended }) => person === detail.person && ended === life.year) &&
      life.social.relationships[detail.person]?.endedBecause === 'death';
    return detail.person === 'self' || isFamily(life, detail.person) || latePartner ||
      !!(person && 'friend' in person && person.friend && (person.bond.affection >= 70 || friendshipStage(life, person) === 'best'));
  }
  if (detail && detail.kind !== 'enjoyment') return true;
  const invitation = life.socialRecreation?.invitation;
  return notice.title === sportsSeasonTitle || importantYearlyNotices.has(notice.title) ||
    (invitation?.status === 'pending' && invitation.entry === notice.entry);
}

function catalogContextValid(life: Life, event: LifeEvent, participant?: Contact) {
  const age = life.character.age;
  if (life.character.causeOfDeath || age < event.ages[0] || age > event.ages[1] || life.travel?.active || isHospitalized(life)) return false;
  if (activePrison(life) && !event.illness) return false;
  if (event.illness && (!canStartIllness(life, event.illness) || life.illnesses.some(({ patient, started }) => patient === playerPatient && started === life.year))) return false;
  if (event.category === 'school' && event.id !== 'class-reunion') {
    const enrollment = life.academic.enrollment;
    if (!enrollment || !isSchoolStage(enrollment.level) || isTuitionDue(enrollment)) return false;
    if (event.id === 'first-classroom' && participant &&
      (!firstClassroomPeerAvailable(life, participant) || !currentClass(life).some((person) => person.id === participant.id && isPeer(person)))) return false;
  }
  const participantAvailable = participant ? participant.alive : !event.participant || event.allowWithoutParticipant === true;
  return participantAvailable && (event.eligible?.(life) ?? true);
}

function beginCatalogEvent(life: Life, event: LifeEvent, person?: Contact) {
  if (event.illness) {
    if (!startIllness(life, event.illness, undefined, event.id === 'old-injury' ? event.text : undefined)) return;
    life.journal.at(-1)!.event = event.id;
  } else {
    recordLifeEvent(life, event, event.narrative?.(life, person) ?? event.text, person?.id);
    if (event.choices) life.pending = event.id;
    if (event.careerEffects) applyCareerEffect(life, event.careerEffects);
  }
  if (!life.seen.includes(event.id)) life.seen.push(event.id);
}

function offerCatalogEvent(life: Life, random: ReturnType<typeof seededRandom>) {
  const recent = recentLifeEvents(life);
  const previous = recent[0];
  const seen = new Set(life.seen);
  const candidates = events.flatMap((event) => {
    if (event.probability <= 0 || event.probability >= 1 || life.character.age < event.ages[0] || life.character.age > event.ages[1] ||
      (event.cooldown ? recent.some((entry) => entry.event === event.id && life.character.age - entry.age < event.cooldown!) : seen.has(event.id))) return [];
    const person = event.participant?.(life, event.id, recent);
    if (!catalogContextValid(life, event, person)) return [];
    const repeatedCategory = previous?.category === event.category && life.character.age - previous.age <= 2;
    const repeatedPerson = !!person && previous?.participant === person.id && life.character.age - previous.age <= 2;
    const weight = Math.min(.8, event.probability * (event.modifier?.(life) ?? 1)) * (repeatedCategory ? .65 : 1) * (repeatedPerson ? .5 : 1);
    return [{ event, person, weight }];
  });
  const total = candidates.reduce((sum, { weight }) => sum + weight, 0);
  // The unused part of the draw remains a quiet outcome, even with a small eligible pool.
  let draw = random.next() * Math.max(1.4, total);
  const picked = candidates.find(({ weight }) => (draw -= weight) < 0);
  if (picked) beginCatalogEvent(life, picked.event, picked.person);
}

function offerAnnualOpportunity(life: Life, employmentLeave: boolean, incarceratedYear: boolean) {
  if (life.pending || life.character.causeOfDeath || isHospitalized(life) || life.travel?.active) return;
  const random = npcRandom(life, 'annual-life-opportunity', life.year);
  if (random.next() >= .62) return;
  if (incarceratedYear || activePrison(life)) {
    if (activePrison(life)) offerCatalogEvent(life, random);
    return;
  }
  const offers = [
    () => offerCatalogEvent(life, random),
    () => { if (life.academic.enrollment) offerAcademicDecision(life, life.academic.enrollment, 'optional'); },
    () => {
      if (employmentLeave) return;
      offerProfessionalDecision(life);
      if (!life.pending) offerWorkplaceDecision(life);
    },
    () => offerSocialEvent(life, 'opportunity'),
    () => offerPetEvent(life),
    () => offerRecreationInvitation(life),
  ];
  const start = random.integer(0, offers.length - 1);
  const before = life.journal.length;
  for (let offset = 0; offset < offers.length; offset++) {
    offers[(start + offset) % offers.length]!();
    if (life.pending || life.journal.length !== before) break;
  }
}

function offerGraduationPlan(life: Life) {
  if (life.pending || life.character.causeOfDeath || activePrison(life) || life.seen.includes('graduation-plan') ||
    life.academic.path !== 'undecided' || !!life.academic.enrollment ||
    !life.academic.qualifications.some(({ level, year }) => level === 'high-school' && life.year - year <= 1)) return;
  beginCatalogEvent(life, eventById.get('graduation-plan')!);
}

function offerGuaranteedDecisions(life: Life) {
  offerGraduationPlan(life);
  if (life.pending || life.seen.includes('first-classroom')) return;
  const event = eventById.get('first-classroom')!;
  if (!catalogContextValid(life, event)) return;
  const peer = event.participant?.(life, event.id, recentLifeEvents(life));
  if (peer) {
    beginCatalogEvent(life, event, peer);
    return;
  }
  const enrollment = life.academic.enrollment!;
  if (enrollment.startedYear < life.year || enrollment.yearsCompleted > 0) {
    recordLifeEvent(life, event, 'I took some time to get used to my primary school classroom.');
    life.seen.push(event.id);
  }
}

function finishLifeYear(life: Life, cause: string) {
  life.character.causeOfDeath = cause;
  settleSupervision(life);
  closePrisonBoundary(life);
  closeJusticeOnDeath(life);
  closeUnavailableCivil(life);
  livingLawState(life).lastYear = life.year;
  if (life.lifestyle?.gym) life.lifestyle.gym.status = 'cancelled';
  archivePatientCases(life, playerPatient);
  closeAppearanceOnDeath(life);
  finishStyleOnDeath(life);
  life.academic.gapUntil = null;
  life.pending = null;
  delete life.academic.decision;
  life.scheduled = [];
  endEmployment(life, 'died');
  endSportsOnDeath(life);
  closeBusinessOnDeath(life);
  closePoliticsOnDeath(life);
  closeSyndicateOnDeath(life);
  closeServiceOnDeath(life);
  closeRoyaltyOnDeath(life);
  closeSpaceOnDeath(life);
  deliverPregnancies(life);
  advanceAdoption(life);
  syncPetOwners(life);
  expireRecreationInvitation(life);
  life.notices = [];
  recordPlayerDeath(life, cause);
  recordValuation(life);
}

function ageUp(life: Life) {
  reconcileLegacyWorkplace(life);
  const random = seededRandom(life.random);
  const character = life.character;
  const elapsedAge = character.age;
  const incarceratedYear = !!activePrison(life);
  const employmentLeave = onMedicalLeave(life);
  const couldAttendAcademy = !!life.sports?.football?.academy && !academyParticipationIssue(life);
  const couldAttendBasketballYouth = !!life.sports?.basketball?.youth && !basketballYouthParticipationIssue(life);
  const elapsedFinances = captureAnnualFinances(life, incarceratedYear);
  const elapsedWorld = life.world;
  const elapsedCountries = { ...life.international?.archivedWorlds };
  const lifestyleContext = elapsedLifestyleContext(life);
  const walks = life.usedActions.filter((key) => key === 'repeat:walk').length;
  const physicalSessions = physicalTrainingLoad(life) + Math.min(2, Math.floor(walks / 2));
  recoverNightlifeEnergy(life);
  character.age += 1;
  life.year += 1;
  // Close the NPC period before aging or death. Final earnings stay in the NPC's balance; joint savings still close through the household settlement.
  const npcPeriod = settleNpcYear(life, elapsedWorld, elapsedCountries, elapsedFinances.household);
  recoverAnnualStress(life);
  const { health, stress, energy } = character.attributes;
  character.attributes.energy = Math.max(energy, clamp(Math.round(78 + health * .19 - stress * .14)));
  const age = character.age;
  const naturalHealthChange = age < 18 ? random.integer(0, 1) : age < 45 ? random.integer(-1, 1) :
    age < 66 ? random.integer(-2, 0) : random.integer(-4, -1);
  const lifestyleOffset = longTermAgingOffset(life, naturalHealthChange);
  const completedActions = life.usedActions;
  life.usedActions = [];
  advanceConnections(life);
  delete life.social.datingCycle;
  ageSkills(life);
  character.attributes.health = clamp(character.attributes.health + naturalHealthChange + lifestyleOffset);
  const aged = new Set<string>();
  for (const person of life.family) {
    if (!person.alive || aged.has(person.id)) continue;
    aged.add(person.id);
    person.age += 1;
    const decay = npcAnnualHealthDecay(person.age);
    if (decay > 0) person.health = clamp(person.health - decay);
    if (shouldNpcDieNaturally(life, person, maxAge)) {
      recordContactDeath(life, person, person.health === 0 ? 'Declining health' : 'Natural causes', 'family', { happiness: -10, stress: 10 });
    }
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
  }
  for (const person of life.schoolContacts) {
    if (!person.alive || aged.has(person.id)) continue;
    aged.add(person.id);
    person.age += 1;
    const decay = npcAnnualHealthDecay(person.age);
    if (decay > 0) person.health = clamp(person.health - decay);
    if (shouldNpcDieNaturally(life, person, maxAge)) {
      recordContactDeath(life, person, person.health === 0 ? 'Declining health' : 'Natural causes', 'school');
    }
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
  }
  for (const person of life.communityFriends) {
    if (!person.alive || aged.has(person.id)) continue;
    aged.add(person.id);
    person.age += 1;
    const decay = npcAnnualHealthDecay(person.age);
    if (decay > 0) person.health = clamp(person.health - decay);
    if (shouldNpcDieNaturally(life, person, maxAge)) {
      recordContactDeath(life, person, person.health === 0 ? 'Declining health' : 'Natural causes', 'community', { happiness: -5 });
    }
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
  }
  ageWorkplace(life, maxAge, aged);
  ageNewPeople(life, maxAge, aged);
  reassessLegalCare(life);
  if (incarceratedYear) {
    reconcilePrisonCare(life);
    settlePrisonYear(life);
  }
  reconcileCustody(life);
  advanceNpcJustice(life, false);
  reassessLegalCare(life);
  if (incarceratedYear) reconcilePrisonCare(life);
  // Annual Financial Settlement — Tiers 1–3: Income → Mandatory Deductions → Essential Expenses.
  const annualSettlement = settleAnnualCore(life, elapsedAge, incarceratedYear, npcPeriod.income, elapsedFinances);
  closeCareerYear(life);
  advanceBusiness(life, elapsedWorld);
  advanceFame(life);
  advanceAdultLife(life);
  advanceAlimonyAndAffairs(life);
  advanceCombat(life);
  advanceSocialMedia(life);
  advancePolitics(life);
  advanceSyndicate(life);
  advanceService(life);
  advanceLuxury(life);
  advanceRoyalty(life);
  advanceBrandEmpire(life);
  advanceSpace(life);
  advanceMogul(life);
  advanceWorldEra(life);
  progressWorlds(life);
  // Tier 4 — Essential Care (medical treatment plans/coverage & pet care) before non-essential obligations.
  const activeInjuryBefore = activeFootballInjury(life);
  const activeBasketInjuryBefore = activeBasketballInjury(life);
  const medicalCause = advanceIllnesses(life, age < maxAge);
  finishFootballRecovery(life, activeInjuryBefore);
  finishBasketballRecovery(life, activeBasketInjuryBefore);
  reassessLegalCare(life);
  advanceReproductiveHealth(life);
  reconcileNpcPetCare(life);
  advancePets(life, elapsedWorld, elapsedCountries);
  // Tier 5 — Financial Obligations (unpaid taxes, living arrears, child support, loans).
  settleAnnualObligations(life, annualSettlement);
  settleScheduledConsequences(life);
  advanceNpcLives(life, npcPeriod);
  closeChildDependency(life, elapsedFinances.household);
  reconcileCustody(life);
  archiveInactiveNpcs(life);
  advanceNeighborhood(life);
  advanceClubMemberships(life);
  advanceSocialGraph(life);
  developChildInterests(life);
  const dies = character.attributes.health === 0 || age >= maxAge ||
    (age >= 72 && random.next() < (age - 69) / 650 + (100 - character.attributes.health) / 1800);
  if (dies) {
    finishLifeYear(life, character.attributes.health === 0 ? medicalCause ?? 'Declining health' : 'Natural causes');
    life.random = random.state;
    return;
  }
  closeLifestyleYear(life, elapsedWorld, physicalSessions, lifestyleContext);
  advanceHobbyYear(life);
  advanceAppearance(life);
  advancePersonalStyle(life);
  if (!incarceratedYear) studyWorkload(life);
  deliverPregnancies(life);
  advanceAdoption(life);
  if (!incarceratedYear) offerFirstDrivingLessons(life);
  if (!incarceratedYear) ageFamilyOpportunities(life);
  const graduated = incarceratedYear ? { highSchool: false, highSchoolEquivalent: false } : advanceAcademics(life, random, completedActions);
  if (!incarceratedYear) finishProfessionalTraining(life);
  advanceWorkplaceDepartures(life);
  advanceCareer(life, random, employmentLeave);
  if (character.attributes.health === 0) {
    finishLifeYear(life, 'Declining health');
    life.random = random.state;
    return;
  }
  advanceImmigration(life);
  reviewNationalSelection(life);
  reviewBasketballNationalSelection(life);
  if (life.sports?.contracts.some((c) => c.sport === 'football')) openFootballMarket(life, sportsParticipation(life, 'football').status);
  if (life.sports?.contracts.some((c) => c.sport === 'basketball')) openBasketballMarket(life, sportsParticipation(life, 'basketball').status);
  advanceFootballDevelopment(life, couldAttendAcademy, sportsEntryIssues(life, 'football', false).length === 0);
  advanceBasketballDevelopment(life, couldAttendBasketballYouth, sportsEntryIssues(life, 'basketball', false).length === 0);
  advanceWorkplace(life);
  if (age === movingAge && !incarceratedYear) {
    record(life, 'life', 'I reached the age when I could start looking for a place of my own under Housing.');
  }
  if (graduated.highSchool && !life.seen.includes('graduation-photo')) {
    const photo = eventById.get('graduation-photo')!;
    beginCatalogEvent(life, photo);
  }
  for (const id of ['first-steps', 'first-word']) {
    const event = eventById.get(id)!;
    if (!life.seen.includes(id) && age >= event.ages[0] && age <= event.ages[1]) beginCatalogEvent(life, event);
  }
  if (!incarceratedYear) offerGuaranteedDecisions(life);
  advanceRelationships(life);
  reconcileCustody(life);
  advanceFriendships(life);
  advanceEarlyConnections(life);
  syncPetOwners(life);
  advanceNpcPets(life);
  if (incarceratedYear) closePrisonBoundary(life);
  if (livingLawState(life).lastYear !== life.year) {
    settleSupervision(life);
    introduceReleasedInmates(life);
    advanceCivilFinance(life);
    advanceVictimsAndCivil(life, advanceNpcJustice(life, true, false), !incarceratedYear);
    livingLawState(life).lastYear = life.year;
  }
  expireRecreationInvitation(life);
  const priorNotices = life.notices.length;
  if (!incarceratedYear && !activePrison(life) && !isHospitalized(life)) {
    offerSocialEvent(life, 'relationship');
    offerParentalVehicleGift(life, graduated.highSchool);
  }
  if (life.notices.length === priorNotices) offerAnnualOpportunity(life, employmentLeave, incarceratedYear);
  recordValuation(life);
  life.random = random.state;
}

export function activityIssue(life: Life, activity: Activity) {
  if (activity === 'rest' || activity === 'walk') return wellbeingIssue(life, activity);
  if (activity === 'extracurricular') {
    const club = life.academic.enrollment?.extracurricular;
    return club ? academicActionIssue(life, { type: 'school-club', action: 'practice', club }) : 'Join an activity first.';
  }
  const entry = activities[activity];
  if (life.character.age < entry.age) return `Available from age ${entry.age}.`;
  if (activity === 'go-to-library') return entertainmentLocationIssue(life, 4);
  if (isAcademicActivity(activity) || activity === 'academic-talk') {
    const enrollment = life.academic.enrollment;
    if (!enrollment) return 'Only available while attending school or a program.';
    if (isTuitionDue(enrollment)) return 'Pay this year’s tuition to attend.';
    if (activity === 'study' || activity === 'library' || activity === 'exams') {
      if (!studyPracticeBenefit(life, activity)) return 'Further practice adds no academic benefit this year.';
      if (activity === 'study') return (enrollment.studyEffort ?? 0) >= 3 ? 'You have finished your study sessions for this school year.' : null;
    }
    if (activity === 'academic-talk') {
      const adviser = currentClass(life).find((person) => person.alive && !isPeer(person));
      return adviser ? relationshipIssue(life, adviser, 'academic-help') : 'Your adviser is unavailable.';
    }
    if (activity === 'socialize' && !currentClass(life).some((person) => person.alive && isPeer(person))) return 'No classmates are available.';
    if (activity !== 'socialize' && life.usedActions.includes(activity)) return 'Already done this year.';
  }
  return null;
}

export function talkIssue(life: Life, id: string) {
  const person = findContact(life, id);
  if (!person) return 'This person is no longer available.';
  const issue = contactIssue(life, person);
  if (issue) return issue;
  if (takingSpace(life, id)) return 'They’ve asked for time apart.';
  if (activeFor(life, id) && inPersonIssue(life, person)) return 'Call or video call when you’re apart.';
  if (life.character.age < 3) return 'Available from age 3.';
  if (person.age < 3) return 'They are too young for a conversation.';
  return null;
}

export function befriendIssue(life: Life, id: string) {
  const person = findContact(life, id);
  if (!person || !('friend' in person) || !canMakeFriend(person)) return 'You can only befriend a classmate or co-worker.';
  if (Math.min(life.character.age, person.age) < 5) return 'Available when both of you are at least age 5.';
  if (person.friend && friendshipStage(life, person) !== 'former') return 'You are already friends.';
  const issue = contactIssue(life, person);
  if (issue) return issue;
  if (isWorkContact(person) && !person.friend && person.bond.affection <= coworkerAcquaintanceThreshold) {
    return `Affection must be above ${coworkerAcquaintanceThreshold}% to become friends.`;
  }
  return null;
}

export function advance(previous: Life, action: Action, appearanceIssueFor?: (life: Life, action: Action) => string | undefined):
  { life: Life; error?: never } | { error: string; life?: never } {
  if (action.type === 'acknowledge-event') {
    const notice = previous.notices[0];
    if (previous.pending || notice?.entry !== action.entry) return { error: 'This event is no longer available.' };
    if (!previous.character.causeOfDeath && notice.details?.kind === 'death') return { error: 'Choose how to remember this person.' };
    if (notice.details?.kind === 'birth') {
      const life = structuredCloneLife(previous);
      const child = findContact(life, notice.details.person);
      if (child) child.birthSurname ??= lastNameOf(child);
      life.notices.shift();
      return { life };
    }
    return { life: { ...previous, notices: previous.notices.slice(1) } };
  }
  if (previous.character.causeOfDeath) return { error: 'This life has already ended.' };
  if (previous.pending && action.type !== 'choose') return { error: 'Resolve the pending decision first.' };
  if (previous.sports?.offer && (action.type === 'age' || (!previous.pending && !previous.notices.length &&
      action.type !== 'sports-offer' && action.type !== 'sports-negotiate' && action.type !== 'basketball-negotiate'))) {
    return { error: 'Respond to the sports contract offer first.' };
  }
  if (previous.sports?.football?.academyOffer &&
      (action.type === 'age' || (!previous.notices.length && action.type !== 'football-academy-offer' && action.type !== 'choose'))) {
    return { error: 'Respond to the academy offer first.' };
  }
  if (previous.sports?.basketball?.youthOffer &&
      (action.type === 'age' || (!previous.notices.length && action.type !== 'basketball-youth-offer' && action.type !== 'choose'))) {
    return { error: 'Respond to the youth basketball offer first.' };
  }
  if (action.type === 'age' && action.expectedYear !== undefined && action.expectedYear !== previous.year) {
    return { error: 'This year has already been processed.' };
  }
  const nationalCall = previous.sports?.national?.call;
  if (action.type === 'age' && nationalCall?.year === previous.year && !nationalCall.accepted) {
    return { error: 'Respond to the national team call-up first.' };
  }
  const basketballNationalCall = previous.sports?.basketball?.national?.call;
  if (action.type === 'age' && basketballNationalCall?.year === previous.year && !basketballNationalCall.accepted) {
    return { error: 'Respond to the national basketball call-up first.' };
  }
  const decliningSportsOffer = (action.type === 'sports-offer' || action.type === 'football-academy-offer' ||
    action.type === 'basketball-youth-offer' || action.type === 'football-market-offer' || action.type === 'basketball-market-offer') && !action.accept;
  const sportsWithdrawal = (action.type === 'sports-leave' && action.retire) ||
    (action.type === 'football-call-up' && !action.accept) || action.type === 'football-international-retire' ||
    (action.type === 'basketball-call-up' && !action.accept) || action.type === 'basketball-international-retire';
  const custodyIssue = decliningSportsOffer || sportsWithdrawal || action.type === 'football-academy-leave' || action.type === 'basketball-youth-leave' ? undefined :
    incarcerationIssue(previous, action) ?? hospitalizationIssue(previous, action);
  if (custodyIssue) return { error: custodyIssue };
  const compatibilityIssue = appearanceIssueFor?.(previous, action);
  if (compatibilityIssue) return { error: compatibilityIssue };
  const life = structuredCloneLife(previous);
  switch (action.type) {
    case 'sports-trial': case 'sports-offer': case 'sports-train': case 'sports-leave':
    case 'sports-negotiate': case 'football-market-offer': case 'football-transfer-request':
    case 'football-national-choice': case 'football-call-up': case 'football-international-retire':
    case 'football-team-meet': case 'football-coach-review':
    case 'football-position': case 'football-academy-trial': case 'football-academy-offer':
    case 'football-academy-train': case 'football-academy-leave':
    case 'basketball-position': case 'basketball-train':
    case 'basketball-draft': case 'basketball-negotiate': case 'basketball-market-offer': case 'basketball-trade-request':
    case 'basketball-national-choice': case 'basketball-call-up': case 'basketball-international-retire':
    case 'basketball-team-meet': case 'basketball-coach-feedback': case 'basketball-coach-playing-time':
    case 'basketball-youth-tryout': case 'basketball-youth-offer':
    case 'basketball-youth-train': case 'basketball-youth-leave': {
      const issue = performSportsAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'victim-report': case 'civil-file': case 'civil-settlement': case 'civil-counsel':
    case 'civil-hearing': case 'civil-payment': case 'npc-legal-contact': case 'record-relief': {
      const issue = performLivingLaw(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'prison-activity': case 'prison-inmate': case 'prison-job': case 'prison-course': case 'prison-contact': case 'prison-parole': {
      const issue = performPrisonAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'commit-offense': case 'respond-police': case 'select-legal-representation': case 'respond-charge':
    case 'attend-court': case 'pay-legal-obligation': case 'ask-legal-support': {
      const issue = performJusticeAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'acquire-pet': case 'rename-pet': case 'interact-pet': case 'rehome-pet': case 'ask-parent-pet':
    case 'meet-pet': case 'transfer-pet': case 'pet-vet': {
      const issue = performPetAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'post-freelance-ad': {
      const issue = postFreelanceAd(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'passport': case 'select-passport': case 'book-vacation': {
      const issue = action.type === 'passport' ? updatePassport(life, action.change, action.country) :
        action.type === 'select-passport' ? selectPassport(life, action.country) : startVacation(life, action.booking, action.plan);
      if (issue) return { error: issue };
      break;
    }
    case 'immigration-apply': case 'immigration-decide': case 'immigration-withdraw': case 'emigrate':
    case 'immigration-interview': case 'immigration-study':
    case 'residency-service': case 'naturalize': case 'recognize-qualification': {
      const issue = action.type === 'immigration-apply' ? applyForImmigration(life, action.city, action.pathway) :
        action.type === 'immigration-interview' || action.type === 'immigration-study' ? updateImmigrationEvidence(life, action) :
        action.type === 'emigrate' ? emigrate(life, action.id, action.members, action.vehicles, action.pets) :
        action.type === 'residency-service' ? updateResidence(life, action.service, action.member) :
        action.type === 'naturalize' ? naturalize(life, action.release) :
        action.type === 'recognize-qualification' ? recognizeQualification(life, action.profession, action.credential, action.application) :
        reviewImmigration(life, action.id, action.type === 'immigration-withdraw');
      if (issue) return { error: issue };
      break;
    }
    case 'set-gender-identity': case 'set-sexuality': case 'change-name': {
      const issue = changeIdentity(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'lifestyle-routine': case 'fitness-session': case 'gym': case 'personal-leisure': case 'lifestyle-together': {
      const issue = performAdvancedLifestyle(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'entertainment': {
      const issue = performEntertainment(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'share-entertainment': case 'recreation-invitation': case 'share-project': {
      const issue = performSocialRecreation(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'pin-interest': case 'hobby-time': case 'start-project': case 'manage-project': {
      const issue = performPersonalHobby(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'nightlife': {
      const issue = performNightlife(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'respond-death': {
      const issue = respondToDeath(life, action.entry, action.response);
      if (issue) return { error: issue };
      break;
    }
    case 'respond-casual': {
      const issue = answerCasualFollowup(life, action.entry, action.response);
      if (issue) return { error: issue };
      break;
    }
    case 'respond-medical': {
      const issue = respondToMedicalCare(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'neighborhood': case 'community': case 'library-visit': {
      const issue = performLocalSocial(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'social-introduction': {
      const issue = introduceThroughFriend(life, action.person);
      if (issue) return { error: issue };
      break;
    }
    case 'respond-family': {
      const notice = life.notices[0];
      const detail = notice?.details;
      if (notice?.entry !== action.entry || !detail) return { error: 'This family event is no longer available.' };
      if (detail.kind === 'birth' || detail.kind === 'wedding-names') {
        const issue = respondToSurname(life, detail.kind, detail.person, action.response);
        if (issue) return { error: issue };
      } else if (detail.kind === 'driving-lesson') {
        if (action.response === 'teach') {
          const issue = applyFamilyDriving(life, { type: 'family-driving', mode: 'teach', person: detail.person, asset: detail.asset }, true);
          if (issue) return { error: issue };
        } else if (action.response !== 'later') return { error: 'Choose whether to give a lesson.' };
      } else if (detail.kind === 'car-gift' || detail.kind === 'motorcycle-gift') {
        const issue = respondToVehicleGift(life, detail, action.response);
        if (issue) return { error: issue };
      } else return { error: 'This family event is no longer available.' };
      life.notices.shift();
      break;
    }
    case 'family-driving': {
      const issue = applyFamilyDriving(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'age': {
      const issue = activeCaseIssue(life);
      if (issue) return { error: issue };
      const firstNewEntry = life.journal.length;
      ageUp(life);
      life.notices = life.notices.filter((notice) => notice.entry < firstNewEntry || showYearlyNotice(life, notice));
      break;
    }
    case 'relocate': {
      const issue = relocate(life, action.city);
      if (issue) return { error: issue };
      break;
    }
    case 'healthcare': {
      const issue = visitHealthcare(life, action.visit);
      if (issue) return { error: issue };
      break;
    }
    case 'medical': {
      const issue = performMedical(life, action.visit);
      if (issue) return { error: issue };
      break;
    }
    case 'train-skill': case 'set-hobby': {
      const issue = action.type === 'train-skill' ? trainSkill(life, action.skill, action.method) : setHobby(life, action.skill, action.enabled);
      if (issue) return { error: issue };
      if (action.type === 'set-hobby') noteHobbySelection(life, action.skill, action.enabled);
      if (action.type === 'train-skill' && action.skill === 'fitness' && action.method === 'coaching' && activeGym(life)?.id === 'premium') {
        life.lifestyle!.current.costs += previous.character.bank - life.character.bank;
      }
      if (action.type === 'train-skill' && physicalSkill(action.skill)) exertionInjury(life, 12, action.skill);
      break;
    }
    case 'skill-showcase': case 'lifestyle': {
      const issue = action.type === 'skill-showcase' ? holdShowcase(life, action.skill) : action.activity === 'day-trip' ? doDayTrip(life) :
        doWellbeing(life, action.activity, action.activity === 'movie' ? action.film : undefined, undefined,
          action.activity === 'movie' ? action.ticket : undefined, action.activity === 'movie' ? action.sequence : undefined);
      if (issue) return { error: issue };
      if (life.journal.length === previous.journal.length) return { life: previous };
      if (action.type === 'lifestyle' && action.activity !== 'day-trip' && action.activity !== 'meditate' && action.activity !== 'movie' && action.activity !== 'park') {
        const habit = action.activity === 'exercise' ? 'physical' :
          action.activity === 'balanced-meal' ? 'nutrition' : 'recreation';
        noteLifestyle(life, habit, previous.character.bank - life.character.bank);
      }
      break;
    }
    case 'share-hobby': {
      const person = findContact(life, action.person);
      if (!person) return { error: 'This person is unavailable.' };
      const issue = spendTimeOnHobby(life, person, action.skill);
      if (issue) return { error: issue };
      break;
    }
    case 'buy-asset': case 'rent-home': case 'ask-for-home': case 'move-into-home': case 'manage-asset': {
      const issue = applyPropertyAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'gift-asset': {
      const issue = giftAsset(life, action.id, action.person);
      if (issue) return { error: issue };
      break;
    }
    case 'drive-vehicle': {
      const issue = applyDriveVehicle(life, action.id);
      if (issue) return { error: issue };
      break;
    }
    case 'house-add-amenity': {
      const issue = performHouseAddAmenity(life, action.id, action.amenity);
      if (issue) return { error: issue };
      break;
    }
    case 'house-use-amenity': {
      const issue = performHouseUseAmenity(life, action.id, action.amenity);
      if (issue) return { error: issue };
      break;
    }
    case 'vehicle-ride-together': {
      const issue = performVehicleRideTogether(life, action.id, action.person);
      if (issue) return { error: issue };
      break;
    }
    case 'ask-for-car': {
      const issue = applyAskForCar(life, action.parent);
      if (issue) return { error: issue };
      break;
    }
    case 'ask-for-motorcycle': {
      const issue = applyAskForMotorcycle(life, action.parent);
      if (issue) return { error: issue };
      break;
    }
    case 'savings-transfer': case 'request-loan': case 'respond-loan': case 'repay-loan': case 'trade-fund': {
      const issue = performWealth(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'set-will': {
      const issue = updateWill(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'found-business':
    case 'business-staff':
    case 'business-pay':
    case 'business-strategy':
    case 'business-invest':
    case 'business-finance':
    case 'business-ceo-salary':
    case 'business-relocate':
    case 'business-ipo':
    case 'business-exit': {
      const issue = performBusinessAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'fame-start':
    case 'fame-switch':
    case 'fame-release':
    case 'fame-label':
    case 'fame-tour':
    case 'fame-audition':
    case 'fame-agent':
    case 'fame-post':
    case 'fame-sponsor':
    case 'fame-merch':
    case 'fame-pr':
    case 'respond-fame-crisis': {
      const issue = performFameAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'respond-sports-award': {
      const issue = respondSportsAward(life, action.entry, action.choice);
      if (issue) return { error: issue };
      break;
    }
    case 'divorce-settlement': {
      const issue = resolveDivorceSettlement(life, action.choice);
      if (issue) return { error: issue };
      break;
    }
    case 'fwb-propose':
    case 'fwb-search':
    case 'fwb-invite':
    case 'fwb-getaway':
    case 'fwb-rules':
    case 'fwb-dtr':
    case 'fwb-cohabit-start':
    case 'fwb-cohabit-end':
    case 'fwb-end':
    case 'adult-spicy-night':
    case 'adult-trio':
    case 'adult-after-hours':
    case 'adult-vip-nightlife':
    case 'adult-creator-start':
    case 'adult-creator-post':
    case 'adult-creator-tier':
    case 'adult-creator-close':
    case 'adult-sugar-start':
    case 'adult-sugar-date':
    case 'adult-sugar-gift':
    case 'adult-sugar-end':
    case 'adult-allure-style':
    case 'respond-adult-drama': {
      const issue = performAdultAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'combat-debut':
    case 'combat-camp':
    case 'combat-fight':
    case 'combat-promote':
    case 'combat-weight-class':
    case 'combat-retire': {
      const issue = performCombatAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'social-media-join':
    case 'social-media-post':
    case 'social-media-promote':
    case 'social-media-verify':
    case 'social-media-troll':
    case 'social-media-buy-followers':
    case 'social-media-delete': {
      const issue = performSocialMediaAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'politics-run':
    case 'politics-policy':
    case 'politics-rally':
    case 'politics-media':
    case 'politics-resign':
    case 'politics-dilemma': {
      const issue = performPoliticsAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'syndicate-join':
    case 'syndicate-operation':
    case 'syndicate-work':
    case 'syndicate-promote':
    case 'syndicate-informant':
    case 'syndicate-leave':
    case 'syndicate-dilemma': {
      const issue = performSyndicateAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'military-enlist':
    case 'military-drill':
    case 'military-deploy':
    case 'military-promote':
    case 'military-retire':
    case 'agency-apply':
    case 'agency-mission':
    case 'agency-cover':
    case 'agency-drill':
    case 'agency-promote':
    case 'agency-retire':
    case 'service-dilemma': {
      const issue = performServiceAction(life, action);
      if (issue) return { error: issue };
      if (life.character.causeOfDeath) finishLifeYear(life, life.character.causeOfDeath);
      break;
    }
    case 'luxury-buy':
    case 'luxury-maintain':
    case 'luxury-sell':
    case 'luxury-party':
    case 'luxury-jet-trip': {
      const issue = performLuxuryAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'royalty-gala':
    case 'royalty-service':
    case 'royalty-decree':
    case 'royalty-banquet':
    case 'royalty-ascend':
    case 'royalty-abdicate':
    case 'royalty-dilemma': {
      const issue = performRoyaltyAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'brand-sign-deal':
    case 'brand-launch':
    case 'brand-campaign':
    case 'brand-sell':
    case 'brand-publicist':
    case 'brand-paparazzi': {
      const issue = performBrandEmpireAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'space-apply':
    case 'space-train':
    case 'space-mission':
    case 'space-promote':
    case 'space-retire':
    case 'space-tourism':
    case 'space-dilemma': {
      const issue = performSpaceAction(life, action);
      if (issue) return { error: issue };
      if (life.character.causeOfDeath) finishLifeYear(life, life.character.causeOfDeath);
      break;
    }
    case 'mogul-found':
    case 'mogul-sign-talent':
    case 'mogul-drop-talent':
    case 'mogul-greenlight':
    case 'mogul-sell': {
      const issue = performMogulAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'dating-profile': {
      const issue = updateDatingProfile(life, action.profile);
      if (issue) return { error: issue };
      break;
    }
    case 'dating-match': {
      const issue = searchDatingPool(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'meet': {
      const { source } = action;
      const issue = source === 'date' || source === 'app' ? searchDatingPool(life, { type: 'dating-match', source }) :
        applyLove(life, { type: 'meet', source });
      if (issue) return { error: issue };
      break;
    }
    case 'romance': case 'wedding': {
      const issue = applyLove(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'intimacy': {
      const issue = applyIntimacy(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'relationship-care': {
      const issue = applyRelationshipCare(life, action);
      if (issue) return { error: issue };
      reflectFootballCoachInteraction(life, previous, action.person);
      reflectBasketballCoachInteraction(life, previous, action.person);
      break;
    }
    case 'connection': {
      const issue = applyConnection(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'household': {
      const issue = applyHousehold(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'plan-child': case 'parent-child': {
      const issue = applyFamily(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'adopt-child': {
      const issue = adoptChild(life, action.person, undefined, action.placement === 'immediate');
      if (issue) return { error: issue };
      break;
    }
    case 'fertility': {
      const issue = applyFertility(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'plastic-surgery': case 'consult-cosmetic': case 'cancel-cosmetic-consultation': case 'cosmetic-follow-up': {
      const issue = action.type === 'plastic-surgery' ? performSurgery(life, action.procedure, action.surgeon) :
        action.type === 'consult-cosmetic' ? consultSurgery(life, action.procedure, action.surgeon, action.target) :
          action.type === 'cosmetic-follow-up' ? finishSurgery(life) : cancelConsultation(life);
      if (issue) return { error: issue };
      break;
    }
    case 'choose': {
      const event = eventById.get(action.event);
      const choice = event?.choices?.find(({ id }) => id === action.choice);
      if (life.pending !== action.event || !choice) return { error: 'This decision is no longer available.' };
      life.pending = null;
      if (action.event === travelEvent) {
        const issue = finishVacation(life, action.choice, action.stop);
        if (issue) return { error: issue };
        break;
      }
      if (action.event === professionalEvent) {
        const issue = answerProfessionalDecision(life, action.choice);
        if (issue) return { error: issue };
        break;
      }
      if (isWorkplaceEvent(action.event)) {
        const issue = answerWorkplaceDecision(life, action.event, action.choice);
        if (issue) return { error: issue };
        break;
      }
      if (action.event === interviewEvent || action.event === jobOfferEvent) {
        const issue = answerRecruitment(life, action.event, action.choice);
        if (issue) return { error: issue };
        break;
      }
      if (isAcademicDecision(action.event)) {
        const issue = answerAcademicDecision(life, action.event, action.choice);
        if (issue) return { error: issue };
        break;
      }
      if (isSocialEvent(action.event)) {
        const issue = answerSocialEvent(life, action.event, action.choice);
        if (issue) return { error: issue };
        break;
      }
      const introduction = currentEventEntry(life, action.event);
      const participant = introduction?.participant ? findContact(life, introduction.participant) : undefined;
      if (event && event.id !== 'graduation-plan' && (introduction || event.id === 'first-classroom') &&
        ((introduction?.participant && !participant) || !catalogContextValid(life, event, participant))) {
        record(life, 'decision', 'The opportunity was no longer available by the time I could respond.');
        break;
      }
      const resolved = choice.resolve?.(life);
      const effectiveEffects = resolved?.effects ?? choice.effects;
      if (life.character.bank < -(effectiveEffects.bank ?? 0)) return { error: 'Your balance does not cover this choice.' };
      if (choice.academicPath) chooseEducationPath(life, choice.academicPath);
      if (choice.academicPath === 'workforce' && !life.career.current && life.career.retiredYear === null) life.career.seeking = true;
      if (choice.careerEffects) applyCareerEffect(life, choice.careerEffects);
      const outcome = resolved?.outcome ?? (action.event === libraryFriendEvent && choice.id === 'befriend' ? befriendLibraryGuest(life) : choice.outcome);
      if (event?.id === 'first-classroom' && choice.id === 'join' && participant?.alive) {
        successfulContact(life, participant);
        relationshipMemory(life, participant.id, 'experience', 3);
      }
      const libraryStat = libraryEvents.some(({ id }) => id === action.event)
        ? stats.find((stat) => effectiveEffects[stat] !== undefined) ?? 'happiness' : undefined;
      const before = libraryStat ? life.character.attributes[libraryStat] : 0;
      record(life, 'decision', outcome, effectiveEffects);
      if (resolved?.illness && canStartIllness(life, resolved.illness)) {
        startIllness(life, resolved.illness, undefined, undefined, false);
      }
      if (resolved?.skill) {
        incidentalPractice(life, resolved.skill.id, resolved.skill.amount, resolved.skill.ceiling ?? 95);
      }
      if (life.fame && (resolved?.fameGain || resolved?.followersGain)) {
        if (resolved.fameGain) life.fame.fame = clamp(life.fame.fame + resolved.fameGain);
        if (resolved.followersGain) life.fame.followers += resolved.followersGain;
      }
      if (resolved?.noticeTitle) {
        enqueueNotice(life, resolved.noticeTitle);
      }
      if (libraryStat) {
        enqueueNotice(life, 'Library Visit', resultMeter(eventTitle(libraryStat), before, life.character.attributes[libraryStat]));
      }
      if (choice.delayed) {
        const id = `decision:${action.event}:${choice.id}:${life.journal.length - 1}`;
        life.scheduled.push({ id, year: life.year + choice.delayed.years, text: choice.delayed.text, effects: choice.delayed.effects });
      }
      break;
    }
    case 'walk-session': {
      if (!action.plan) return { error: 'Choose a valid pace and duration.' };
      const issue = doWellbeing(life, 'walk', undefined, action.plan);
      if (issue) return { error: issue };
      break;
    }
    case 'activity': {
      const { activity } = action;
      if (activity === 'walk' || activity === 'rest') {
        const issue = doWellbeing(life, activity);
        if (issue) return { error: issue };
        break;
      }
      const issue = activityIssue(life, action.activity);
      if (issue) return { error: issue };
      if (activity === 'extracurricular') {
        const club = life.academic.enrollment!.extracurricular!;
        const practiceIssue = performAcademicAction(life, { type: 'school-club', action: 'practice', club });
        if (practiceIssue) return { error: practiceIssue };
        break;
      }
      if (activity === 'academic-talk') {
        const adviser = currentClass(life).find((person) => person.alive && !isPeer(person))!;
        const feedbackIssue = performRelationshipActivity(life, adviser.id, 'academic-help', activities[activity].title);
        if (feedbackIssue) return { error: feedbackIssue };
        break;
      }
      const item = activities[activity];
      const academic = isAcademicActivity(activity);
      const socialSessions = activity === 'socialize' ? life.usedActions.filter((key) => key === activity).length : 0;
      const beforeGrades = life.academic.enrollment?.performance ?? 0;
      if (academic && life.academic.enrollment) {
        const effect = academicEffects[activity];
        const enrollment = life.academic.enrollment;
        const practice = activity === 'study' || activity === 'library' || activity === 'exams';
        const benefit = practice ? recordStudyPractice(life, activity) : activity === 'socialize' ? Math.max(0, 1 - socialSessions * .5) : 1;
        if (activity === 'socialize' ? socialSessions < 2 : !life.usedActions.includes(activity)) life.usedActions.push(activity);
        if (activity === 'study') enrollment.studyEffort = (enrollment.studyEffort ?? 0) + 1;
        enrollment.performance = clamp(enrollment.performance + Math.round(effect.performance * benefit));
        if (effect.performance || activity === 'study') enrollment.performanceRecorded = true;
        enrollment.attendance = clamp(enrollment.attendance + Math.round(effect.attendance * benefit));
        enrollment.stress = clamp(enrollment.stress + Math.round(effect.stress * benefit));
        if (practice && benefit >= .5) developAcademicSkills(life, enrollment.programId, 1);
      }
      const before = life.character.attributes[item.meter];
      let effects: Effect = item.effects;
      if (activity === 'go-to-library') {
        const count = life.usedActions.filter((key) => key === 'repeat:go-to-library').length;
        if (count >= 6) return { life: previous };
        life.usedActions.push('repeat:go-to-library');
        const benefit = optionalLeisureBenefit(life);
        if (count < 4 && benefit > 0) incidentalPractice(life, 'writing', 1, 25);
        effects = { smarts: Math.ceil(Math.max(0, 2 - Math.floor(count / 2)) * benefit), happiness: count < 4 ? Math.ceil(benefit) : 0 };
      }
      if (activity === 'socialize') effects = socialMood(life, (effects.happiness ?? 0) * Math.max(0, 1 - socialSessions * .5));
      const story = activityStory(life, activity);
      record(life, academic ? 'school' : 'life', activity === 'go-to-library' ? `${venueFor(life.character.city, 'library').name}: ${story}` : story, effects);
      if (activity === 'study' && life.academic.enrollment) {
        enqueueNotice(life, item.title, resultMeter('Grades', beforeGrades, life.academic.enrollment.performance));
      } else if (activity !== 'go-to-library' || !visitLibrary(life)) {
        enqueueNotice(life, item.title, resultMeter(eventTitle(item.meter), before, life.character.attributes[item.meter]));
      }
      break;
    }
    case 'talk': {
      const issue = talkIssue(life, action.person);
      if (issue) return { error: issue };
      const person = findContact(life, action.person)!;
      const before = relationshipSnapshot(life, person);
      const shared = sharedHobbies(life, person)[0];
      const occasion = { key: 'conversation', location: 'remote' } as const;
      const unavailable = availability(life, person, occasion);
      let story: string;
      let reception = 0;
      if (unavailable) {
        story = `I checked in with ${person.name}. ${unavailable.reason}`;
      } else {
        const intro = conversationStory(life, person, !!inPersonIssue(life, person));
        const outcome = contextualOutcome(life, person, { ...occasion, topic: intro });
        reception = outcome.weight;
        story = `${intro} ${outcome.note}${shared && reception > 0 ? ` We also traded ideas about ${skills[shared].name}.` : ''}`;
      }
      trackConnection(life, person.id, occasion.key);
      person.bond.affection = clamp(person.bond.affection + Math.round((shared ? 4 : 3) * reception));
      person.bond.trust = clamp(person.bond.trust + Math.round(2 * reception));
      if (!unavailable && reception > 0) person.bond.familiarity = clamp(person.bond.familiarity + Math.round(4 * reception));
      if (reception <= -.60) openConcern(life, person.id, 'argument', 31);
      remember(life, person, story, reception <= -.60);
      if (!unavailable) recordSocialExperience(life, person, occasion.key, reception, story);
      if (!unavailable && reception > 0) discloseRecreationPreference(life, person);
      friendshipExperience(life, person, reception);
      const notice = recordNotice(life, isWorkContact(person) ? 'career' : 'friend' in person ? 'community' : 'family',
        'A Conversation', story, socialMood(life, 3 * reception));
      notice.relationships = [relationshipResult(life, person, before)];
      break;
    }
    case 'befriend': {
      const issue = befriendIssue(life, action.person);
      if (issue) return { error: issue };
      const person = findContact(life, action.person)!;
      friendshipResponse(life, person);
      break;
    }
    case 'seek-work': case 'work-harder': case 'request-raise': case 'request-promotion': case 'resign': case 'retire':
    case 'apply-job': case 'accept-job': case 'decline-job': case 'work-hours': case 'workplace-interact':
    case 'professional-specialization': case 'professional-training': case 'professional-activity': {
      const issue = performCareerAction(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'spend-time-all': {
      const issue = spendTimeWithAll(life);
      if (issue) return { error: issue };
      break;
    }
    case 'give-gift': {
      const issue = giveGift(life, action.person, action.gift);
      if (issue) return { error: issue };
      break;
    }
    case 'interact': {
      const issue = performRelationshipActivity(life, action.person, action.activity);
      if (issue) return { error: issue };
      reflectFootballCoachInteraction(life, previous, action.person);
      reflectBasketballCoachInteraction(life, previous, action.person);
      break;
    }
    case 'personal-style': {
      const issue = applyStyle(life, action);
      if (issue) return { error: issue };
      break;
    }
    case 'change-accessories': {
      const issue = accessoryIssue(life, action.choices);
      if (issue) return { error: issue };
      life.character.appearance = applyAccessories(life.character.appearance, action.choices);
      break;
    }
    case 'change-appearance':
    case 'change-hair': {
      const hairOnly = action.type === 'change-hair';
      const issue = appearanceIssue(life, hairOnly);
      if (issue) return { error: issue };
      if (hairOnly ? !validHair(action.choices) : !validFace(action.choices)) return { error: 'Choose valid appearance options.' };
      const current = life.character.appearance;
      const next = mergeAppearance(current, hairOnly ? { hair: action.choices.hair, hairColor: action.choices.hairColor } : action.choices,
        life.character.age);
      if (!appearanceChanged(current, next, hairOnly)) return { error: 'Your appearance is already set to these options.' };
      life.character.appearance = next;
      if (life.character.age === 0) {
        const genetics = customizeBirthGenetics(life.character.genetics, current, next);
        if (genetics) life.character.genetics = genetics;
      }
      if (hairOnly && life.character.age > 0) {
        personalCareState(life).styled = life.year;
        logStyle(life, 'hairstyle', `${next.hair} · ${next.hairColor}`);
      }
      record(life, 'life', hairOnly ? `I changed my hairstyle to ${next.hair.toLowerCase()} with ${next.hairColor.toLowerCase()} hair.` :
        'My appearance was set at the start of my life.');
      break;
    }
    default: {
      const issue = performAcademicAction(life, action);
      if (issue) return { error: issue };
    }
  }
  if (action.type === 'choose' || action.type === 'pay-tuition' || action.type === 'change-school') offerGuaranteedDecisions(life);
  if (action.type === 'choose' && !life.pending) processDeferredParentalVehicleGift(life);
  if (action.type !== 'nightlife') expireAfterparty(life);
  if (life.character.causeOfDeath) {
    if (action.type !== 'age') {
      endSportsOnDeath(life);
      closeJusticeOnDeath(life);
      closeUnavailableCivil(life);
      closePrisonBoundary(life);
    }
  } else if (activePrison(life)) reconcilePrisonCare(life);
  accountForEnergyRecovery(previous, life);
  syncNpcs(life);
  syncPetOwners(life);
  expireRecreationInvitation(life);
  noteHouseholdPetChanges(previous, life);
  if (action.type !== 'age') {
    finishFootballRecovery(life, activeFootballInjury(previous));
    finishBasketballRecovery(life, activeBasketballInjury(previous));
  }
  if (life.character.city !== previous.character.city) {
    reconcileFootballLocation(life);
    reconcileBasketballLocation(life);
    if (life.sports) delete life.sports.market;
    if (life.sports?.basketball) delete life.sports.basketball.market;
  }
  maybeAnnounceOfficialFame(life);
  return { life };
}

function structuredCloneLife(life: Life): Life {
  const personal = life.personalHobbies;
  const recreation = life.socialRecreation;
  return {
    ...life,
    ...(recreation && { socialRecreation: { ...recreation, known: { ...recreation.known }, presentations: [...recreation.presentations] } }),
    ...(personal && { personalHobbies: { ...personal, interests: { ...personal.interests }, hobbies: { ...personal.hobbies },
      projects: [...personal.projects], milestones: { ...personal.milestones }, categories: { ...personal.categories }, books: { ...personal.books } } }),
    ...(life.livingLaw ? { livingLaw: { ...life.livingLaw } } : {}),
    ...(life.legacy ? { legacy: cloneLegacy(life.legacy) } : {}),
    ...(life.business ? { business: cloneBusiness(life.business) } : {}),
    ...(life.fame ? { fame: cloneFame(life.fame) } : {}),
    ...(life.adult ? { adult: cloneAdult(life.adult) } : {}),
    ...(life.combat ? { combat: cloneCombat(life.combat) } : {}),
    ...(life.socialMedia ? { socialMedia: cloneSocialMedia(life.socialMedia) } : {}),
    ...(life.politics ? { politics: clonePolitics(life.politics) } : {}),
    ...(life.syndicate ? { syndicate: cloneSyndicate(life.syndicate) } : {}),
    ...(life.service ? { service: cloneService(life.service) } : {}),
    ...(life.luxury ? { luxury: cloneLuxury(life.luxury) } : {}),
    ...(life.royalty ? { royalty: cloneRoyalty(life.royalty) } : {}),
    ...(life.brandEmpire ? { brandEmpire: cloneBrandEmpire(life.brandEmpire) } : {}),
    ...(life.space ? { space: cloneSpace(life.space) } : {}),
    ...(life.mogul ? { mogul: cloneMogul(life.mogul) } : {}),
    ...(life.worldEra ? { worldEra: cloneWorldEra(life.worldEra) } : {}),
    ...(life.travel ? { travel: { ...life.travel, ...(life.travel.passports ? { passports: { ...life.travel.passports } } : {}), history: [...life.travel.history],
      ...(life.travel.passportHistory ? { passportHistory: [...life.travel.passportHistory] } : {}) } } : {}),
    ...(life.international ? { international: { ...life.international, archivedWorlds: { ...life.international.archivedWorlds },
      applications: life.international.applications.map((entry) => ({ ...entry })), moves: [...life.international.moves],
      citizenships: life.international.citizenships.map((entry) => ({ ...entry })),
      residences: life.international.residences.map((entry) => ({ ...entry })),
      ...(life.international.npcResidences ? { npcResidences: { ...life.international.npcResidences } } : {}),
      residencyHistory: [...life.international.residencyHistory], recognitions: [...life.international.recognitions] } } : {}),
    character: { ...life.character, attributes: { ...life.character.attributes } },
    family: life.family.map((person) => ({ ...person, bond: { ...person.bond } })),
    schoolContacts: life.schoolContacts.map((person) => ({ ...person, bond: { ...person.bond } })),
    communityFriends: life.communityFriends.map((person) => ({ ...person, bond: { ...person.bond } })),
    social: cloneSocial(life.social),
    property: {
      ...life.property,
      owned: life.property.owned.map((item) => ({
        ...item,
        history: [...item.history],
        ...(item.rental ? { rental: { ...item.rental } } : {}),
        ...(item.amenities ? { amenities: [...item.amenities] } : {}),
      })),
    },
    wealth: cloneWealth(life.wealth),
    ...(life.sports && { sports: { ...life.sports, contracts: life.sports.contracts.map((contract) => ({ ...contract })),
      seasons: [...life.sports.seasons],
      ...(life.sports.retiredSports && { retiredSports: { ...life.sports.retiredSports } }),
      ...(life.sports.professional && { professional: { ...life.sports.professional } }),
      ...(life.sports.basketball && { basketball: { ...life.sports.basketball,
        ...(life.sports.basketball.market && { market: {
          ...life.sports.basketball.market,
          offers: [...life.sports.basketball.market.offers],
          interest: [...life.sports.basketball.market.interest],
        } }),
        ...(life.sports.basketball.national && { national: {
          ...life.sports.basketball.national,
          seasons: [...life.sports.basketball.national.seasons],
          ...(life.sports.basketball.national.call && { call: { ...life.sports.basketball.national.call } }),
        } }),
        ...(life.sports.basketball.injuryHistory && { injuryHistory: [...life.sports.basketball.injuryHistory] }),
        ...(life.sports.basketball.team && { team: { ...life.sports.basketball.team, members: { ...life.sports.basketball.team.members } } }),
        ...(life.sports.basketball.youth && { youth: { ...life.sports.basketball.youth } }),
        ...(life.sports.basketball.professional && { professional: {
          ...life.sports.basketball.professional,
          attributes: { ...life.sports.basketball.professional.attributes },
          ...(life.sports.basketball.professional.coach && { coach: { ...life.sports.basketball.professional.coach } }),
        } }) } }),
      ...(life.sports.market && { market: { ...life.sports.market } }),
      ...(life.sports.national && { national: { ...life.sports.national } }),
      ...(life.sports.team && { team: { ...life.sports.team, members: { ...life.sports.team.members } } }),
      ...(life.sports.football && { football: { ...life.sports.football,
        ...(life.sports.football.academy && { academy: { ...life.sports.football.academy } }) } }),
    } }),
    career: {
      ...life.career,
      current: life.career.current ? { ...life.career.current, salaryHistory: [...life.career.current.salaryHistory], promotions: [...life.career.current.promotions] } : null,
      history: [...life.career.history], industryExperience: { ...life.career.industryExperience },
      ...(life.career.industryExperienceHalf ? { industryExperienceHalf: { ...life.career.industryExperienceHalf } } : {}),
      applications: life.career.applications.map((item) => ({ ...item })),
      contacts: life.career.contacts.map((person) => ({ ...person, bond: { ...person.bond } })),
    },
    finance: { ...life.finance, arrears: { ...life.finance.arrears } },
    skills: cloneSkills(life.skills),
    ...(life.lifestyle ? { lifestyle: cloneLifestyle(life.lifestyle) } : {}),
    ...(life.personalCare ? { personalCare: { ...life.personalCare,
      ...(life.personalCare.style ? { style: { ...life.personalCare.style } } : {}),
    } } : {}),
    academic: {
      ...life.academic,
      enrollment: life.academic.enrollment ? { ...life.academic.enrollment } : null,
      history: [...life.academic.history],
      qualifications: [...life.academic.qualifications],
      ...(life.academic.achievements ? { achievements: [...life.academic.achievements] } : {}),
      ...(life.academic.clubHistory ? { clubHistory: life.academic.clubHistory.map((item) => ({ ...item, members: [...item.members] })) } : {}),
      applications: life.academic.applications.map((item) => ({ ...item })),
      scholarships: life.academic.scholarships.map((item) => ({ ...item })),
    },
    journal: [...life.journal],
    notices: [...life.notices],
    illnesses: life.illnesses.map((condition) => ({ ...condition, ...(condition.clinical ? { clinical: {
      ...condition.clinical, ...(condition.clinical.plan ? { plan: { ...condition.clinical.plan } } : {}),
      ...(condition.clinical.hospital ? { hospital: { ...condition.clinical.hospital } } : {}),
    } } : {}) })),
    ...(life.medical ? { medical: { ...life.medical, ...(life.medical.advanced ? { advanced: { ...life.medical.advanced,
      ...(life.medical.advanced.coverage ? { coverage: { ...life.medical.advanced.coverage } } : {}),
    } } : {}) } } : {}),
    ...(life.reproductive ? { reproductive: cloneReproductiveHealth(life.reproductive) } : {}),
    seen: [...life.seen],
    scheduled: [...life.scheduled],
    usedActions: [...life.usedActions],
    transactions: [...life.transactions],
  };
}
