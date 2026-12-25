import { careClinicalLink, defaultChoice, salonSpaMenu, styleGroups, styleScreen, styleScreens, type StyleRow, type StyleScreen } from '../src/styleView';
import { journeyTurningPoints } from '../src/journeyView';
import { stylePreview, styleQuote, type StyleAction } from '../src/engine/personalStyle';
import { characterName } from '../src/engine/personNames';
import { styleItems } from '../src/data/personalStyle';
import { webAppearanceCatalog } from './appearanceCatalog';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ActivityControl } from '../src/activityView';
import { activityCatalog, loadFavoriteActivities, saveFavoriteActivities } from './activityCatalog';
import type { ActivityMenuEntry } from './activityCatalog';
import { afterpartyVisible, nightlife, nightlifeAge, nightlifeCompanions, nightlifeIds, nightlifeIssue, nightlifePrice, nightlifeVenue } from '../src/engine/nightlife';
import type { NightlifeAction, NightlifeId } from '../src/engine/nightlife';
import { walkIssue, walkMinutes, walkPaces, wellbeingIssue } from '../src/engine/wellbeing';
import type { WalkPlan } from '../src/engine/wellbeing';
import { dietControls, gymControls, lifestyleFacts, lifestylePages, mindAndBodyQuickActions } from '../src/lifestyleView';
import { isSocialPage, localSocialGroups, localSocialTitle, socialPages } from '../src/localSocialView';
import { assetById, assetKinds } from '../src/data/shops';
import { institutions, programById, schoolCampuses } from '../src/data/academics';
import { clubDescription, clubDisplayName, clubEntryMode, clubInstitutionNoun, clubLeadershipTitle, clubOffered, isSchoolClubId, schoolClub, schoolClubIds } from '../src/data/schoolClubs';
import type { SchoolClubId } from '../src/data/schoolClubs';
import type { AssetListing } from '../src/data/shops';
import { backgroundLabels, genderLabels, talentLabels } from '../src/data/veyra';
import { talentMatchesSkill, talentPhysiqueLabel, talentSpecFor } from '../src/data/talents';
import { countries, countryCities, countryOf, isCountryId } from '../src/data/geography';
import { venueFor } from '../src/data/localVenues';
import { contactBondRows, contactConnectionGroups, contactHistory, contactMenus, contactProfileRows, contactRole, contactSpendTimeOptions, relationshipPayment,
  isRelationshipConflictAction, isSpendTimeAction } from '../src/contactView';
import type { InteractionRow } from '../src/contactView';
import { householdGroups } from '../src/householdView';
import { communicationEnded, relationshipSatisfaction, relationshipStatus } from '../src/engine/relationships';
import { knownRecreationPreferences } from '../src/engine/npcRecreation';
import {
  canShowProfessionalDevelopment, canShowRetirement, canShowSpecialization, careerCard, careerControl, careerRows, careerSummary,
  careerTimeline, defaultJobFilters, financeEntries, financeOverview, financeYears, jobAnnualSalary, jobIcon, jobListings, jobPrimaryRatings,
  jobPrimaryRows, jobRatings, jobWarnings, lifetimeEarnings, listingSummaryDetail, professionalCredentials, vacancyActions, vacancyRows,
} from '../src/careerView';
import type { JobFilters } from '../src/careerView';
import { employerById } from '../src/data/employers';
import { jobById } from '../src/data/jobs';
import { professionForJob, professions, specialties } from '../src/data/professions';
import { professionalScenarios } from '../src/data/professionalEvents';
import { activeSpecialty, professionalYears, trainingPrice } from '../src/engine/professionalDevelopment';
import { isSkillId, skillCategories, skills } from '../src/data/skills';
import { academicProgramName, educationStatus, institutionName, schoolTuition } from '../src/engine/academics';
import type { Enrollment } from '../src/engine/academicTypes';
import { availableWorkHours, contractedWorkHours, currentPositionReviews, promotionPositions, roleStartedYear, timeInCurrentRole, yearsEmployed } from '../src/engine/career';
import { policyForCity } from '../src/data/nationalPolicies';
import { nationalPolicyPages, nationalPolicyRows, policyIcons } from './nationalPolicyView';
import type { NationalPolicyPage } from './nationalPolicyView';
import { industries } from '../src/engine/careerTypes';
import type { EmploymentType } from '../src/engine/careerTypes';
import { currentClass, findContact, isPeer, isSchoolStage } from '../src/engine/school';
import { schoolClubPerformance, schoolClubRoster } from '../src/engine/schoolActivities';
import { spendTimeAllIssue } from '../src/engine/relationshipTime';
import { giftAssetRecipients } from '../src/engine/assetGifts';
import { giftIssue } from '../src/engine/gifts';
import { intimacyGuests, intimacyIssue } from '../src/engine/intimacy';
import { romanceFor, weddingCost, weddingPlans } from '../src/engine/love';
import { nameChangeIssue, playerGender } from '../src/engine/identity';
import { isDatingApp } from '../src/engine/dating';
import type { DatingAppSource } from '../src/engine/dating';
import { identityMenu, identityMenuIds, identityOptions, identityValues, loveInterestLabel } from '../src/identityView';
import type { IdentityMenu } from '../src/identityView';
import { acquaintanceSource, acquaintanceSources, nightlifeOutingLabel } from '../src/acquaintanceView';
import { acquaintanceCatalog, acquaintanceGroupTitle, childParents, datingCandidates, datingControls, datingSummary, directorySorts, familyTreeGroups, hookupControl,
  relationshipDialog, relationshipGroups, relationshipOverview, relationshipSections } from '../src/socialView';
import type { DirectorySort, RelationshipDialogKind } from '../src/socialView';
import { accessoryIssue, applyAccessories, accessoryOptions, chooseGlasses, chooseLenses, hasVisionPrescription, noAccessories } from '../src/engine/appearance';
import type { Accessories } from '../src/engine/appearance';
import { adoptionCandidates, adoptionHousingRequirement, adoptionIssue, adoptionResidenceEligible } from '../src/engine/adoption';
import { fertilityQuote, fertilityServices } from '../src/engine/fertility';
import type { FertilityService } from '../src/engine/fertility';
import { findProcedure, procedures, surgeryIssue } from '../src/engine/plasticSurgery';
import { accessoryFields, adoptionMetrics, adoptionProfile, cosmeticDetails, cosmeticProgress, eyewearField, newCosmeticSelection, prescriptionDetail } from '../src/personalCareView';
import type { AccessoryField, CosmeticSelection } from '../src/personalCareView';
import { houseAmenityIds, houseAmenitySpecs } from '../src/data/houseAmenities';
import type { HouseAmenityId } from '../src/data/houseAmenities';
import { currentAssetValue, vehicleConditionLabel, vehicleConditionTone } from '../src/engine/property';
import {
  houseAddAmenityIssue, houseAmenityQuote, houseUseAmenityIssue, vehiclePrestigeTier,
  vehicleRideCompanions, vehicleRideTogetherIssue,
} from '../src/engine/propertyExperiences';
import { driveVehicleIssue } from '../src/engine/vehicles';
import { assetDetails, disposalLabel, householdRows, houseRowSummary, housingControls, ownedListings, propertyCategories, residenceLabel, shoppingCategory, vehicleRowSummary } from '../src/propertyView';
import type { AssetControl } from '../src/propertyView';
import { ProductPreviewStage, ShopCatalogPage } from './productDetailDialog';
import { VehicleArtwork } from './vehicleArtwork';
import { investmentName } from '../src/engine/investments';
import {
  estateRows, familyMilestoneRows, finalAssetRows, finalSkillRows, financialDetailsView, financeSummaryRows,
  findFund, funds, fundView, loanView, parseCashAmount, retirementView, savingsControls, savingsHistory,
  savingsRows, unpaidObligations,
} from '../src/wealthView';
import { estate } from '../src/engine/wealth';
import type { FinanceControl } from '../src/wealthView';
import { activeCoworkers, supervisorFor } from '../src/engine/workplace';
import { caseId, playerPatient } from '../src/engine/healthTypes';
import { isHospitalized } from '../src/engine/medicalFunction';
import { reproductiveServices } from '../src/engine/reproductiveHealth';
import { careSelection, careServices, illnessName, illnessSeverity, illnessStatus, profileHealthRows } from '../src/healthView';
import { clinicDetails, healthcareFacts, medicalMenus } from '../src/medicalView';
import {
  academicActivities, academicControl, academicRecordsView, availableProgramGroups, educationOverview, enrollmentControls,
  enrollmentRows, gradeLabel, institutionCard, programControls, programRows,
} from '../src/educationView';
import type { EducationControl } from '../src/educationView';
import { stats } from '../src/engine/types';
import type { Action, City, Contact, Life } from '../src/engine/types';
import { en, money, statLabels } from '../src/i18n/en';
import type { Emoji } from '../src/theme/tokens';
import { useGame } from './browserStore';
import { annualTrainingSummary, skillCategory, skillDetails, skillGroups } from '../src/skillView';
import { cityFromSlug, cityReport, citySlug, compareCities, currentNews, industryReport, relocationDescription, worldHistory, worldOverview, worldReports } from '../src/worldView';
import { Achievements, Settings } from './menu';
import { AppearancePage, Portrait, webFittedOutfitLabels } from './portraits';
import { GiftPicker } from './giftPicker';
import { DetailDialog } from './detailDialog';
import { FootballCareerPage, ProfessionalSportsPage, SpecialCareersPage, SportsHistoryPage } from './sportsPages';
import { BasketballCareerPage, BasketballHistoryPage, BasketballMarketPage, BasketballTeamsPage, BasketballYouthPage } from './basketballPages';
import {
  BasketballAchievementsPage, BasketballCompetitionsPage, BasketballInjuriesPage,
  BasketballNationalPage, BasketballTeamPage,
} from './basketballEnrichmentPages';
import { FootballAcademyPage, FootballClubsPage } from './footballDevelopmentPages';
import { FootballTransfersPage } from './footballProfessionalPages';
import { FootballAchievementsPage, FootballCompetitionsPage, FootballInjuriesPage, FootballNationalPage, FootballTeamPage } from './footballEnrichmentPages';
import { footballLegacy } from '../src/footballLegacyView';
import { currentSportsContract } from '../src/engine/sportsTypes';
import { basicAppointment, clinicalAppointment, doctorAppointments, doctorCases, doctorRoute, doctorServiceIds, doctorServices,
  emergencyDoctorService, medicalCostRows } from './doctorCare';
import type { Appointment, DoctorSelection } from './doctorCare';
import { DatingDialog } from './datingDialog';
import { Button, Feedback, Icon, Rows } from './ui';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow, PageGroup, PageMeter, PrimaryCatalog } from './playDirectory';
import { FreelanceGigsPage, OccupationPage } from './occupationPages';
import { VacationPage } from './travelPages';
import { MigrationPage } from './migrationPages';
import { activeCitizenships, currentResidency } from '../src/engine/residency';
import { petBreedFor } from '../src/data/petBreeds';
import { familyPets, knownNpcPets, ownedPets, petCanMeet, petHousingWarning, petOwner, petRecords } from '../src/engine/petOwnership';
import { OwnedPetRows, petPages, petPageTitle, PetsPage } from './petPages';
import { isJusticePage, justicePages, JusticePageView } from './justicePages';
import { activePrison, incarcerationIssue } from '../src/engine/prisonState';
import { isPrisonPage, prisonPages, PrisonPageView } from './prisonPages';
import { isLivingLawPage, livingLawPages, LivingLawPageView, NpcLegalPanel } from './livingLawPages';
import { knownNpcCustody } from '../src/engine/legalStatus';
import { EntertainmentPageView, entertainmentPages, isEntertainmentPage } from './entertainmentPages';
import { ContactActivities } from './socialRecreation';
import { HobbyPageView, hobbyPages, hobbyPageTitle, isHobbyPage } from './hobbyPages';
import { ContinueLegacySection, LegacyPage, legacyPageTitles, WillPage } from './legacyPages';
import { legacyInfo } from '../src/engine/legacy';
import { BusinessHistoryPage, BusinessPage, businessPageTitles, BusinessReportsPage, FoundBusinessPage } from './businessPages';
import { activeCompany, playerBusinessEquity } from '../src/engine/business';
import { FamePage, famePageTitles } from './famePages';
import { activeFameTrack, isOfficiallyFamous } from '../src/engine/fame';
import { AdultHubPage, adultPageTitles, PersonAdultSection } from './adultPages';
import { activeFwbList } from '../src/engine/adultLife';
import { CombatCareerPage, combatPageTitles } from './combatPages';
import { activeCombatCareer } from '../src/engine/combat';
import { SocialMediaPage, socialMediaPageTitles } from './socialMediaPages';
import { PoliticsPage, politicsPageTitles } from './politicsPages';
import { activePoliticalOffice } from '../src/engine/politics';
import { SyndicatePage, syndicatePageTitles } from './syndicatePages';
import { activeSyndicate } from '../src/engine/syndicate';
import { ServicePage, servicePageTitles } from './servicePages';
import { activeService, serviceHeadline } from '../src/engine/service';
import { LuxuryPage, luxuryPageTitles } from './luxuryPages';
import { activeLuxuryAssets, luxuryFleetValue } from '../src/engine/luxury';
import { RoyaltyPage, royaltyPageTitles } from './royaltyPages';
import { BrandEmpirePage, brandEmpirePageTitles } from './brandEmpirePages';
import { SpacePage, spacePageTitles } from './spacePages';
import { MogulPage, mogulPageTitles } from './mogulPages';
import { ChallengesPage, challengesPageTitles } from './challengesPages';
import { currentWorldEra } from '../src/engine/worldEras';
import { activeRoyalty, royalDisplayTitle } from '../src/engine/royalty';
import { RibbonBanner } from './cemeteryPages';

export const pageTitles = {
  journal: en.lifeJournal,
  career: 'Occupation',
  'special-careers': 'Special Careers',
  'professional-sports': 'Professional Sports',
  'football-career': 'Football',
  'football-clubs': 'Football Clubs',
  'football-academy': 'Youth Academy',
  'football-transfers': 'Transfers & Renewals',
  'football-national': 'National Team',
  'football-competitions': 'Football Competitions',
  'football-injuries': 'Injuries & Recovery',
  'football-team': 'Team',
  'football-achievements': 'Achievements & Legacy',
  'basketball-career': 'Basketball',
  'basketball-youth': 'Youth Basketball',
  'basketball-teams': 'Basketball Teams',
  'basketball-market': 'Contracts & Free Agency',
  'basketball-competitions': 'Competitions',
  'basketball-national': 'National Team',
  'basketball-achievements': 'Achievements',
  'basketball-injuries': 'Injuries & Recovery',
  'basketball-team': 'Coach & Teammates',
  'basketball-history': 'Basketball Career History',
  'sports-history': 'Sports Career History',
  'freelance-gigs': 'Freelance Gigs',
  'career-info': 'Career Details',
  jobs: 'Jobs',
  'part-time-jobs': 'Part-Time Jobs',
  'current-job': 'Job',
  'professional-specialization': 'Specialization',
  'professional-development': 'Professional Development',
  job: 'Job Details',
  'work-hours': 'Working Hours',
  coworkers: 'Co-workers',
  'work-person': 'Co-worker',
  'work-person-info': 'Character Profile',
  'career-history': 'Career History',
  'career-exit': 'Leave Employment',
  education: 'Education',
  'institution-info': 'Institution Details',
  programs: 'Programs',
  program: 'Program Details',
  records: 'Academic Records',
  withdraw: 'Leave Education',
  class: 'Class',
  faculty: 'Faculty',
  'change-schools': 'Change Schools',
  'school-nurse': 'School Nurse',
  extracurriculars: 'Extracurricular Activities',
  'school-club': 'Activity Details',
  'class-person': 'Class Member',
  'class-person-info': 'Character Profile',
  relationships: 'Relationships',
  acquaintances: 'Acquaintances',
  'acquaintance-source': 'Acquaintances',
  'acquaintance-country': 'Travel',
  'acquaintance-group': 'Acquaintances',
  'love-life': 'Love Life',
  'dating-profiles': 'Dating Profiles',
  'relationship-history': 'Relationship History',
  person: 'Family Member',
  'person-info': 'Character Profile',
  'tree-person': 'Family Member',
  'tree-person-info': 'Character Profile',
  'player-profile': 'My Profile',
  'family-tree': 'Family Tree',
  assets: 'Assets',
  shopping: 'Shopping',
  'vehicle-shopping': 'Vehicles',
  'shop-category': 'Catalog',
  'shop-item': 'Listing',
  housing: 'Houses',
  'owned-assets': 'Owned Assets',
  properties: 'Properties',
  vehicles: 'Vehicles',
  'asset-records': 'Ownership History',
  'owned-detail': 'Asset Details',
  finances: 'Financial Details',
  banking: 'Savings Account',
  loans: 'Loans & Debts',
  retirement: 'Retirement',
  investments: 'Investments',
  fund: 'Holding',
  transactions: 'Transaction History',
  activities: 'Activities',
  ...petPages,
  ...justicePages,
  ...prisonPages,
  ...livingLawPages,
  emigrate: 'Emigrate',
  'move-abroad': 'Move Abroad',
  'immigration-applications': 'Immigration Applications',
  residency: 'Residency',
  citizenship: 'Citizenship',
  'migration-history': 'Migration History',
  'world-country': 'Previous Country',
  vacation: 'Vacation',
  passport: 'Passport',
  'domestic-vacation': 'Domestic Vacation',
  'international-vacation': 'International Vacation',
  'vacation-destination': 'Destinations',
  'travel-history': 'Travel History',
  identity: 'Identity',
  ...socialPages,
  love: 'Love',
  threesome: 'Threesome',
  'mind-body': 'Mind & Body',
  nightlife: 'Nightlife',
  'salon-spa': 'Salon & Spa',
  ...lifestylePages,
  ...entertainmentPages,
  ...hobbyPages,
  doctor: 'Doctor',
  'medical-records': 'Health Records',
  'reproductive-care': 'Reproductive Care',
  fertility: 'Fertility',
  appearance: 'Appearance',
  accessories: 'Accessories',
  'style-care': 'Personal Care',
  adoption: 'Adoption',
  'plastic-surgery': 'Plastic Surgery',
  statistics: 'Life Statistics',
  skills: 'My Skills',
  'skill-training': 'Skill Training',
  skill: 'Skill Details',
  world: 'World',
  'world-industries': 'Industry Report',
  'world-cities': 'Compare Cities',
  'world-city': 'City Details',
  'world-news': 'World News',
  'world-history': 'World History',
  'national-policies': 'National Policies',
  ...nationalPolicyPages,
  menu: 'Life Menu',
  settings: 'Settings',
  achievements: 'Achievements',
  ...legacyPageTitles,
  ...businessPageTitles,
  ...famePageTitles,
  ...adultPageTitles,
  ...combatPageTitles,
  ...socialMediaPageTitles,
  ...politicsPageTitles,
  ...syndicatePageTitles,
  ...servicePageTitles,
  ...luxuryPageTitles,
  ...royaltyPageTitles,
  ...brandEmpirePageTitles,
  ...spacePageTitles,
  ...mogulPageTitles,
  ...challengesPageTitles,
  summary: 'Life Summary',
} as const;

export type GamePage = keyof typeof pageTitles;
export type Navigate = (page: GamePage, detail?: string, replace?: boolean) => void;
type DetailPage = Exclude<GamePage, 'journal'>;

const isAcademyHistory = (detail?: string) =>
  detail === 'academy-overview' || detail === 'football-academy' || detail === 'football-academy~career';

type CompactPolicyTopic = 'policy-tax' | 'policy-employment' | 'policy-pension';

function isCompactPolicyTopic(page: GamePage): page is CompactPolicyTopic {
  return page === 'policy-tax' || page === 'policy-employment' || page === 'policy-pension';
}

export function backgroundPage(page: GamePage): GamePage {
  if (page === 'career-info') return 'career';
  if (page === 'person-info') return 'person';
  if (page === 'tree-person-info') return 'tree-person';
  if (page === 'class-person-info') return 'class-person';
  if (page === 'work-person-info') return 'work-person';
  if (page === 'institution-info') return 'education';
  if (isCompactPolicyTopic(page)) return 'national-policies';
  return page;
}

const parentPages: Partial<Record<DetailPage, GamePage>> = {
  hobbies: 'activities',
  'my-hobbies': 'hobbies',
  'my-interests': 'hobbies',
  'hobby-category': 'hobbies',
  'hobby-profile': 'my-hobbies',
  'creative-projects': 'hobbies',
  'creative-project': 'creative-projects',
  'personal-achievements': 'hobbies',
  pets: 'activities',
  'animal-shelter': 'pets',
  'shelter-pets': 'animal-shelter',
  'pet-store': 'pets',
  'store-pets': 'pet-store',
  'pet-breed': 'store-pets',
  'exotic-animals': 'pets',
  'my-pets': 'pets',
  'pet-history': 'my-pets',
  'pet-profile': 'my-pets',
  'family-pets': 'pets',
  'ask-pet': 'pets',
  'npc-pets': 'relationships',
  veterinarian: 'pets',
  'pet-medical': 'pet-profile',
  'freelance-gigs': 'career',
  'special-careers': 'career',
  'professional-sports': 'special-careers',
  'football-career': 'professional-sports',
  'basketball-career': 'professional-sports',
  'combat-career': 'professional-sports',
  'basketball-youth': 'basketball-career',
  'basketball-teams': 'basketball-career',
  'basketball-market': 'basketball-career',
  'basketball-competitions': 'basketball-career',
  'basketball-national': 'basketball-career',
  'basketball-achievements': 'basketball-career',
  'basketball-injuries': 'basketball-career',
  'basketball-team': 'basketball-career',
  'basketball-history': 'basketball-career',
  'football-clubs': 'football-career',
  'football-academy': 'football-career',
  'football-transfers': 'football-career',
  'football-national': 'football-career',
  'football-competitions': 'football-career',
  'football-injuries': 'football-career',
  'football-team': 'football-career',
  'football-achievements': 'football-career',
  'sports-history': 'football-career',
  jobs: 'career',
  'part-time-jobs': 'career',
  'current-job': 'career',
  'professional-specialization': 'current-job',
  'professional-development': 'current-job',
  job: 'jobs',
  'work-hours': 'current-job',
  coworkers: 'current-job',
  'work-person': 'coworkers',
  'career-history': 'player-profile',
  'career-exit': 'current-job',
  education: 'career',
  programs: 'education',
  program: 'programs',
  records: 'education',
  withdraw: 'education',
  class: 'education',
  faculty: 'education',
  'change-schools': 'education',
  'school-nurse': 'education',
  extracurriculars: 'education',
  'school-club': 'extracurriculars',
  'class-person': 'class',
  person: 'relationships',
  acquaintances: 'relationships',
  'acquaintance-source': 'acquaintances',
  'acquaintance-country': 'acquaintance-source',
  'acquaintance-group': 'acquaintance-source',
  'tree-person': 'family-tree',
  'love-life': 'relationships',
  'dating-profiles': 'love-life',
  'relationship-history': 'love-life',
  'family-tree': 'player-profile',
  legacy: 'player-profile',
  will: 'activities',
  business: 'special-careers',
  'business-found': 'business',
  'business-reports': 'business',
  'business-history': 'business',
  fame: 'special-careers',
  politics: 'special-careers',
  syndicate: 'special-careers',
  service: 'special-careers',
  'adult-hub': 'activities',
  'social-media': 'activities',
  luxury: 'assets',
  royalty: 'activities',
  neighborhood: 'activities',
  neighbor: 'neighborhood',
  communities: 'activities',
  community: 'communities',
  'club-member': 'community',
  'local-library': 'activities',
  'library-books': 'local-library',
  'reading-history': 'local-library',
  finances: 'assets',
  shopping: 'assets',
  'vehicle-shopping': 'shopping',
  'shop-category': 'shopping',
  'shop-item': 'shop-category',
  housing: 'assets',
  'owned-assets': 'assets',
  properties: 'assets',
  vehicles: 'assets',
  'asset-records': 'owned-assets',
  'owned-detail': 'owned-assets',
  banking: 'assets',
  loans: 'assets',
  retirement: 'assets',
  investments: 'assets',
  transactions: 'assets',
  fund: 'investments',
  appearance: 'activities',
  accessories: 'activities',
  'style-care': 'activities',
  adoption: 'activities',
  'plastic-surgery': 'activities',
  doctor: 'activities',
  'medical-records': 'player-profile',
  'reproductive-care': 'love',
  fertility: 'activities',
  identity: 'activities',
  love: 'activities',
  threesome: 'love',
  'mind-body': 'activities',
  nightlife: 'activities',
  'salon-spa': 'activities',
  diet: 'mind-body', gym: 'mind-body',
  entertainment: 'activities',
  'entertainment-cinema': 'entertainment',
  'entertainment-tv': 'entertainment',
  'entertainment-games': 'entertainment',
  'entertainment-music': 'entertainment',
  'entertainment-concerts': 'entertainment',
  'entertainment-museum': 'entertainment',
  'entertainment-local': 'entertainment',
  'entertainment-history': 'entertainment',
  'shared-recreation': 'entertainment',
  'recreation-invitation': 'entertainment',
  skills: 'statistics',
  'skill-training': 'activities',
  skill: 'skills',
  world: 'player-profile',
  'world-industries': 'world',
  'world-cities': 'world',
  'world-city': 'world-cities',
  'world-news': 'world',
  'world-history': 'world',
  'national-policies': 'world',
  'policy-tax': 'national-policies',
  'policy-education': 'national-policies',
  'policy-healthcare': 'national-policies',
  'policy-employment': 'national-policies',
  'policy-pension': 'national-policies',
  'policy-family': 'national-policies',
  'policy-legal': 'national-policies',
  vacation: 'activities',
  crime: 'activities',
  justice: 'crime',
  'legal-case': 'justice',
  'legal-fines': 'justice',
  'criminal-record': 'justice',
  'legal-history': 'justice',
  'juvenile-history': 'justice',
  'incident-history': 'justice',
  prison: 'journal',
  'prison-activities': 'prison',
  'prison-inmates': 'prison',
  'prison-inmate': 'prison-inmates',
  'prison-job': 'prison',
  'prison-visitation': 'prison',
  'prison-rehabilitation': 'prison',
  'prison-parole': 'prison',
  'prison-sentence': 'prison-history',
  'prison-history': 'justice',
  'prison-pet-care': 'prison',
  'victim-history': 'justice',
  'crime-report': 'victim-history',
  'civil-disputes': 'justice',
  'civil-case': 'civil-disputes',
  'parole-supervision': 'justice',
  'record-relief': 'justice',
  emigrate: 'activities',
  'move-abroad': 'emigrate',
  'immigration-applications': 'emigrate',
  residency: 'emigrate',
  citizenship: 'emigrate',
  'migration-history': 'emigrate',
  'world-country': 'world',
  passport: 'vacation',
  'domestic-vacation': 'vacation',
  'international-vacation': 'vacation',
  'vacation-destination': 'international-vacation',
  'travel-history': 'vacation',
  'brand-empire': 'activities',
  space: 'special-careers',
  mogul: 'special-careers',
  challenges: 'activities',
  settings: 'menu',
  achievements: 'menu',
};

function prescriptionAccessoryRoute(detail?: string) {
  return detail === 'doctor' || detail?.startsWith('doctor~') === true;
}

export function PlayPageHeader({ life, page, person, schoolTitle, detail, go }: {
  life: Life; page: DetailPage; person?: Contact; schoolTitle?: string; detail?: string; go: Navigate;
}) {
  let parent = parentPages[page] ?? 'journal';
  if (page === 'justice' && activePrison(life)) parent = 'activities';
  if (page === 'style-care' && detail === 'accessory-shop') parent = 'accessories';
  const doctorBack = page === 'doctor' ? doctorRoute(detail) : undefined;
  const accessoriesBack = page === 'accessories' && prescriptionAccessoryRoute(detail);
  if (doctorBack) parent = doctorBack.returnPage;
  if (accessoriesBack) parent = 'doctor';
  if (page === 'accessories' && detail === 'outfit') parent = 'accessories';
  if (page === 'local-library' && (detail === 'mind-body' || detail === 'mind-body~statistics')) parent = 'mind-body';
  if (page === 'mind-body' && detail === 'statistics') parent = 'statistics';
  if (page === 'local-library' && detail === 'education') parent = 'education';
  if (page === 'local-library' && detail === 'entertainment') parent = 'entertainment';
  if (page === 'communities' && detail === 'hobbies') parent = 'hobbies';
  if (page === 'entertainment-tv' && detail) parent = 'entertainment-tv';
  if (page === 'records' && detail === 'player-profile') parent = 'player-profile';
  if (page === 'reproductive-care' && (detail === 'journal' || detail === 'player-profile')) parent = detail;
  const [detailId, origin, subpage, clubOrigin] = detail?.split('~') ?? [];
  if (page === 'football-achievements' && detail === 'national') parent = 'football-national';
  if (page === 'football-achievements' && detail === 'summary') parent = 'summary';
  if ((page === 'doctor' || page === 'mind-body' || page === 'medical-records') && detail === 'football-injuries') parent = 'football-injuries';
  if (page === 'doctor' && detail === 'combat-career') parent = 'combat-career';
  if ((page === 'person' || page === 'person-info') && origin === 'football-team') parent = 'football-team';
  if (page === 'football-career' && (detail === 'career' || currentSportsContract(life)?.sport === 'football')) parent = 'career';
  if (page === 'basketball-career' && (detail === 'career' || currentSportsContract(life)?.sport === 'basketball')) parent = 'career';
  if (page === 'combat-career' && (detail === 'career' || activeCombatCareer(life))) parent = 'career';
  if (page === 'politics' && (detail === 'career' || activePoliticalOffice(life))) parent = 'career';
  if (page === 'syndicate' && (detail === 'career' || activeSyndicate(life))) parent = 'career';
  if (page === 'service' && (detail === 'career' || activeService(life))) parent = 'career';
  if (page === 'space' && detail === 'career') parent = 'career';
  if (page === 'mogul' && detail === 'career') parent = 'career';
  if (page === 'luxury' && detail === 'activities') parent = 'activities';
  if (page === 'royalty' && detail === 'career') parent = 'career';
  if (page === 'fame' && detail === 'activities') parent = 'activities';
  if (page === 'basketball-youth' && detail === 'career') parent = 'career';
  if (page === 'education' && detail === 'basketball-career') parent = 'basketball-career';
  if (page === 'football-academy' && detail === 'career') parent = 'career';
  if (page === 'sports-history' && detail === 'career-history') parent = 'career-history';
  if (page === 'basketball-history' && detail === 'career-history') parent = 'career-history';
  if (page === 'basketball-history' && detailId === 'basketball-youth') parent = 'basketball-youth';
  if (page === 'sports-history' && detailId === 'football-academy') parent = 'football-academy';
  if (page === 'skill' && origin === 'football-career') parent = 'football-career';
  if (page === 'skill' && origin === 'basketball-career') parent = 'basketball-career';
  if (page === 'skill' && origin === 'combat-career') parent = 'combat-career';
  let hobbyBackDetail: string | undefined;
  if (page === 'hobby-profile' && origin && origin !== 'my') {
    parent = 'hobby-category';
    hobbyBackDetail = origin;
  }
  if (page === 'skill' && origin === 'hobby-profile') {
    parent = 'hobby-profile';
    hobbyBackDetail = `${detailId}~${subpage ?? 'my'}`;
  }
  if (page === 'skills' && detail === 'hobbies') parent = 'personal-achievements';
  if (page === 'creative-project' && origin === 'achievements') parent = 'personal-achievements';
  if (page === 'creative-project' && origin === 'hobby-profile') {
    parent = 'hobby-profile';
    hobbyBackDetail = [subpage, clubOrigin ?? 'my'].join('~');
  }
  if (page === 'legal-case' && (origin === 'journal' || origin === 'crime' || origin === 'legal-fines' ||
    origin === 'criminal-record' || origin === 'legal-history' || origin === 'juvenile-history' || origin === 'incident-history' ||
    origin === 'prison-sentence')) parent = origin;
  const petRouteTail = detail?.split('~').slice(2).join('~');
  let petBackDetail: string | undefined;
  if (page === 'civil-case' && origin === 'obligations') parent = 'legal-fines';
  if (page === 'civil-case' && origin === 'journal') parent = 'journal';
  if (page === 'civil-case' && origin === 'justice') parent = 'justice';
  if (page === 'civil-case' && origin?.startsWith('victim-')) { parent = 'crime-report'; petBackDetail = origin; }
  if (page === 'crime-report' && origin === 'unreported') petBackDetail = origin;
  if (page === 'legal-case' && origin === 'prison-sentence') petBackDetail = subpage;
  if (page === 'prison-inmates' && origin === 'history') {
    parent = 'prison-sentence';
    petBackDetail = detailId;
  }
  if (page === 'prison-inmate') petBackDetail = [detailId, subpage === 'history' ? subpage : undefined].filter(Boolean).join('~');
  if (page === 'prison-sentence' && origin === 'prison') parent = 'prison';
  if (page === 'prison-sentence' && origin === 'case') { parent = 'legal-case'; petBackDetail = subpage; }
  if (page === 'pet-profile' && (origin === 'relationships' || origin === 'pet-history' || origin === 'family-pets' || origin === 'npc-pets')) {
    parent = origin;
    if (origin === 'npc-pets') petBackDetail = petRouteTail;
  }
  if (page === 'npc-pets' && (origin === 'person' || origin === 'class-person' || origin === 'work-person' || origin === 'tree-person')) {
    parent = origin;
    petBackDetail = petRouteTail || detailId;
  }
  if (page === 'veterinarian' && origin === 'prison-pet-care') {
    parent = activePrison(life) ? 'prison-pet-care' : 'my-pets';
  } else if (page === 'veterinarian' && detailId) {
    parent = origin === 'profile' || origin === 'treatment' ? 'pet-profile' : 'veterinarian';
    if (parent === 'pet-profile') petBackDetail = petRouteTail || detailId;
  }
  if (page === 'pet-medical') {
    parent = origin === 'veterinarian' ? 'veterinarian' : 'pet-profile';
    petBackDetail = origin === 'veterinarian' ? petRouteTail || detailId : detail;
  }
  if (page === 'career' && detail === 'education') parent = 'education';
  if (page === 'job' && origin === 'part-time-jobs') parent = 'part-time-jobs';
  if (page === 'world-city' && origin === 'job') parent = 'job';
  if (page === 'work-person' && origin === 'supervisor') parent = 'current-job';
  if (page === 'vacation' && detail === 'world') parent = 'world';
  if (page === 'passport' && detail === 'citizenship') parent = 'citizenship';
  if (page === 'move-abroad' && detail === 'residency') parent = 'residency';
  const vacationFromWorld = (page === 'passport' || page === 'domestic-vacation' || page === 'international-vacation' ||
    page === 'travel-history') && detail === 'world' || page === 'vacation-destination' && origin === 'world';
  if (page === 'acquaintance-group' && detailId === 'travel') parent = 'acquaintance-country';
  const clubTab = page === 'school-club' && (subpage === 'members' || subpage === 'achievements');
  const clubMember = (page === 'person' || page === 'class-person') && origin === 'school-club-members';
  if (page === 'school-club' && origin === 'education') parent = 'education';
  if (clubTab || clubMember) parent = 'school-club';
  const acquaintanceParent = page === 'person' ? acquaintanceSource(origin) : undefined;
  if (acquaintanceParent) parent = subpage ? 'acquaintance-group' : 'acquaintance-source';
  if (page === 'class-person' && origin === 'faculty') parent = 'faculty';
  if (page === 'love-life' && detail === 'love') parent = 'love';
  if (page === 'relationship-history' && detail === 'love-direct') parent = 'love';
  if (page === 'finances' && detail === 'transactions') parent = 'transactions';
  if (page === 'loans' && detail === 'finances') parent = 'finances';
  if (page === 'asset-records' && (detail === 'housing' || detail === 'vehicles')) parent = detail;
  const [, ownedSection, ownedOrigin] = page === 'owned-detail' ? detail?.split('~') ?? [] : [];
  if (page === 'owned-detail') {
    if (ownedSection === 'properties') parent = 'housing';
    if (ownedSection === 'housing' || ownedSection === 'vehicles' || ownedSection === 'asset-records') parent = ownedSection;
  }
  const trainingCategory = page === 'skill' ? skillCategory(detail?.split('~')[1]) : undefined;
  if (trainingCategory) parent = 'skill-training';
  const wellbeingBackDetail = ((page === 'gym' || page === 'diet') && detail === 'statistics') ||
    (page === 'local-library' && detail === 'mind-body~statistics') ? 'statistics' : undefined;
  const footballBackDetail = page === 'sports-history' && detail === 'football-academy~career' ? 'career' : undefined;
  const parentDetail = hobbyBackDetail ?? petBackDetail ?? wellbeingBackDetail ?? footballBackDetail ?? (page === 'pet-breed' ? petBreedFor(detail)?.species :
    vacationFromWorld ? 'world' : doctorBack ? doctorBack.returnDetail : accessoriesBack ? detail?.slice(7) :
    page === 'world-city' && origin === 'job' ? [subpage, clubOrigin].filter(Boolean).join('~') :
    clubMember ? `${subpage}~${clubOrigin}~members` : clubTab ? `${detailId}~${origin}` :
    page === 'shop-item' ? assetById.get(detail ?? '')?.kind : page === 'club-member' ? detail?.split('~')[0] :
    ownedSection === 'asset-records' ? ownedOrigin :
      (page === 'dating-profiles' || page === 'relationship-history') && detail === 'love' ? 'love' :
      (page === 'library-books' || page === 'reading-history') &&
        (detail === 'mind-body' || detail === 'mind-body~statistics' || detail === 'education' || detail === 'entertainment') ?
        detail : page === 'acquaintance-country' ? 'travel' :
          page === 'acquaintance-group' ? detailId === 'travel' ? origin?.split(':')[0] : acquaintanceSource(detailId) :
          acquaintanceParent ? [acquaintanceParent, subpage].filter(Boolean).join('~') : trainingCategory);
  const titleFor = (target: GamePage, value?: string) => {
    if (target === 'football-clubs' && value === 'trials') return 'Professional Trials';
    if (target === 'football-clubs' && value === 'scouting') return 'Scouting Interest';
    if (target === 'basketball-teams' && value === 'tryouts') return 'Professional Tryouts';
    if (target === 'basketball-teams' && value === 'scouting') return 'Scouting & Recruitment';
    if (target === 'basketball-market') return currentSportsContract(life)?.sport === 'basketball' ? 'Trades & Team Interest' : 'Contracts & Free Agency';
    if (target === 'basketball-history' && value === 'seasons') return 'Season Statistics';
    if (target === 'basketball-history' && (value === 'youth-overview' || value?.startsWith('basketball-youth'))) return 'Youth Program History';
    if (target === 'sports-history' && value === 'seasons') return 'Season Records';
    if (target === 'sports-history' && isAcademyHistory(value)) return 'Academy History';
    const petTitle = petPageTitle(life, target, value);
    if (petTitle) return petTitle;
    if (target === 'accessories' && value === 'outfit') return 'Outfit';
    if (target === 'accessories' && prescriptionAccessoryRoute(value)) return 'Eyewear';
    if (target === 'style-care') return styleScreens[styleScreen(value)];
    if (isSocialPage(target)) return localSocialTitle(life, target, value);
    if (isHobbyPage(target)) return hobbyPageTitle(life, target, value);
    const instrument = target === 'fund' ? findFund(value) : undefined;
    if (instrument) return investmentName(life, instrument);
    if (target === 'education' && schoolTitle) return schoolTitle;
    if (target === 'acquaintance-source') {
      const source = acquaintanceSource(value);
      return source ? acquaintanceSources[source].title : pageTitles[target];
    }
    if (target === 'acquaintance-group') {
      const [key, group] = value?.split('~') ?? [];
      const source = acquaintanceSource(key);
      return (source && group && acquaintanceGroupTitle(life, source, group)) || pageTitles[target];
    }
    if (target === 'school-club') {
      const [club, , section] = value?.split('~') ?? [];
      if (isSchoolClubId(club)) {
        if (section === 'members') return schoolClub(club).category === 'Sports' ? 'Teammates & Coach' : 'Members & Adviser';
        return section === 'achievements' ? 'Achievements' : clubDisplayName(club, life.academic.enrollment?.level);
      }
    }
    if (target === 'world-city') return cityFromSlug(value?.split('~')[0]) ?? pageTitles[target];
    if (target === 'world-country' && isCountryId(value)) return countries[value].name;
    const country = target === 'vacation-destination' ? value?.split('~')[0] : target === 'acquaintance-country' ? value : undefined;
    if (isCountryId(country)) return countries[country].name;
    if (target === 'shop-category') {
      const kind = shoppingCategory(value);
      return kind === 'houses' ? 'Real Estate' : kind === 'cars' ? 'Car Dealership' : kind === 'motorcycles' ? 'Motorcycle Dealership' : kind ? propertyCategories[kind].label : pageTitles[target];
    }
    if (target === 'shop-item') {
      const listing = assetById.get(value ?? '');
      if (listing?.kind === 'houses') return 'Real Estate';
      if (listing?.kind === 'cars') return 'Car Dealership';
      if (listing?.kind === 'motorcycles') return 'Motorcycle Dealership';
    }
    const category = target === 'skill-training' ? skillCategory(value) : undefined;
    if (category) return skillCategories[category];
    const skill = target === 'skill' ? value?.split('~')[0] : undefined;
    if (isSkillId(skill)) return skills[skill].name;
    if ((target === 'person' || target === 'tree-person' || target === 'class-person' || target === 'work-person') && person) {
      return target === 'person' || target === 'tree-person' ? contactRole(person, life) : person.role;
    }
    return pageTitles[target];
  };
  const title = titleFor(page, detail);
  const isRoot = parent === 'journal';
  const heading = useRef<HTMLHeadingElement>(null);
  const personId = person?.id;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [page, personId, detail]);
  return (
    <header className="play-page-header">
      <button type="button" className={`play-page-return ${isRoot ? 'play-page-return--close' : ''}`}
        aria-label={isRoot ? `Close ${title}` : `Back to ${titleFor(parent, parentDetail)}`}
        onClick={() => go(parent, parentDetail)}>
        <span aria-hidden="true">{isRoot ? '×' : 'Back'}</span>
      </button>
      <h1 id="play-page-title" ref={heading} tabIndex={-1}>{title}</h1>
    </header>
  );
}

function DirectoryTools({ query, sort, onQuery, onSort }: {
  query: string; sort: DirectorySort; onQuery: (value: string) => void; onSort: (value: DirectorySort) => void;
}) {
  return <div className="directory-tools">
    <input type="search" aria-label="Search contacts" placeholder="Search contacts" value={query} onChange={(event) => onQuery(event.target.value)} />
    <select aria-label="Sort contacts" value={sort} onChange={(event) => onSort(event.target.value as DirectorySort)}>
      {directorySorts.map((item) => <option key={item} value={item}>{`${item[0]!.toUpperCase()}${item.slice(1)}`}</option>)}
    </select>
  </div>;
}

function IdentityPage({ life }: { life: Life }) {
  const { busy, problem, clearMessage, dispatch } = useGame();
  const [selection, select] = useState<IdentityMenu>();
  const [name, editName] = useState({ firstName: '', lastName: '' });
  const values = identityValues(life);
  const mononym = countryOf(life.character.birthCity) === 'id';
  const issue = nameChangeIssue(name.firstName, name.lastName, mononym);
  const save = async (action: Action) => {
    if (await dispatch(action)) select(undefined);
  };
  return <>
    <FlatDirectory label="Identity menu">
      {identityMenuIds.map((id) => <MenuRow key={id} {...identityMenu[id]} opensDialog
        disabled={busy || !!life.character.causeOfDeath}
        value={id === 'name' || (id === 'sexuality' && !life.character.sexuality) ? undefined : values[id]} onClick={() => {
          clearMessage();
          editName({ firstName: life.character.firstName, lastName: life.character.lastName });
          select(id);
        }} />)}
    </FlatDirectory>
    {selection && !life.pending && !life.notices.length &&
      <DetailDialog title={identityMenu[selection].title} mode="decision"
        description={selection === 'sexuality' ? 'Your dating preferences help determine who can appear as a potential match.' : selection === 'gender' ? 'Choose how your gender identity appears on your profile.' : 'Enter the name you want to use on your profile and in future records.'}
        question={selection === 'sexuality' ? 'How do you identify?' : undefined}
        eventCategory="Identity" titleIcon={<Icon name={identityMenu[selection].icon} />} variant="identity"
        actions={selection !== 'name' && <div className="identity-choices">
          {identityOptions(life, selection).map(({ value, label, selected, action }) => <Button key={value}
            kind={selected ? 'primary' : 'plain'} aria-pressed={selected} disabled={busy} onClick={() => void save(action)}>{label}</Button>)}
        </div>}
        dismissDisabled={busy} onDismiss={() => { if (!busy) { clearMessage(); select(undefined); } }}>
        {selection === 'name' ? <form className="field-grid identity-name-form" onSubmit={(event) => {
          event.preventDefault();
          if (!busy && !issue) void save({ type: 'change-name', ...name });
        }}>
          <label>{life.character.nameOrder ? 'Given name' : 'First name'}<input value={name.firstName} maxLength={28} required
            onChange={(event) => editName({ ...name, firstName: event.target.value })} /></label>
          <label>{mononym ? 'Last name (optional)' : life.character.nameOrder ? 'Family name' : 'Last name'}<input value={name.lastName} maxLength={28} required={!mononym}
            onChange={(event) => editName({ ...name, lastName: event.target.value })} /></label>
          {issue && <p>{issue}</p>}
          <Button type="submit" kind="primary" disabled={busy || !!issue}>Save Name</Button>
        </form> : selection === 'sexuality' && <Rows items={[{ label: 'Current dating interest', value: loveInterestLabel(life) }]} />}
        <Feedback error={problem} />
      </DetailDialog>}
  </>;
}

function AppointmentDialog({ title, description, icon, appointments, close, children, mode = 'selection' }: {
  title: string; description: string; icon: Emoji; appointments: Appointment[]; close: () => void; children?: ReactNode;
  mode?: 'details' | 'selection';
}) {
  const { busy, problem, dispatch } = useGame();
  return <DetailDialog title={title}
    description={description} mode={mode} eventCategory="Healthcare" titleIcon={<Icon name={icon} />} variant="healthcare" dismissDisabled={busy} onDismiss={() => { if (!busy) close(); }}>
    <div className="healthcare-dialog-body">
      <Feedback error={problem} />
      {children}
      {appointments.map((option) => <div className="healthcare-option" key={option.label}>
        <Button icon={icon} kind="primary" className="healthcare-book" aria-label={option.label}
          disabled={busy || !!option.issue} onClick={() => void dispatch(option.action).then((ok) => { if (ok) close(); })}>
          <span>{option.label}</span>{option.fee && <strong>{option.fee}</strong>}
        </Button>
        {option.facility && <p className="healthcare-hint">{[option.provider, option.facility].filter(Boolean).join(' · ')}</p>}
        {option.reputation !== undefined && <p className="healthcare-hint">Reputation {option.reputation}%</p>}
        {option.payment?.gross ? <Rows items={medicalCostRows(option.payment, false)} /> :
          option.coverage && <p className="healthcare-hint">{option.coverage}</p>}
        {option.annualFee && <Rows items={[{ label: 'Estimated cost per Age Up', value: option.annualFee }]} />}
        {option.asksParent && <p className="healthcare-hint">Confirming this visit asks your caregiver to pay.</p>}
        {option.issue && <p className="healthcare-hint">{option.issue}</p>}
      </div>)}
    </div>
  </DetailDialog>;
}

function DoctorsPage({ life, detail, go }: { life: Life; detail?: string; go: Navigate }) {
  const { busy, clearMessage } = useGame();
  const { patient, initialService } = doctorRoute(detail);
  const [selection, setSelection] = useState<{ service: DoctorSelection | 'emergency'; caseId?: string } | undefined>(
    initialService ? { service: initialService } : undefined);
  const cases = doctorCases(life, patient);
  const name = patient === playerPatient ? 'You' : cases.length ? findContact(life, patient)?.name : undefined;
  const view = selection && doctorAppointments(life, selection.service, patient, selection.caseId);
  const info = selection && (selection.service === 'emergency' ? emergencyDoctorService : doctorServices[selection.service]);
  let description = view?.summary ?? (view?.appointments.length ? info?.detail : 'There is no appointment available for this patient here.');
  if (view?.current) {
    const condition = illnessName(view.current);
    const concern = view.current.diagnosis === 'diagnosed' ? condition : `${condition.charAt(0).toLowerCase()}${condition.slice(1)}`;
    description = name && patient !== playerPatient
      ? `Discuss care for ${name} and find out what can help with ${concern}.`
      : `Ask a clinician what can help with ${concern}.`;
  }
  return <>
    <FlatDirectory label="Doctor services">
      {cases.some(({ urgent }) => urgent) && <MenuRow {...emergencyDoctorService} opensDialog onClick={() => {
        clearMessage();
        setSelection({ service: 'emergency' });
      }} />}
      {doctorServiceIds.map((service) => <MenuRow key={service} {...doctorServices[service]} opensDialog
        onClick={() => { clearMessage(); setSelection({ service }); }} />)}
    </FlatDirectory>
    {selection && info && view && !life.pending && !life.notices.length &&
      <AppointmentDialog title={info.title} description={description ?? info.detail} icon={info.icon} appointments={view.appointments} close={() => setSelection(undefined)}>
        {view.current && <div className="healthcare-patient">
          {patient !== playerPatient && <strong>{name}</strong>}
          {view.caseLabels.length > 1 && <label>Condition
            <select value={caseId(view.current)} disabled={busy}
              onChange={(event) => setSelection({ service: selection.service, caseId: event.target.value })}>
              {view.caseLabels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>}
          <Rows items={[
            { label: view.current.diagnosis === 'diagnosed' ? 'Diagnosis' : 'Symptoms', value: illnessName(view.current) },
            { label: 'Severity', value: illnessSeverity(view.current) },
            { label: 'Current status', value: illnessStatus(view.current) },
          ]} />
        </div>}
        {view.current && (view.summary ? <p>{view.summary}</p> : !view.appointments.length && <p>There is no appointment available for this patient here.</p>)}
        {view.prescription && <>
          <p>{view.prescription}</p>
          <Button icon="glasses" onClick={() => go('accessories', detail ? `doctor~${detail}` : 'doctor')}>Manage Prescription Frames</Button>
        </>}
      </AppointmentDialog>}
  </>;
}

function MedicalRecordsPage({ life }: { life: Life }) {
  const { clearMessage } = useGame();
  const [selection, setSelection] = useState<'history' | 'coverage' | 'preventive'>();
  const view = selection === 'preventive' ? {
    rows: [], options: (['screening', 'vaccinations'] as const).flatMap((menu) => clinicDetails(life, menu).options),
  } : selection && clinicDetails(life, selection);
  const sections = { history: medicalMenus.history, coverage: medicalMenus.coverage,
    preventive: { title: 'Preventive Care', icon: 'syringe', detail: 'Optional screenings and vaccination.' } } as const;
  return <>
    <FlatDirectory label="Health records">
      {(['history', 'coverage', 'preventive'] as const).map((item) => <MenuRow key={item} {...sections[item]} opensDialog
        onClick={() => { clearMessage(); setSelection(item); }} />)}
    </FlatDirectory>
    {selection && view && !life.pending && !life.notices.length &&
      <AppointmentDialog {...sections[selection]} description={sections[selection].detail} mode={selection === 'history' ? 'details' : 'selection'}
        appointments={view.options.map(clinicalAppointment)} close={() => setSelection(undefined)}>
        <Rows items={view.rows} />
      </AppointmentDialog>}
  </>;
}

function ReproductiveCarePage({ life }: { life: Life }) {
  const { clearMessage } = useGame();
  const [selection, setSelection] = useState<typeof reproductiveServices[number] | 'prenatal'>();
  const pregnant = life.social.pregnancies?.some(({ mother }) => mother === playerPatient);
  const services = pregnant ? [...reproductiveServices, 'prenatal' as const] : reproductiveServices;
  const prenatal = selection === 'prenatal' ? clinicDetails(life, 'prenatal') : undefined;
  const options = prenatal ? prenatal.options.map(clinicalAppointment) :
    selection && selection !== 'prenatal' ? careSelection(life, { service: selection })?.options.map(basicAppointment) : undefined;
  const info = selection && (selection === 'prenatal' ? medicalMenus.prenatal : careServices[selection]);
  return <>
    <FlatDirectory label="Reproductive care">
      {services.map((item) => <MenuRow key={item} {...(item === 'prenatal' ? medicalMenus.prenatal : careServices[item])} opensDialog
        onClick={() => { clearMessage(); setSelection(item); }} />)}
    </FlatDirectory>
    {info && options && !life.pending && !life.notices.length &&
      <AppointmentDialog {...info} description={'prompt' in info ? info.prompt : info.detail} appointments={options} close={() => setSelection(undefined)} />}
  </>;
}

const fertilityServiceIds = Object.keys(fertilityServices) as FertilityService[];
const fertilityPrompts: Record<FertilityService, string> = {
  'donate-sperm': 'The clinic handles the donation anonymously. This appointment does not add a dependent to your household.',
  ivf: 'The clinic can try one IVF cycle with a consenting partner. If it succeeds, the pregnancy is recorded for next year’s birth.',
  surrogate: 'The clinic arranges a placement with you as the intended parent. The child will arrive on your next Age Up.',
  vasectomy: 'Confirm permanent contraception for this character. This does not change existing pregnancies or protect against infections.',
};

function FertilityPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selection, select] = useState<FertilityService>();
  const service = selection && fertilityServices[selection];
  const quote = selection && fertilityQuote(life, selection);
  const ongoing = life.social.pregnancies?.find(({ method }) => method !== undefined);
  return <>
    {ongoing && <p className="play-empty" role="status">
      {ongoing.method === 'surrogate' ? 'Surrogacy placement' : 'IVF pregnancy'} · Expected in {ongoing.dueYear}
    </p>}
    <FlatDirectory label="Fertility services">
      {fertilityServiceIds.map((id) => {
        const { title, detail, icon } = fertilityServices[id];
        return <MenuRow key={id} title={title} detail={detail} icon={icon} opensDialog disabled={busy}
          onClick={() => { clearMessage(); select(id); }} />;
      })}
    </FlatDirectory>
    {selection && service && quote && !life.pending && !life.notices.length &&
      <DetailDialog title={service.title}
        description={fertilityPrompts[selection]} mode="confirmation" eventCategory="Healthcare" titleIcon={<Icon name={service.icon} />} variant="activity"
        dismissDisabled={busy} onDismiss={() => { if (!busy) select(undefined); }}>
        <div className="healthcare-dialog-body">
          <Rows items={[{ label: 'Clinic', value: venueFor(life.character.city, 'clinic').name },
            ...(quote.payment ? medicalCostRows(quote.payment) : [{ label: 'Clinic payment', value: money(quote.fee) }])]} />
          {quote.issue && <p className="healthcare-hint" role="status">{quote.issue}</p>}
          <Feedback error={problem} />
          <Button kind="primary" disabled={busy || !!quote.issue} onClick={() => {
            void dispatch({ type: 'fertility', service: selection }).then((ok) => { if (ok) select(undefined); });
          }}>{selection === 'vasectomy' ? 'Confirm Vasectomy' : 'Confirm Appointment'}</Button>
        </div>
      </DetailDialog>}
  </>;
}

function PersonRow({ person, life, detail, onClick, opensDialog, disabled, headOnly, overall }: {
  person: Contact; life?: Life; detail?: string; onClick?: () => void; opensDialog?: boolean; disabled?: boolean; headOnly?: boolean; overall?: boolean;
}) {
  const role = contactRole(person, life);
  return <MenuRow title={person.name} avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender}
    headOnly={headOnly}
    context={knownNpcCustody(life, person.id) ? 'incarcerated' : undefined} />} onClick={onClick}
    opensDialog={opensDialog} disabled={disabled}
    detail={detail ?? `${role} · ${person.alive ? en.age(person.age) : 'Deceased'}`}>
    {(!overall || person.alive) && <PageMeter label={overall ? 'Relationship' : 'Affection'}
      value={overall && life ? relationshipSatisfaction(life, person) : person.bond.affection} />}
  </MenuRow>;
}

function RelationshipRow({ life, person, roster, rosterRole, originDetail, onClick }: {
  life: Life; person: Contact; roster?: boolean; rosterRole?: string; originDetail?: string; onClick: () => void;
}) {
  const rosterRoleId = useId();
  const id = roster ? rosterRoleId : `relationship-role-${person.id}`;
  const label = [rosterRole ?? contactRole(person, roster ? undefined : life), originDetail].filter(Boolean).join(' · ');
  return <button type="button" className={`relationship-entry${roster ? ' relationship-entry--roster' : ''}`}
    aria-label={person.name} aria-describedby={id} onClick={onClick}>
    <span className="relationship-avatar" aria-hidden="true"><Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace
      context={knownNpcCustody(life, person.id) ? 'incarcerated' : undefined} /></span>
    <span className="relationship-copy">
      <span className="relationship-name"><strong>{person.name}</strong> <span id={id}>{label}</span></span>
      {person.alive ? <span className="relationship-meter">
        <span>{relationshipStatus(life, person)}</span>
        <progress aria-label="Relationship" max={100} value={relationshipSatisfaction(life, person)} />
      </span> : <span className="relationship-meter">Deceased</span>}
    </span>
    <span className="relationship-chevron" aria-hidden="true">›</span>
  </button>;
}

function ExtracurricularsCatalog({ life, enrollment, initialClub, go }: {
  life: Life; enrollment: Enrollment; initialClub?: SchoolClubId; go: Navigate;
}) {
  const { busy, clearMessage, dispatch, problem } = useGame();
  const [pendingClub, setPendingClub] = useState<SchoolClubId>();
  const stage = enrollment.level;
  const joined = enrollment.extracurricular;
  const activeDialogClub = initialClub ?? pendingClub;
  const dialogClub = activeDialogClub && clubOffered(stage, activeDialogClub, enrollment.programId) && activeDialogClub !== joined
    ? schoolClub(activeDialogClub) : undefined;
  const isSchool = isSchoolStage(stage);
  const track = programById.get(enrollment.programId)?.track;
  const institutionLabel = isSchool ? 'School' : stage === 'vocational' ? 'College' :
    stage === 'postgraduate' ? (track === 'professional' ? 'Professional School' : 'Graduate School') : 'University';
  const institutionNoun = clubInstitutionNoun(stage, enrollment.programId);
  const clubJoinDescription = (id: SchoolClubId) => {
    const displayName = clubDisplayName(id, stage);
    const mode = clubEntryMode(id, stage);
    if (mode === 'tryout') return `Try out for your ${institutionNoun}’s ${displayName.toLowerCase()} team.`;
    if (mode === 'application') return `Submit an application to join ${displayName} and help plan ${institutionNoun} events.`;
    if (mode === 'audition') {
      return id === 'drama'
        ? `Audition for ${displayName} to perform in ${institutionNoun} productions.`
        : `Audition for ${displayName} to perform at ${institutionNoun} concerts.`;
    }
    return clubDescription(id, stage, enrollment.programId);
  };
  const clubJoinLabel = (id: SchoolClubId) => {
    const club = schoolClub(id);
    const mode = clubEntryMode(id, stage);
    if (mode === 'tryout') return 'Try Out';
    if (mode === 'application') return 'Submit Application';
    if (mode === 'audition') return 'Audition';
    return club.category === 'Sports' ? 'Join Activity' : 'Join Club';
  };
  const clubSelectionNote = (id: SchoolClubId) => {
    const mode = clubEntryMode(id, stage);
    if (mode === 'tryout') return 'Requires tryout';
    if (mode === 'application') return 'Requires application';
    if (mode === 'audition') return 'Requires audition';
    return undefined;
  };
  const closeClubDialog = () => {
    setPendingClub(undefined);
    if (initialClub) go('extracurriculars', undefined, true);
  };
  const joinControl = activeDialogClub && dialogClub
    ? academicControl(life, { type: 'school-club', action: 'join', club: activeDialogClub }, clubJoinLabel(activeDialogClub), dialogClub.icon)
    : undefined;
  const selectionNote = activeDialogClub && dialogClub ? clubSelectionNote(activeDialogClub) : undefined;
  const joinedRow = (id: SchoolClubId) => {
    const club = schoolClub(id);
    return <MenuRow key={id} icon={club.icon} title={clubDisplayName(id, stage)} detail={clubDescription(id, stage, enrollment.programId)} chevron onClick={() => go('school-club', id)} />;
  };
  const availableRow = (id: SchoolClubId) => {
    const club = schoolClub(id);
    return <MenuRow key={id} icon={club.icon} title={clubDisplayName(id, stage)} detail={clubDescription(id, stage, enrollment.programId)} opensDialog
      onClick={() => { clearMessage(); setPendingClub(id); }} />;
  };
  return <>
    <h2 className="school-section-title">Current Activity</h2>
    <FlatDirectory label="Current activity">{joined ? joinedRow(joined) : <p className="play-empty">You can join one activity at a time.</p>}</FlatDirectory>
    {(['Academic Clubs', 'Sports', 'Arts & Creative'] as const).map((category) => {
      const choices = schoolClubIds.filter((id) => id !== joined && clubOffered(stage, id, enrollment.programId) && schoolClub(id).category === category);
      return choices.length ? <div key={category}><h2 className="school-section-title">{category}</h2>
        <FlatDirectory label={category}>{choices.map(availableRow)}</FlatDirectory></div> : null;
    })}
    {activeDialogClub && dialogClub && joinControl && !life.pending && !life.notices.length && (
      <DetailDialog
        title={clubDisplayName(activeDialogClub, stage)}
        description={clubJoinDescription(activeDialogClub)} mode="confirmation" dismissDisabled={busy}
        titleIcon={<Icon name={dialogClub.icon} />}
        eventCategory={institutionLabel}
        variant="school"
        onDismiss={() => { if (!busy) closeClubDialog(); }}
      >
        <div className="school-confirm">
          <div className="school-club-info-box">
            <p className="school-club-info-main">
              <span className="school-club-info-label">Develops: </span>
              <strong className="school-club-info-value">{skills[dialogClub.skill].name}</strong>
            </p>
            {selectionNote && <p className="school-club-info-meta">{selectionNote}</p>}
          </div>
          {(problem || joinControl.issue) && (
            <p className={`recreation-notice${problem ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>
              {problem ?? joinControl.issue}
            </p>
          )}
          <div className="ent-confirm-actions">
            <Button kind="primary" disabled={busy || !!joinControl.issue}
              onClick={() => void dispatch(joinControl.action).then((saved) => { if (saved) closeClubDialog(); })}>
              {joinControl.label}
            </Button>
          </div>
        </div>
      </DetailDialog>
    )}
  </>;
}

function ActiveSchoolClub({ enrollment, go }: { enrollment: Enrollment; go: Navigate }) {
  const id = enrollment.extracurricular;
  if (!id) return null;
  const club = schoolClub(id);
  const role = enrollment.clubLeader ? clubLeadershipTitle(id) : 'Member';
  return <div className="school-summary">
    <MenuRow icon={club.icon} title={clubDisplayName(id, enrollment.level)} detail={`Extracurricular Activity · ${role}`} chevron
      onClick={() => go('school-club', `${id}~education`)} />
  </div>;
}

function SchoolPage({ life, go, showingDetails }: { life: Life; go: Navigate; showingDetails: boolean }) {
  const enrollment = life.academic.enrollment!;
  const policies = policyForCity(life.character.city);
  const fees = enrollmentControls(life);
  const stage = academicProgramName(enrollment.programId);
  const originalCampus = isSchoolStage(enrollment.level) && enrollment.institutionId === schoolCampuses(life.character.city, enrollment.level)[0].id;
  const name = originalCampus ? institutionCard(life, enrollment).name : institutionName(enrollment.institutionId);
  return <>
    <PrimaryCatalog label="Current school" icon="school" title={name} detail={stage} opensDialog
      disabled={!canOpenCatalogDetails(life)} onClick={() => go('institution-info')}>
      {enrollment.performanceRecorded ? <PageMeter label="Grades" value={enrollment.performance} /> : gradeLabel(enrollment)}
    </PrimaryCatalog>
    <ActiveSchoolClub enrollment={enrollment} go={go} />
    <h2 className="school-section-title">School Actions</h2>
    <FlatDirectory label="School actions">
      <MenuRow icon="school" title="Change Schools" detail="Choose another campus in your city." chevron onClick={() => go('change-schools')} />
      <MenuRow icon="extracurricular" title="Extracurricular Activities" detail="Try a club or a school sport." chevron onClick={() => go('extracurriculars')} />
      <MenuRow icon="classroom" title="Class" detail="See your current class roster." chevron onClick={() => go('class')} />
      <MenuRow icon="guidance" title="Faculty" detail="Meet your teacher and ask for help." chevron onClick={() => go('faculty')} />
      <MenuRow icon="medical" title="School Nurse" detail="Review your health and find care." chevron onClick={() => go('school-nurse')} />
      <AcademicActivityRows life={life} />
      {life.character.age >= policies.employment.partTimeAge && <MenuRow icon="career" title="View Occupation" detail="Find work that fits your school schedule."
        chevron onClick={() => go('career', 'education')} />}
      {life.character.age >= policies.education.leaving && <MenuRow icon="decline" title="Drop Out" detail="Leave your current school enrollment." chevron onClick={() => go('withdraw')} />}
    </FlatDirectory>
    {enrollment.tuition > 0 && fees.length > 0 && <PageGroup title="Funding"><ControlRows controls={fees} go={go} /></PageGroup>}
    {showingDetails && canOpenCatalogDetails(life) && <DetailDialog title="Institution Details"
      description={`Review your current enrollment and academic progress at ${name}.`} mode="details" eventCategory="Education" titleIcon={<Icon name="school" />} onDismiss={() => go('education', undefined, true)}>
      <div className="detail-identity"><span className="play-row-icon"><Icon name="school" /></span>
        <div><strong>{name}</strong><p>{stage}</p></div>
      </div>
      <Rows items={[{ label: 'Grades', value: gradeLabel(enrollment) }, ...enrollmentRows(life).slice(1)]} />
      <MenuRow icon="history" title="Academic Records" chevron onClick={() => go('records', undefined, true)} />
    </DetailDialog>}
  </>;
}

function AcademicActivityRows({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  return academicActivities(life).map(({ action, label, icon, detail, issue }) =>
    <MenuRow key={label} icon={icon} title={label} detail={issue ?? detail} disabled={busy || !!issue}
      onClick={() => void dispatch(action)} />);
}

const profileAttributes: readonly { id: 'health' | 'happiness' | 'smarts' | 'looks' | 'athleticism' | 'discipline'; icon: Emoji }[] = [
  { id: 'health', icon: 'health' },
  { id: 'happiness', icon: 'thanks' },
  { id: 'smarts', icon: 'thoughts' },
  { id: 'looks', icon: 'mirror' },
  { id: 'athleticism', icon: 'running' },
  { id: 'discipline', icon: 'study' },
];

function PlayerProfilePage({ life, go }: { life: Life; go: Navigate }) {
  const [talentOpen, setTalentOpen] = useState(false);
  const { character } = life;
  const talentSpec = talentSpecFor(character.talent);
  const physique = talentPhysiqueLabel(character.talent);
  const incarcerated = !!activePrison(life);
  const hospitalized = !incarcerated && isHospitalized(life);
  const education = educationStatus(life);
  const roleShowsEducation = !incarcerated && !hospitalized && !(life.career.current && !life.academic.enrollment);
  const roleLabel = incarcerated ? 'In custody'
    : hospitalized ? 'Hospitalized'
    : royalDisplayTitle(life) ? `${royalDisplayTitle(life)} · ${activeRoyalty(life)!.houseName}`
    : activeService(life) ? serviceHeadline(activeService(life)!)
    : (life.career.current || currentSportsContract(life) || activeCompany(life) || activeFameTrack(life) || activeCombatCareer(life)) && !life.academic.enrollment ? careerCard(life).title
    : isSchoolStage(life.academic.enrollment?.level) ? `${education} student` : education;
  const birthCountry = character.birthCountry ?? countries[countryOf(character.birthCity)].name;
  const nationality = countries[character.nationality ?? countryOf(character.birthCity)].name;
  const residency = currentResidency(life);
  const residencyYears = residency.years === 1 ? '1 yr' : `${residency.years} yrs`;
  const citizenshipNames = activeCitizenships(life).map(({ country }) => countries[country].name);
  const showCitizenship = citizenshipNames.length > 1 || citizenshipNames[0] !== nationality || residency.type !== 'Citizen';
  const healthRows = profileHealthRows(life);
  const ageLabel = character.causeOfDeath ? `Age ${character.age} · Deceased` : `Age ${character.age}`;
  const genderLabel = genderLabels[playerGender(character)];
  const hasActiveIllness = !character.causeOfDeath && life.illnesses.some(({ patient }) => patient === playerPatient);
  const isPregnant = !incarcerated && life.social.pregnancies?.some(({ mother }) => mother === playerPatient);

  return <div className="prof-page">
    <section className="prof-hero" aria-label="Character overview">
      <div className="prof-avatar">
        <Portrait appearance={character.appearance} age={character.age} gender={character.gender} focusFace
          label="Your portrait" context={incarcerated ? 'incarcerated' : undefined} />
      </div>
      <div className="prof-identity">
        <h2 className="prof-name">{characterName(character)}</h2>
        <p className="prof-role">{roleLabel}</p>
        <p className="prof-meta">
          <span className="prof-meta-icon" aria-hidden="true"><Icon name="world" /></span>
          <span>{ageLabel} · {genderLabel} · {nationality}</span>
        </p>
      </div>
    </section>

    <PageGroup title="Personal Information">
      <ul className="prof-info-list">
        <li className="prof-info-row">
          <span className="prof-info-label">Birthplace</span>
          <div className="prof-info-body">
            <span className="prof-info-primary">{character.birthCity}, {birthCountry}</span>
            <span className="prof-info-secondary">Born {character.birthYear}</span>
          </div>
        </li>
        <li className="prof-info-row">
          <span className="prof-info-label">Residence</span>
          <div className="prof-info-body">
            <span className="prof-info-primary">{character.city}, {character.country}</span>
            <span className="prof-info-secondary">{residency.type} · {residencyYears} · Year {life.year}</span>
          </div>
        </li>
        {showCitizenship && <li className="prof-info-row">
          <span className="prof-info-label">Citizenship</span>
          <div className="prof-info-body">
            <span className="prof-info-primary">{citizenshipNames.join(', ')}</span>
            {citizenshipNames.length > 1 && <span className="prof-info-secondary">Active citizenships</span>}
          </div>
        </li>}
        {physique && <li className="prof-info-row">
          <span className="prof-info-label">Physique</span>
          <div className="prof-info-body">
            <span className="prof-info-primary">{physique}</span>
          </div>
        </li>}
        {!roleShowsEducation && <li className="prof-info-row">
          <span className="prof-info-label">Education</span>
          <div className="prof-info-body">
            <span className="prof-info-primary">{education}</span>
          </div>
        </li>}
      </ul>
    </PageGroup>

    {character.talent && <PageGroup title="Special Talent">
      <MenuRow
        icon={talentSpec?.icon ?? 'star'}
        title={talentLabels[character.talent]}
        detail={talentSpec ? talentSpec.careerPath : 'Natural aptitude.'}
        value={physique ?? 'Active'}
        opensDialog
        onClick={() => setTalentOpen(true)}
      />
    </PageGroup>}

    {healthRows.length > 0 && <PageGroup title="Health Status">
      <ul className="prof-info-list">
        {healthRows.map((item) => (
          <li className="prof-info-row" key={item.label}>
            <span className="prof-info-label">{item.label}</span>
            <div className="prof-info-body">
              <span className="prof-info-primary">{item.value}</span>
            </div>
          </li>
        ))}
      </ul>
    </PageGroup>}

    <PageGroup title="Life Records">
      {hasActiveIllness && <MenuRow icon="medical" title="Open Doctors" detail="Review active conditions." chevron onClick={() => go('doctor', 'player-profile')} />}
      <MenuRow icon="history" title="Career History" detail="Review past jobs and earnings." chevron onClick={() => go('career-history')} />
      <MenuRow icon="university" title="Academic Records" detail="Grades, education history, and achievements." chevron onClick={() => go('records', 'player-profile')} />
      <MenuRow icon="history" title="Health Records" detail="Medical history and coverage." chevron onClick={() => go('medical-records')} />
      {isPregnant && <MenuRow icon="medical" title="Reproductive Care" detail="Review prenatal care." chevron onClick={() => go('reproductive-care', 'player-profile')} />}
      <MenuRow icon="tree" title="Family Tree" chevron onClick={() => go('family-tree')} />
      <MenuRow icon="crown" title="Family Legacy" detail={`Generation ${legacyInfo(life).generation} · ${legacyInfo(life).familyName} dynasty`} chevron onClick={() => go('legacy')} />
      <MenuRow icon="world" title="World" detail="News, cities, and relocation." chevron onClick={() => go('world')} />
    </PageGroup>
    {talentOpen && character.talent && <DetailDialog
      title={`${talentLabels[character.talent]} Talent`}
      description={talentSpec?.shortSummary ?? 'Gives a natural advantage across related skills and life events.'}
      eventCategory="Special Talent"
      titleIcon={<Icon name={talentSpec?.icon ?? 'star'} />}
      mode="details"
      variant="activity"
      onDismiss={() => setTalentOpen(false)}
    >
      <Rows items={[
        { label: 'Career edge', value: talentSpec?.careerPath ?? 'General aptitude' },
        ...(physique ? [{ label: 'Physique', value: physique }] : []),
        ...(talentSpec ? talentSpec.perks.map((perk, idx) => ({ label: `Benefit ${idx + 1}`, value: perk })) : []),
      ]} />
    </DetailDialog>}
  </div>;
}

function AcademicRecordsPage({ life }: { life: Life }) {
  const { current, history, qualifications, achievementGroups, clubHistory, scholarships } = academicRecordsView(life);
  const empty = !current && !history.length && !qualifications.length && !achievementGroups.length && !clubHistory.length && !scholarships.length;
  if (empty) return <p className="play-empty">No academic records yet.</p>;
  return <div className="acad-records">
    {current && <PageGroup title="Current Enrollment">
      <div className="acad-current">
        <div className="acad-current-head">
          <span className="acad-edu-icon" aria-hidden="true"><Icon name={current.icon} /></span>
          <div className="acad-current-copy">
            <strong className="acad-primary">{current.institution}</strong>
            <span className="acad-secondary">{[current.level, current.program, current.yearLabel].filter(Boolean).join(' · ')}</span>
          </div>
        </div>
        <div className="acad-stats-row">
          {current.stats.map((stat) => (
            <div className="acad-stat" key={stat.key}>
              <span className="acad-stat-label">{stat.label}</span>
              <span className="acad-stat-value">{stat.display}</span>
              <span className="acad-stat-track" aria-hidden="true">
                <span className={`acad-stat-fill acad-stat-fill--${stat.tone}`} style={{ width: `${Math.max(0, Math.min(100, stat.value ?? 0))}%` }} />
              </span>
            </div>
          ))}
        </div>
        {current.notes.length > 0 && <div className="acad-notes">
          {current.notes.map((note) => <span key={note}>{note}</span>)}
        </div>}
      </div>
    </PageGroup>}
    {history.length > 0 && <PageGroup title="Education History">
      <ul className="acad-timeline">
        {history.map((entry) => (
          <li className="acad-timeline-item" key={entry.key}>
            <span className={`acad-timeline-dot acad-timeline-dot--${entry.statusTone}`} aria-hidden="true" />
            <div className="acad-row-main">
              <strong className="acad-primary">{entry.institution}</strong>
              <span className="acad-secondary">{[entry.level, entry.program, entry.period].filter(Boolean).join(' · ')}</span>
            </div>
            <div className="acad-row-aside">
              <span className={`acad-status acad-status--${entry.statusTone}`}>{entry.statusLabel}</span>
              {entry.grade && <span className="acad-grade">{entry.grade}</span>}
            </div>
          </li>
        ))}
      </ul>
    </PageGroup>}
    {qualifications.length > 0 && <PageGroup title="Qualifications">
      <ul className="acad-list">
        {qualifications.map((item) => (
          <li className="acad-item" key={item.key}>
            <span className="acad-item-icon" aria-hidden="true"><Icon name="university" /></span>
            <div className="acad-row-main">
              <strong className="acad-primary">{item.title}</strong>
              <span className="acad-secondary">{item.institution} · {item.year}</span>
            </div>
            {item.grade && <div className="acad-row-aside"><span className="acad-grade">{item.grade}</span></div>}
          </li>
        ))}
      </ul>
    </PageGroup>}
    {achievementGroups.length > 0 && <PageGroup title="Achievements">
      <div className="acad-ach-groups">
        {achievementGroups.map((group) => (
          <section className="acad-ach-group" key={group.key}>
            <header className="acad-ach-header">
              <span className="acad-ach-year">{group.year}</span>
              <span className="acad-ach-context">{group.institution} · {group.level}</span>
            </header>
            <ul className="acad-ach-list">
              {group.items.map((item) => (
                <li className="acad-ach-item" key={item.key}>
                  <span className="acad-ach-emoji" aria-hidden="true"><Icon name={item.icon} /></span>
                  <span className="acad-ach-title">{item.title}</span>
                  <span className="acad-ach-cat">{item.category}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </PageGroup>}
    {clubHistory.length > 0 && <PageGroup title="Extracurricular History">
      <ul className="acad-list">
        {clubHistory.map((entry) => (
          <li className="acad-item" key={entry.key}>
            <span className="acad-item-icon" aria-hidden="true"><Icon name={entry.icon} /></span>
            <div className="acad-row-main">
              <strong className="acad-primary">{entry.club}</strong>
              <span className="acad-secondary">{entry.institution} · {entry.period}</span>
            </div>
            <div className="acad-row-aside">
              <span className="acad-meta">{entry.role}</span>
              <span className="acad-grade">{entry.summary}</span>
            </div>
          </li>
        ))}
      </ul>
    </PageGroup>}
    {scholarships.length > 0 && <PageGroup title="Scholarships">
      <ul className="acad-list">
        {scholarships.map((item) => (
          <li className="acad-item" key={item.key}>
            <span className="acad-item-icon" aria-hidden="true"><Icon name="history" /></span>
            <div className="acad-row-main">
              <strong className="acad-primary">{item.title}</strong>
              <span className="acad-secondary">{item.program} · {item.year}</span>
              <span className="acad-secondary">{item.summary}</span>
            </div>
          </li>
        ))}
      </ul>
    </PageGroup>}
  </div>;
}

function EducationPrograms({ life, go }: { life: Life; go: Navigate }) {
  const [institution, setInstitution] = useState(() => {
    if (life.academic.qualifications.some(({ level }) => level === 'undergraduate')) return '';
    return institutions.find(({ city, type }) => city === life.character.city && type === 'university')?.id ?? '';
  });
  const available = availableProgramGroups(life);
  if (!available.length) return <p className="play-empty">Programs open at age 18.</p>;
  const campuses = new Set(available.flatMap(({ programs }) => programs.map(({ institutionId }) => institutionId)));
  const groups = availableProgramGroups(life, campuses.has(institution) ? institution : '');
  return <>
    {campuses.size > 1 && <PageGroup title="Choose an institution">
      <div className="play-group-inset field-grid"><label>Institution<select value={campuses.has(institution) ? institution : ''}
        onChange={(event) => setInstitution(event.target.value)}>
        <option value="">All institutions</option>
        {institutions.filter(({ id }) => campuses.has(id)).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select></label></div>
    </PageGroup>}
    {groups.map(({ level, title, programs }) => <PageGroup key={title} title={title}>
      {programs.map((item) => <MenuRow key={item.id} icon={level === 'vocational' ? 'vocational' : 'university'} title={item.title}
        detail={`${institutionName(item.institutionId)} · ${item.duration} yr · ${money(item.tuition)}/year`}
        chevron onClick={() => go('program', item.id)} />)}
    </PageGroup>)}
  </>;
}

function ThreesomeDialog({ life, onClose }: { life: Life; onClose: () => void }) {
  const { busy, problem, dispatch } = useGame();
  const candidates = intimacyGuests(life);
  const [firstId, setFirstId] = useState<string>(() => candidates[0]?.id ?? '');
  const first = candidates.find(({ id }) => id === firstId) ?? candidates[0];
  const secondCandidates = first ? intimacyGuests(life, first) : [];
  const [secondId, setSecondId] = useState<string>(() => (candidates[0] ? intimacyGuests(life, candidates[0])[0]?.id ?? '' : ''));
  const second = secondCandidates.find(({ id }) => id === secondId) ?? secondCandidates[0];
  const action = first && second ? { type: 'intimacy', encounter: 'threesome', first: first.id, second: second.id } as const : undefined;
  const issue = action ? intimacyIssue(life, action) : intimacyIssue(life, { encounter: 'threesome' });

  return <DetailDialog title="Threesome"
    description="Choose two eligible adults in your city to invite for a private evening together. Everyone must agree before continuing." mode="selection" eventCategory="Love" variant="activity"
    titleIcon={<Icon name="blackHeart" />} dismissDisabled={busy} onDismiss={() => { if (!busy) onClose(); }}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && action && !issue) {
        onClose();
        void dispatch(action);
      }
    }}>
      {first && <div className="event-identity">
        <Portrait appearance={first.appearance} age={first.age} gender={first.gender} focusFace label={`Portrait of ${first.name}`} />
        <div><strong>{first.name}</strong><span>{en.age(first.age)} · {contactRole(first, life)}</span></div>
      </div>}
      {second && <div className="event-identity">
        <Portrait appearance={second.appearance} age={second.age} gender={second.gender} focusFace label={`Portrait of ${second.name}`} />
        <div><strong>{second.name}</strong><span>{en.age(second.age)} · {contactRole(second, life)}</span></div>
      </div>}
      {candidates.length > 0 && <label>First Guest
        <select value={first?.id ?? ''} disabled={busy} onChange={(event) => {
          const nextFirst = candidates.find(({ id }) => id === event.target.value);
          setFirstId(event.target.value);
          if (nextFirst) {
            const nextSeconds = intimacyGuests(life, nextFirst);
            if (!nextSeconds.some(({ id }) => id === secondId)) setSecondId(nextSeconds[0]?.id ?? '');
          }
        }}>
          {candidates.map((person) => <option key={person.id} value={person.id}>{person.name} ({contactRole(person, life)})</option>)}
        </select>
      </label>}
      {secondCandidates.length > 0 && <label>Second Guest
        <select value={second?.id ?? ''} disabled={busy} onChange={(event) => setSecondId(event.target.value)}>
          {secondCandidates.map((person) => <option key={person.id} value={person.id}>{person.name} ({contactRole(person, life)})</option>)}
        </select>
      </label>}
      {issue && <p className="healthcare-hint" role="status">{issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" icon="blackHeart" kind="primary" disabled={busy || !action || !!issue}>Continue</Button>
    </form>
  </DetailDialog>;
}

function LoveSearchDialog({ kind, life, onClose }: { kind: 'date' | 'hookup'; life: Life; onClose: () => void }) {
  const { busy, problem, dispatch } = useGame();
  const isDate = kind === 'date';
  const action: Action = isDate ? { type: 'dating-match', source: 'date' } : { type: 'intimacy', encounter: 'hookup' };
  const control = isDate ? datingControls(life).find((item) => item.action.type === 'dating-match' && item.action.source === 'date') : hookupControl(life);
  const issue = control?.issue ?? null;

  return <DetailDialog title={isDate ? 'Find a Date' : 'Hook Up'}
    description={isDate ? 'Attend a local singles event to meet someone new.' : 'Look for a consenting adult interested in a casual one-night encounter.'} mode="confirmation" eventCategory="Love" variant="activity"
    titleIcon={<Icon name={isDate ? 'rose' : 'blackHeart'} />} dismissDisabled={busy} onDismiss={() => { if (!busy) onClose(); }}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !issue) {
        onClose();
        void dispatch(action);
      }
    }}>
      <Rows items={[
        { label: 'Location', value: life.character.city },
        { label: 'Dating interest', value: loveInterestLabel(life) },
      ]} />
      {issue && <p className="healthcare-hint" role="status">{issue}</p>}
      <Feedback error={problem} />
      <Button type="submit" icon={isDate ? 'rose' : 'blackHeart'} kind="primary" disabled={busy || !!issue}>
        {isDate ? 'Find a Date' : 'Find a Match'}
      </Button>
    </form>
  </DetailDialog>;
}

function GroupEncounter({ life }: { life: Life }) {
  const { busy, dispatch } = useGame();
  const [selected, select] = useState<string>();
  const candidates = intimacyGuests(life);
  const first = candidates.find(({ id }) => id === selected);
  const issue = intimacyIssue(life, { encounter: 'threesome' });
  return <PageGroup title={first ? 'Choose Second Guest' : 'Choose First Guest'}>
    {issue && !life.pending && <p className="play-empty">{issue}</p>}
    {first && <MenuRow icon="person" title="Change First Guest" detail={first.name} disabled={busy} onClick={() => select(undefined)} />}
    {(first ? intimacyGuests(life, first) : candidates).map((person) =>
      <PersonRow key={person.id} life={life} person={person} opensDialog={!!first} disabled={busy || !!issue} onClick={() => {
        if (!first) select(person.id);
        else void dispatch({ type: 'intimacy', encounter: 'threesome', first: first.id, second: person.id })
          .then((success) => { if (success) select(undefined); });
      }} />)}
  </PageGroup>;
}

function ControlRows({ controls, go }: { controls: EducationControl[]; go: Navigate }) {
  const { busy, dispatch } = useGame();
  return controls.map((item) => <MenuRow key={item.label} icon={item.icon} title={item.label}
    detail={item.issue ?? item.detail} disabled={busy || !!item.issue} onClick={() => {
      void dispatch(item.action).then((success) => {
        const action = item.action;
        if (success && (action.type === 'drop-out' || (action.type === 'enroll-program' &&
          useGame.getState().slot?.life.academic.enrollment?.programId === action.programId))) go('education');
        if (success && (item.action.type === 'accept-job' || item.action.type === 'resign' || item.action.type === 'retire')) go('career');
      });
    }} />);
}

function AssetImage({ listing, large = false }: { listing: AssetListing; large?: boolean }) {
  return <VehicleArtwork listing={listing} large={large} />;
}

function VehicleConditionBar({ value, compact = false }: { value: number; compact?: boolean }) {
  const tone = vehicleConditionTone(value);
  const label = vehicleConditionLabel(value);
  return <div className={`vehicle-condition${compact ? ' vehicle-condition--compact' : ''}`}>
    <div className="vehicle-condition-head">
      <span>{compact ? label : 'Condition'}</span>
      <strong>{compact ? `${value}%` : `${value}% · ${label}`}</strong>
    </div>
    <div className="vehicle-condition-track" role="progressbar" aria-label="Vehicle condition" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <span className={`vehicle-condition-fill vehicle-condition--${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  </div>;
}

function JobListings({ life, go, type, filters, setFilters }: {
  life: Life; go: Navigate; type: EmploymentType; filters: JobFilters; setFilters: (filters: JobFilters) => void;
}) {
  const { busy, dispatch, problem } = useGame();
  const [selectedId, setSelectedId] = useState<string>();
  const listings = jobListings(life, { ...filters, type });
  const selected = selectedId ? listings.find((item) => item.id === selectedId) : undefined;
  const controls = selected ? vacancyActions(life, selected) : [];
  const adultAge = policyForCity(life.character.city).legal.adulthood;
  const advancedCount = Number(!!filters.industry) + Number(!!filters.city) + Number(filters.minimumSalary > 0);
  return <>
    <PageGroup title={`Open positions · ${life.year}`}>
      <div className="play-group-inset field-grid job-filters">
        <label>Search by job or employer<input type="search" value={filters.query} placeholder="Title or company"
          onChange={(event) => setFilters({ ...filters, query: event.target.value })} /></label>
        <label>Eligibility<select value={filters.eligible ? 'eligible' : 'all'} onChange={(event) => setFilters({ ...filters, eligible: event.target.value === 'eligible' })}>
          <option value="all">All jobs</option><option value="eligible">Eligible jobs only</option>
        </select></label>
      </div>
      <details className="job-advanced-filters">
        <summary>Advanced Filters{advancedCount ? ` (${advancedCount})` : ''}</summary>
        <div className="play-group-inset field-grid">
          <label>Industry<select value={filters.industry} onChange={(event) => setFilters({ ...filters, industry: event.target.value as JobFilters['industry'] })}>
            <option value="">All industries</option>{industries.map((industry) => <option key={industry}>{industry}</option>)}
          </select></label>
          <label>Location<select value={filters.city} onChange={(event) => setFilters({ ...filters, city: event.target.value as JobFilters['city'] })}>
            <option value="">All cities</option>{countryCities(countryOf(life.character.city)).map((city) => <option key={city}>{city}</option>)}
          </select></label>
          <label>Minimum annual salary<select value={filters.minimumSalary} onChange={(event) => setFilters({ ...filters, minimumSalary: Number(event.target.value) })}>
            <option value={0}>Any salary</option>{[25000, 40000, 60000, 90000, 120000, 160000].map((amount) =>
              <option key={amount} value={amount}>{money(amount)}+</option>)}
          </select></label>
          {advancedCount > 0 && <Button kind="plain" onClick={() => setFilters({ ...filters, industry: '', city: '', minimumSalary: 0 })}>Clear Filters</Button>}
        </div>
      </details>
    </PageGroup>
    <FlatDirectory label={`${listings.length} vacancies`}>
      {listings.length ? listings.map((listing) => <MenuRow key={listing.id} icon={jobIcon(listing.job)} title={listing.job.title}
        detail={listingSummaryDetail(listing)}
        value={money(listing.salary)} opensDialog onClick={() => setSelectedId(listing.id)} />) :
        <p className="play-empty">No jobs match these filters.</p>}
    </FlatDirectory>
    {selected && !life.pending && !life.notices.length && <DetailDialog title={selected.job.title}
      description={`${selected.employer.name} is hiring in ${selected.employer.city}. Review the pay and requirements for this position.`} mode="decision" eventCategory="Career" variant="activity"
      titleIcon={<Icon name={jobIcon(selected.job)} />} dismissDisabled={busy} onDismiss={() => { if (!busy) setSelectedId(undefined); }}>
      <div className="activity-form field-grid">
        <Rows items={vacancyRows(selected, life)} />
        <Feedback error={problem} />
        {controls.map((control) => (
          <Button key={control.label} icon={control.icon}
            kind={control.action.type === 'decline-job' ? 'plain' : 'primary'}
            disabled={busy || !!control.issue}
            onClick={() => {
              setSelectedId(undefined);
              void dispatch(control.action).then((saved) => {
                if (saved && control.action.type === 'accept-job') go('career');
              });
            }}>{control.label}</Button>
        ))}
        {selected.employer.city !== life.character.city && life.character.age >= adultAge && (
          <Button icon="train" kind="plain" disabled={busy} onClick={() => {
            setSelectedId(undefined);
            go('world-city', [citySlug(selected.employer.city), 'job', selected.id, type === 'part-time' ? 'part-time-jobs' : ''].filter(Boolean).join('~'));
          }}>View Relocation Options</Button>
        )}
      </div>
    </DetailDialog>}
  </>;
}

function Finances({ life, historyOnly = false, go }: { life: Life; historyOnly?: boolean; go: Navigate }) {
  const yearFieldId = useId();
  const defaultYear = historyOnly ? life.year : (life.finance.lastSettledYear ?? life.year);
  const [year, setYear] = useState<number | null>(defaultYear);
  const selectedYear = year ?? defaultYear;
  const entries = financeEntries(life, year);
  const details = historyOnly ? undefined : financialDetailsView(life);
  const hasAnnualBars = !!details && (details.annual.incomeShare > 0 || details.annual.expenseShare > 0);
  const hasProjectionBreakdown = !!details && (details.annual.incomeBreakdown.length > 0 || details.annual.expenseBreakdown.length > 0);
  return <div className="fin-page">
    {details && <>
      <section className="fin-overview" aria-label="Financial overview">
        <div className="fin-net-worth">
          <span className="fin-hero-icon" aria-hidden="true"><Icon name="assets" /></span>
          <div className="fin-net-copy">
            <span className="fin-kicker">Net Worth</span>
            <strong className={`fin-net-amount${details.netWorthTone === 'negative' ? ' fin-val--neg' : ''}`}>{details.netWorth}</strong>
            {details.netWorthChange && <span className={`fin-delta fin-delta--${details.netWorthChange.tone}`}>{details.netWorthChange.label}</span>}
          </div>
        </div>
        <div className="fin-summary-pair">
          <div className="fin-stat-tile">
            <span className="fin-stat-label">Bank Balance</span>
            <strong className={`fin-stat-amount${details.bankTone === 'negative' ? ' fin-val--neg' : ''}`}>{details.bankBalance}</strong>
          </div>
          <div className="fin-stat-tile">
            <span className="fin-stat-label">Total Assets</span>
            <strong className="fin-stat-amount">{details.totalAssets}</strong>
          </div>
        </div>
      </section>

      <PageGroup title="Annual Finances">
        <div className="fin-annual">
          <div className="fin-flow-row">
            <div className="fin-flow-head">
              <span className="fin-flow-label"><Icon name="harder" /><span>Annual Income</span></span>
              <span className={`fin-flow-amount${details.annual.incomeShare > 0 ? ' fin-val--pos' : ''}`}>{details.annual.income}</span>
            </div>
            {hasAnnualBars && <span className="fin-bar-track" aria-hidden="true">
              <span className="fin-bar-fill fin-bar-fill--pos" style={{ width: `${details.annual.incomeShare}%` }} />
            </span>}
          </div>
          <div className="fin-flow-row">
            <div className="fin-flow-head">
              <span className="fin-flow-label"><Icon name="receipt" /><span>Annual Expenses</span></span>
              <span className={`fin-flow-amount${details.annual.expenseShare > 0 ? ' fin-val--neg' : ''}`}>{details.annual.expenses}</span>
            </div>
            {hasAnnualBars && <span className="fin-bar-track" aria-hidden="true">
              <span className="fin-bar-fill fin-bar-fill--neg" style={{ width: `${details.annual.expenseShare}%` }} />
            </span>}
          </div>
          <div className="fin-annual-net">
            <span>{details.annual.netLabel}</span>
            <strong className={details.annual.netTone === 'positive' ? 'fin-val--pos' : details.annual.netTone === 'negative' ? 'fin-val--neg' : undefined}>
              {details.annual.net}
            </strong>
          </div>
          {details.annual.savingsInterestNote && <p className="fin-note">{details.annual.savingsInterestNote}</p>}
        </div>
        {hasProjectionBreakdown && <details className="fin-disclosure">
          <summary>Estimated income &amp; expense breakdown</summary>
          <div className="fin-disclosure-body">
            {details.annual.incomeBreakdown.length > 0 && <>
              <h3 className="fin-subhead">Income sources</h3>
              <Rows items={details.annual.incomeBreakdown} />
            </>}
            {details.annual.expenseBreakdown.length > 0 && <>
              <h3 className="fin-subhead">Scheduled expenses</h3>
              <Rows items={details.annual.expenseBreakdown} />
            </>}
          </div>
        </details>}
      </PageGroup>

      {details.obligations.length > 0 && <PageGroup title="Unpaid Obligations">
        <ul className="fin-list">
          {details.obligations.map((item) => (
            <li className="fin-row" key={item.label}>
              <span className="fin-row-copy"><span className="fin-row-primary">{item.label}</span></span>
              <span className="fin-row-value fin-val--neg">{item.value}</span>
            </li>
          ))}
        </ul>
      </PageGroup>}

      {details.breakdown.length > 0 && <PageGroup title="Financial Breakdown">
        <ul className="fin-list">
          {details.breakdown.map((item) => (
            <li key={item.key} className="fin-breakdown-item">
              {item.action === 'loans' ? (
                <button type="button" className="fin-row fin-row--action" onClick={() => go('loans', 'finances')}>
                  <span className="fin-row-icon" aria-hidden="true"><Icon name={item.icon} /></span>
                  <span className="fin-row-copy">
                    <span className="fin-row-primary">{item.label}</span>
                    {item.detail && <span className="fin-row-secondary">{item.detail}</span>}
                  </span>
                  <span className={`fin-row-value${item.tone === 'negative' ? ' fin-val--neg' : ''}`}>{item.value}</span>
                  <span className="fin-row-chevron" aria-hidden="true">›</span>
                </button>
              ) : (
                <div className="fin-row">
                  <span className="fin-row-icon" aria-hidden="true"><Icon name={item.icon} /></span>
                  <span className="fin-row-copy">
                    <span className="fin-row-primary">{item.label}</span>
                    {item.detail && <span className="fin-row-secondary">{item.detail}</span>}
                  </span>
                  <span className={`fin-row-value${item.tone === 'negative' ? ' fin-val--neg' : ''}`}>{item.value}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </PageGroup>}

      {details.holdings.length > 0 && <PageGroup title="Investment Portfolio">
        <ul className="fin-list">
          {details.holdings.map((holding) => (
            <li className="fin-row" key={holding.key}>
              <span className="fin-row-copy">
                <span className="fin-row-primary">{holding.name}</span>
                <span className="fin-row-secondary">{holding.units} {holding.units === 1 ? 'unit' : 'units'}</span>
              </span>
              <span className="fin-row-aside">
                <span className="fin-row-value">{holding.value}</span>
                <span className={`fin-row-sub fin-delta--${holding.tone}`}>{holding.gain}</span>
              </span>
            </li>
          ))}
        </ul>
      </PageGroup>}

      {details.valuations.length > 0 && <PageGroup title="Annual Valuations">
        <ul className="fin-list">
          {details.valuations.map((snap) => (
            <li className="fin-row fin-row--compact" key={snap.year}>
              <span className="fin-row-primary fin-num">{snap.year}</span>
              <span className="fin-row-aside fin-row-aside--inline">
                {snap.delta && <span className={`fin-row-sub fin-delta--${snap.tone}`}>{snap.delta}</span>}
                <span className="fin-row-value">{snap.value}</span>
              </span>
            </li>
          ))}
        </ul>
      </PageGroup>}
    </>}

    <PageGroup title={historyOnly ? 'Transactions' : 'Transaction History'}>
      <div className="fin-filter-bar">
        <label className="fin-filter-label" htmlFor={yearFieldId}>Year</label>
        <select id={yearFieldId} className="fin-filter-select" value={year ?? ''} onChange={(event) => setYear(event.target.value ? Number(event.target.value) : null)}>
          <option value="">All years</option>
          {financeYears(life).map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </div>
      {!historyOnly && <details className="fin-disclosure">
        <summary>Actual yearly summary · {selectedYear}</summary>
        <div className="fin-disclosure-body"><Rows items={financeOverview(life, selectedYear)} /></div>
      </details>}
      {entries.length ? <ul className="fin-list">
        {entries.map((item, index) => {
          const sources = item.incomeSources?.map(({ country, amount }, _, list) =>
            `${countries[country].name}${list.length > 1 ? ` ${money(amount)}` : ''}`).join(' · ');
          const whole = Math.round(item.displayAmount / 100);
          const tone = whole > 0 ? ' fin-val--pos' : whole < 0 ? ' fin-val--neg' : '';
          return <li className="fin-row" key={index}>
            <span className="fin-row-copy">
              <span className="fin-row-primary">{item.label}</span>
              <span className="fin-row-secondary">{[`${item.year} · ${item.group}`, sources].filter(Boolean).join(' · ')}</span>
            </span>
            <span className={`fin-row-value${tone}`}>{whole > 0 ? `+${money(item.displayAmount)}` : money(item.displayAmount)}</span>
          </li>;
        })}
      </ul> : <p className="play-empty">No transactions yet.</p>}
    </PageGroup>

    {historyOnly && <PageGroup title="Financial Records">
      <MenuRow icon="bank" title="Financial Details" detail="Net worth, annual finances, investments, and yearly actuals." chevron onClick={() => go('finances', 'transactions')} />
    </PageGroup>}
  </div>;
}

function AssetsPage({ life, go }: { life: Life; go: Navigate }) {
  const [finances, setFinances] = useState(false);
  const { appearance, age, gender } = life.character;
  const custody = !!activePrison(life);
  const wealth = estate(life);
  const obligations = unpaidObligations(life);
  const owned = ownedListings(life);
  const ownedHouses = owned.filter(({ listing }) => listing?.kind === 'houses');
  const ownedVehicles = owned.filter(({ listing }) => listing?.kind === 'cars' || listing?.kind === 'motorcycles');
  const houseValue = ownedHouses.reduce((sum, item) => sum + currentAssetValue(life, item), 0);
  const vehicleValue = ownedVehicles.reduce((sum, item) => sum + currentAssetValue(life, item), 0);
  return <>
    <PageGroup title="Finances">
      <MenuRow icon="bank" title="Finances" detail="Annual summary and net worth." opensDialog onClick={() => setFinances(true)} />
      <MenuRow icon="savings" title="Savings Account" value={money(life.wealth.savings)} chevron onClick={() => go('banking')} />
      <MenuRow icon="work" title="Loans & Debts" detail={wealth.loans > 0 ? 'Manage active loans and repayments.' : 'Apply for or review loans.'}
        value={wealth.loans > 0 ? money(wealth.loans) : undefined} chevron onClick={() => go('loans')} />
      <MenuRow icon="history" title="Transaction History" detail="Review recorded income and expenses." chevron onClick={() => go('transactions')} />
    </PageGroup>
    <PageGroup title="Asset Properties">
      <MenuRow
        icon="home"
        title="Houses"
        detail={ownedHouses.length ? `${ownedHouses.length} owned · ${residenceLabel(life)}` : residenceLabel(life)}
        value={houseValue > 0 ? money(houseValue) : undefined}
        chevron
        onClick={() => go('housing')}
      />
      <MenuRow
        icon="car"
        title="Vehicles"
        detail={ownedVehicles.length ? `${ownedVehicles.length} owned · Cars & motorcycles` : 'No vehicles owned'}
        value={vehicleValue > 0 ? money(vehicleValue) : undefined}
        chevron
        onClick={() => go('vehicles')}
      />
      <MenuRow
        icon="yacht"
        title="Luxury Fleet"
        detail={activeLuxuryAssets(life).length ? `${activeLuxuryAssets(life).length} owned · Yachts & Private Jets` : 'Yachts, Private Jets & VIP Parties'}
        value={luxuryFleetValue(life) > 0 ? money(luxuryFleetValue(life)) : undefined}
        chevron
        onClick={() => go('luxury')}
      />
    </PageGroup>
    <PageGroup title="Long-Term Wealth">
      <MenuRow icon="harder" title="Investments" detail="Buy and sell funds." value={wealth.portfolio > 0 ? money(wealth.portfolio) : undefined} chevron onClick={() => go('investments')} />
      {activeCompany(life) && <MenuRow icon="leadership" title={activeCompany(life)!.name}
        detail={`Business equity (${activeCompany(life)!.ownershipPercent}% stake)`}
        value={money(playerBusinessEquity(life))} chevron onClick={() => go('business')} />}
      <MenuRow icon="retire" title="Retirement" detail="Pension credits and retirement benefits." chevron onClick={() => go('retirement')} />
    </PageGroup>
    {!custody && <div className="assets-shopping">
      <Button icon="cart" kind="primary" onClick={() => go('shopping')}>Go Shopping...</Button>
    </div>}
    {finances && <DetailDialog title="Finances"
      description="Review this year’s income and spending, along with any payments you still owe." mode="details" eventCategory="Finances" variant="finances" titleIcon={<Icon name="bank" />} onDismiss={() => setFinances(false)}
      identity={<div className="finance-identity">
        <Portrait appearance={appearance} age={age} gender={gender} context={custody ? 'incarcerated' : undefined} />
        <div><strong>{characterName(life.character)}</strong><span>Annual Financial Summary</span></div>
      </div>}
      footer={<footer className="finance-popup-footer">
        <Button icon="files" kind="plain" onClick={() => { setFinances(false); go('finances'); }}>Financial Details</Button>
      </footer>}>
      <Rows items={financeSummaryRows(life)} />
      {obligations.rows.length > 0 && <section className="finance-popup-obligations" aria-label="Unpaid obligations">
        <h3>Unpaid obligations</h3>
        <Rows items={obligations.rows} />
      </section>}
    </DetailDialog>}
  </>;
}

function CurrentResidenceGroup({ life }: { life: Life }) {
  const [open, setOpen] = useState(false);
  const household = householdRows(life);
  const available = canOpenCatalogDetails(life);
  return <>
    <PageGroup title="Current Residence">
      <MenuRow
        icon="home"
        title={residenceLabel(life)}
        detail={life.character.city}
        opensDialog={household.length > 0}
        disabled={household.length > 0 && !available}
        onClick={household.length > 0 ? () => setOpen(true) : undefined}
      />
    </PageGroup>
    {open && available && household.length > 0 && (
      <DetailDialog
        mode="details"
        showCategory={false}
        title={residenceLabel(life)}
        description="Review your current residence and household members."
        eventCategory="Properties"
        titleIcon={<Icon name="home" />}
        onDismiss={() => setOpen(false)}
      >
        <Rows items={household} />
      </DetailDialog>
    )}
  </>;
}

function OwnedInventory({ life, page, origin, hideRecords, go }: {
  life: Life; page: 'housing' | 'owned-assets' | 'vehicles' | 'asset-records'; origin?: string; hideRecords?: boolean; go: Navigate;
}) {
  const history = page === 'asset-records';
  const context = history ? origin : page;
  const owned = ownedListings(life, history).filter(({ listing }) =>
    context === 'housing' ? listing.kind === 'houses' : context === 'vehicles' ? listing.kind !== 'houses' : true);
  const destination = history && origin ? `asset-records~${origin}` : page;
  return <>
    {owned.length ? assetKinds.map((kind) => {
      const entries = owned.filter(({ listing }) => listing.kind === kind);
      if (!entries.length) return null;
      return <PageGroup key={kind} title={page === 'housing' ? 'Owned Houses' : propertyCategories[kind].label}>
        {entries.map((item) => {
          const vehicle = item.listing.kind !== 'houses';
          return <MenuRow key={item.ownershipId} avatar={<AssetImage listing={item.listing} />} title={item.listing.name}
            detail={vehicle ? (item.sale ? vehicleRowSummary(life, item) : item.needsRepair ? 'Needs repair' : undefined) : houseRowSummary(life, item)}
            value={!item.sale ? money(currentAssetValue(life, item)) : undefined}
            chevron onClick={() => go('owned-detail', `${item.ownershipId}~${destination}`)}>
            {vehicle && !item.sale && <VehicleConditionBar value={item.condition} compact />}
          </MenuRow>;
        })}
      </PageGroup>;
    }) : <p className="play-empty">{page === 'housing' ? 'No owned houses.' : page === 'vehicles' ? 'You do not own any vehicles yet.' : 'No assets to show.'}</p>}
    {!history && !hideRecords && <PageGroup title="Records">
      <MenuRow icon="history" title="View Ownership History" chevron onClick={() => go('asset-records', page === 'owned-assets' ? undefined : page)} />
    </PageGroup>}
  </>;
}

type FinanceSelection = Pick<FinanceControl, 'label' | 'detail'> & { action: FinanceControl['action'] | { type: 'retire' } };

function financeConfirmationDescription(life: Life, action: FinanceSelection['action']) {
  switch (action.type) {
    case 'savings-transfer':
      return action.direction === 'deposit' ? 'Move money from your available balance into savings.' : 'Move money out of savings into your available balance.';
    case 'request-loan':
      return 'Send the lender an application under the terms shown below.';
    case 'respond-loan':
      return action.accept ? 'Accept the principal now and take on annual repayments.' : 'Decline the offer and let it close without taking on debt.';
    case 'repay-loan':
      return 'Use your available balance to pay down this loan early.';
    case 'trade-fund':
      return action.side === 'buy' ? `Add units of ${investmentName(life, action.instrument)} to your holdings.`
        : `Sell units of ${investmentName(life, action.instrument)} from your holdings.`;
    case 'retire':
      return 'Retirement opens pension payments once you qualify.';
  }
}

function assetConfirmationDescription(life: Life, name: string, action: Action) {
  if (action.type === 'move-into-home') return `Make ${name} your primary residence.`;
  if (action.type === 'family-driving') {
    const person = findContact(life, action.person);
    return `Let ${person?.name ?? 'your child'} take your ${name} out for a short trip.`;
  }
  if (action.type === 'manage-asset') {
    switch (action.operation) {
      case 'maintain': return `Pay for routine upkeep on ${name}.`;
      case 'renovate': return `Pay for renovations to improve the condition of ${name}.`;
      case 'offer-rental': return `Put ${name} on the rental market. It earns rent in years with a tenant.`;
      case 'end-rental': return `Take ${name} off the rental market and stop receiving rent from it.`;
      case 'sell': return `Transfer ownership of ${name} for the proceeds shown below.`;
    }
  }
}

function TransactionConfirm({ selection, description, asset, close }: {
  selection: { label: string; detail?: string; action: Action };
  description: string;
  asset?: { category: 'Properties' | 'Vehicles'; icon: Emoji };
  close: () => void;
}) {
  const { busy, dispatch } = useGame();
  return <DetailDialog title={selection.label}
    description={description} mode="confirmation" eventCategory={asset?.category ?? 'Finances'} titleIcon={<Icon name={asset?.icon ?? 'bank'} />}
    dismissDisabled={busy} onDismiss={close}>
    {selection.detail && <p>{selection.detail}</p>}
    <div className="vehicle-confirm-actions">
      <Button icon="accept" kind="primary" disabled={busy} onClick={() => {
        close();
        void dispatch(selection.action);
      }}>Confirm</Button>
    </div>
  </DetailDialog>;
}

function VehicleConfirmDialog({ vehicleName, icon, control, close }: {
  vehicleName: string; icon: 'car' | 'motorcycle'; control: AssetControl; close: () => void;
}) {
  const { busy, dispatch } = useGame();
  const info = control.confirm!;
  return <DetailDialog title={info.title}
    description={info.summary} mode="confirmation" eventCategory="Vehicles" titleIcon={<Icon name={icon} />} onDismiss={close}>
    <Rows items={[
      { label: 'Vehicle', value: vehicleName },
      ...(info.conditionText ? [{ label: 'Current condition', value: info.conditionText }] : []),
      ...(info.costLabel && info.costValue ? [{ label: info.costLabel, value: info.costValue }] : []),
    ]} />
    <div className="vehicle-confirm-actions">
      <Button icon="accept" kind="primary" disabled={busy} onClick={() => {
        close();
        void dispatch(control.action);
      }}>Confirm</Button>
    </div>
  </DetailDialog>;
}

function WealthPage({ life, page, detail, go }: { life: Life; page: 'banking' | 'loans' | 'retirement' | 'investments' | 'fund'; detail?: string; go: Navigate }) {
  const [amount, setAmount] = useState('');
  const [selected, select] = useState<FinanceSelection | null>(null);
  const busy = useGame((state) => state.busy);
  const rows = (controls: FinanceControl[]) => controls.map((item) => {
    const issue = item.issue ?? incarcerationIssue(life, item.action);
    return <MenuRow key={item.label} title={item.label} icon={item.icon}
      detail={issue ?? item.detail} disabled={busy || !!issue} opensDialog onClick={() => select(item)} />;
  });
  const modal = selected && canOpenCatalogDetails(life) && <TransactionConfirm selection={selected}
    description={financeConfirmationDescription(life, selected.action)}
    close={() => select(null)} />;
  if (page === 'banking') {
    const history = savingsHistory(life);
    return <>
      <CatalogProfile key={page} life={life} label="Savings account" title="Savings Account" icon="bank"
        detail={`${money(life.character.bank)} available to transfer`} value={money(life.wealth.savings)} category="Banking"
        description="Review your savings balance, interest rate, and lifetime interest." details={<Rows items={savingsRows(life)} />} />
      <PageGroup title="Transfer">
        <div className="play-group-inset field-grid"><label>Amount in dollars<input type="text" inputMode="numeric" maxLength={11} placeholder="0"
          value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} /></label></div>
        {rows(savingsControls(life, parseCashAmount(amount)))}
      </PageGroup>
      {history.length > 0 && <details className="catalog-history"><summary>Savings History</summary><Rows items={history} /></details>}
      {modal}
    </>;
  }
  if (page === 'loans') {
    const model = loanView(life);
    return <>
      <CatalogProfile key={page} life={life} label="Credit profile" title="Credit Profile" icon="bank"
        value={model.credit[0]?.value} category="Finances" description="Review your credit score and unpaid obligations."
        details={<Rows items={model.credit} />} />
      {model.offer ? <>
        <CatalogProfile life={life} label="Current loan offer" title="Fixed-Rate Loan Offer" icon="work" category="Finances"
          description="Review the current rate, term, and repayment schedule." details={<Rows items={model.offer.rows} />} />
        <FlatDirectory label="Loan offer actions">{rows(model.offer.controls)}</FlatDirectory>
      </> :
        <PageGroup title="Apply for a Personal Loan">{rows(model.applications)}</PageGroup>}
      {model.loans.map((item) => <section key={item.id} aria-label={item.title}>
        <CatalogProfile life={life} label="Loan details" title={item.title} icon="receipt" detail={item.status} value={money(item.balance)}
          category="Finances" description="Review this loan’s balance, terms, and upcoming obligations." details={<Rows items={item.rows} />} />
        {!!item.controls.length && <FlatDirectory label="Loan payments">{rows(item.controls)}</FlatDirectory>}
        {!!item.history.length && <details className="catalog-history"><summary>Payment History</summary><Rows items={item.history} /></details>}
      </section>)}
      {modal}
    </>;
  }
  if (page === 'retirement') {
    const model = retirementView(life);
    const action = { type: 'retire' } as const;
    const control = careerControl(life, action, 'Retire', 'retire');
    return <>
      <CatalogProfile key={page} life={life} label="Pension profile" title={`${life.world.country} Pension`} icon="retire"
        detail={model.status} category="Finances" description="Review your contributions, estimated pension, and payments."
        details={<Rows items={model.rows} />} />
      {life.career.retiredYear === null && !activePrison(life) && <FlatDirectory label="Retirement actions">
        <MenuRow title="Retire" icon="retire" detail={control.issue ?? 'Ends employment and opens eligible pension payments.'}
          disabled={busy || !!control.issue} opensDialog onClick={() => select({ label: 'Retire', detail: 'This ends employment permanently.', action })} />
      </FlatDirectory>}
      {model.history.length > 0 && <details className="catalog-history"><summary>Contribution History</summary><Rows items={model.history} /></details>}
      {modal}
    </>;
  }
  if (page === 'fund') {
    const instrument = findFund(detail);
    if (!instrument) return <p className="play-empty">This fund is unavailable.</p>;
    const model = fundView(life, instrument);
    return <>
      <CatalogProfile key={instrument} life={life} label="Investment holding" title={investmentName(life, instrument)}
        icon={instrument === 'government-bonds' ? 'bonds' : 'harder'} detail={`${model.units} held · ${money(model.price)}/unit`}
        value={money(model.value)} category="Finances" description="Review your position, purchase costs, and gains or losses."
        details={<Rows items={model.rows} />} />
      <PageGroup title="Buy Units">{rows(model.buy)}</PageGroup>
      {!!model.sell.length && <PageGroup title="Sell Units">{rows(model.sell)}</PageGroup>}{modal}</>;
  }
  return <PageGroup title={`${life.world.country} Funds`}>{funds(life).map((item) => <MenuRow key={item.id} title={item.name} icon={item.icon}
    detail={item.detail} onClick={() => go('fund', item.id)} />)}</PageGroup>;
}

function AssetGiftDialog({ life, item, isHouseAsset, isMotorcycle, close }: {
  life: Life;
  item: ReturnType<typeof ownedListings>[number];
  isHouseAsset: boolean;
  isMotorcycle: boolean;
  close: () => void;
}) {
  const { busy, dispatch } = useGame();
  const recipients = giftAssetRecipients(life, item.ownershipId);
  const [recipientId, setRecipientId] = useState<string>(() => recipients[0]?.id ?? '');
  const chosen = recipients.find(({ id }) => id === recipientId) ?? recipients[0];
  const assetNoun = isHouseAsset ? 'property' : isMotorcycle ? 'motorcycle' : 'car';
  return <DetailDialog
    title={`Gift ${item.listing.name}`}
    description={`Choose who should receive your ${assetNoun}. Ownership will transfer immediately.`}
    mode="selection"
    eventCategory={isHouseAsset ? 'Properties' : 'Vehicles'}
    titleIcon={<Icon name="gift" />}
    variant="activity"
    dismissDisabled={busy}
    onDismiss={() => { if (!busy) close(); }}
    actions={chosen ? <Button kind="primary" disabled={busy} onClick={() => {
      close();
      void dispatch({ type: 'gift-asset', id: item.ownershipId, person: chosen.id });
    }}>Gift to {chosen.name}</Button> : undefined}>
    <Rows items={[
      { label: isHouseAsset ? 'Property' : isMotorcycle ? 'Motorcycle' : 'Vehicle', value: item.listing.name },
      { label: 'Current value', value: money(currentAssetValue(life, item)) },
      { label: 'Condition', value: `${item.condition}%` },
    ]} />
    {recipients.length ? <div className="asset-gift-recipients" role="radiogroup" aria-label="Choose a recipient">
      {recipients.map((person) => <MenuRow
        key={person.id}
        avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace label={`Portrait of ${person.name}`} />}
        title={person.name}
        detail={`${contactRole(person, life)} · Age ${person.age}`}
        pressed={chosen?.id === person.id}
        disabled={busy}
        onClick={() => setRecipientId(person.id)}>
        <PageMeter label="Relationship" value={relationshipSatisfaction(life, person)} />
      </MenuRow>)}
    </div> : <p className="healthcare-hint">No eligible family, partner, or friends are available right now.</p>}
  </DetailDialog>;
}

function OwnedDetail({ life, id }: { life: Life; id?: string }) {
  const [selected, select] = useState<AssetControl | { label: string; detail?: string; action: Action } | null>(null);
  const [showVehicleInfo, setShowVehicleInfo] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [amenityOpen, setAmenityOpen] = useState(false);
  const [selectedAmenity, setSelectedAmenity] = useState<HouseAmenityId>('pool');
  const [rideOpen, setRideOpen] = useState(false);
  const [selectedRidePerson, setSelectedRidePerson] = useState('');
  const { busy, dispatch } = useGame();
  const item = ownedListings(life, true).find(({ ownershipId }) => ownershipId === id);
  if (!item) return <p className="play-empty">This ownership record is unavailable.</p>;
  const details = assetDetails(life, item);
  const isMotorcycle = item.listing.kind === 'motorcycles';
  const yearsOwned = Math.max(0, (item.sale?.year ?? life.year) - item.year);
  const yearsLabel = `${yearsOwned} ${yearsOwned === 1 ? 'year' : 'years'}`;
  const disposedText = disposalLabel(life, item);
  const vehicleSummary = [
    disposedText ?? money(currentAssetValue(life, item)),
    item.needsRepair ? 'Needs repair' : details.conditionInfo.label,
    yearsLabel,
  ].filter(Boolean).join(' · ');
  const sellIndex = details.controls.findIndex(({ action }) => action.type === 'manage-asset' && action.operation === 'sell');
  const controlsBeforeSell = sellIndex >= 0 ? details.controls.slice(0, sellIndex) : details.controls;
  const controlsFromSell = sellIndex >= 0 ? details.controls.slice(sellIndex) : [];

  const installedAmenities = details.house ? (item.amenities ?? []) : [];
  const availableAmenities = details.house ? houseAmenityIds.filter((amenity) => !installedAmenities.includes(amenity)) : [];
  const activeAmenity: HouseAmenityId = availableAmenities.includes(selectedAmenity) ? selectedAmenity : (availableAmenities[0] ?? 'pool');
  const activeAmenitySpec = houseAmenitySpecs[activeAmenity];
  const activeAmenityCost = details.house && !item.sale ? houseAmenityQuote(life, item, activeAmenity) : 0;
  const activeAmenityIssue = details.house && !item.sale ? houseAddAmenityIssue(life, item.ownershipId, activeAmenity) : null;

  const canJoyride = !details.house && !item.sale && !item.listing.trackOnly;
  const rideCompanions = canJoyride ? vehicleRideCompanions(life) : [];
  const activeRidePerson = rideCompanions.some(({ person }) => person.id === selectedRidePerson)
    ? selectedRidePerson
    : (rideCompanions[0]?.person.id ?? '');
  const baseDriveIssue = canJoyride ? driveVehicleIssue(life, item.ownershipId) : null;
  const activeRideIssue = canJoyride && activeRidePerson ? vehicleRideTogetherIssue(life, item.ownershipId, activeRidePerson) : null;
  const prestigeTier = !details.house ? vehiclePrestigeTier(item) : 'standard';

  const renderControlRow = (control: AssetControl) => {
    const immediate = control.action.type === 'drive-vehicle';
    return <MenuRow key={control.label} title={control.label} icon={control.icon}
      detail={control.issue ?? control.detail} disabled={busy || !!control.issue} opensDialog={!immediate}
      onClick={() => immediate ? void dispatch(control.action) : select(control)} />;
  };
  return <>
    {details.house ? (
      <CatalogProfile key={item.ownershipId} life={life} label="Property profile" title={item.listing.name}
        detail={disposedText ?? item.city} icon="home"
        avatar={<AssetImage listing={item.listing} />} category="Properties"
        description={item.listing.description ?? `Review the condition, ownership, and household details for ${item.listing.name}.`}
        details={<>
          <ProductPreviewStage listing={item.listing} />
          <Rows items={details.displayRows} />
          {!!installedAmenities.length && <section className="detail-bond"><h3>Installed Features</h3><Rows items={installedAmenities.map((amenity) => ({
            label: houseAmenitySpecs[amenity].name,
            value: `+${Math.round(houseAmenitySpecs[amenity].valueBoostBps / 100)}% value`,
          }))} /></section>}
          {!!details.household.length && <section className="detail-bond"><h3>Household</h3><Rows items={details.household} /></section>}
          {!!details.rentalRows.length && <section className="detail-bond"><h3>Rental</h3><Rows items={details.rentalRows} /></section>}
        </>}>
        {!item.sale && <PageMeter label="Condition" value={details.conditionInfo.value} />}
      </CatalogProfile>
    ) : (
      <PageGroup title={isMotorcycle ? 'Motorcycle' : 'Vehicle'}>
        <MenuRow
          avatar={<AssetImage listing={item.listing} />}
          title={item.listing.name}
          detail={vehicleSummary}
          opensDialog
          onClick={() => setShowVehicleInfo(true)}
        >
          {!item.sale && <PageMeter label="Condition" value={details.conditionInfo.value} />}
        </MenuRow>
      </PageGroup>
    )}
    {details.house && !item.sale && (
      <PageGroup title="Home Amenities">
        {installedAmenities.map((amenity) => {
          const spec = houseAmenitySpecs[amenity];
          const useIssue = houseUseAmenityIssue(life, item.ownershipId, amenity);
          return <MenuRow key={amenity} title={spec.activityLabel} icon={spec.icon}
            detail={useIssue ?? spec.tagline} disabled={busy || !!useIssue}
            onClick={() => void dispatch({ type: 'house-use-amenity', id: item.ownershipId, amenity })} />;
        })}
        {!!availableAmenities.length && (
          <MenuRow
            title="Add Room / Feature"
            icon="build"
            detail={installedAmenities.length ? `${availableAmenities.length} upgrades left · boosts home value` : 'Pool, gym, gaming room & more'}
            opensDialog
            disabled={busy}
            onClick={() => { setSelectedAmenity(availableAmenities[0]!); setAmenityOpen(true); }}
          />
        )}
      </PageGroup>
    )}
    {(!!details.controls.length || !!details.gift || canJoyride) && <PageGroup title={details.house ? 'Manage' : 'Actions'}>
      {controlsBeforeSell.map(renderControlRow)}
      {canJoyride && (
        <MenuRow
          title={isMotorcycle ? 'Take Someone for a Ride' : 'Take Someone for a Drive'}
          icon={isMotorcycle ? 'motorcycle' : 'car'}
          detail={baseDriveIssue ?? (rideCompanions.length
            ? `${rideCompanions.length} local contacts · Friends, Partner, FWB`
            : 'Meet local contacts first')}
          opensDialog
          disabled={busy || !!baseDriveIssue || !rideCompanions.length}
          onClick={() => { setSelectedRidePerson(rideCompanions[0]?.person.id ?? ''); setRideOpen(true); }}
        />
      )}
      {details.gift && <MenuRow
        title={details.gift.label}
        icon="gift"
        detail={details.gift.issue ?? details.gift.detail}
        disabled={busy || !!details.gift.issue}
        opensDialog
        onClick={() => setGiftOpen(true)}
      />}
      {controlsFromSell.map(renderControlRow)}
    </PageGroup>}
    {!!details.driving.length && <PageGroup title={isMotorcycle ? 'Family Riders' : 'Family Drivers'}>{details.driving.map((control) => <MenuRow key={control.action.person}
      title={control.label} icon={control.icon} detail={control.issue ?? control.detail} disabled={busy || !!control.issue}
      opensDialog onClick={() => control.action.mode === 'teach' ? void dispatch(control.action) : select(control)} />)}</PageGroup>}
    {!!details.history.length &&
      <details className="vehicle-history-disclosure">
        <summary>Ownership History ({details.history.length})</summary>
        <Rows items={details.history} />
      </details>}
    {details.house && amenityOpen && !item.sale && !!availableAmenities.length && canOpenCatalogDetails(life) && (
      <DetailDialog
        title="Add Room / Feature"
        description={`Upgrade ${item.listing.name} to raise its value and unlock new in-home activities.`}
        variant="activity"
        mode="selection"
        eventCategory="Renovation"
        titleIcon={<Icon name={activeAmenitySpec.icon} />}
        dismissDisabled={busy}
        onDismiss={() => setAmenityOpen(false)}
      >
        <label className="gift-picker">
          <span>Choose feature</span>
          <select value={activeAmenity} disabled={busy} onChange={(e) => setSelectedAmenity(e.target.value as HouseAmenityId)}>
            {availableAmenities.map((amenity) => {
              const spec = houseAmenitySpecs[amenity];
              const cost = houseAmenityQuote(life, item, amenity);
              return <option key={amenity} value={amenity}>
                {spec.name} ({money(cost)} · +{Math.round(spec.valueBoostBps / 100)}%)
              </option>;
            })}
          </select>
        </label>
        <Rows items={[
          { label: 'Renovation Cost', value: money(activeAmenityCost) },
          { label: 'Home Value Boost', value: `+${Math.round(activeAmenitySpec.valueBoostBps / 100)}%` },
          { label: 'Unlocks Activity', value: activeAmenitySpec.activityLabel },
        ]} />
        {activeAmenityIssue && <p className="healthcare-hint">{activeAmenityIssue}</p>}
        <Button
          kind="primary"
          disabled={busy || !!activeAmenityIssue}
          onClick={() => {
            setAmenityOpen(false);
            void dispatch({ type: 'house-add-amenity', id: item.ownershipId, amenity: activeAmenity });
          }}
        >
          Install {activeAmenitySpec.name}
        </Button>
      </DetailDialog>
    )}
    {canJoyride && rideOpen && !!rideCompanions.length && canOpenCatalogDetails(life) && (
      <DetailDialog
        title={isMotorcycle ? 'Take Someone for a Ride' : 'Take Someone for a Drive'}
        description={prestigeTier === 'luxury'
          ? `Cruise around ${life.character.city} in your luxury ${item.listing.name}.`
          : `Head out around ${life.character.city} in your ${item.listing.name}.`}
        variant="activity"
        mode="selection"
        eventCategory="Vehicles"
        titleIcon={<Icon name={isMotorcycle ? 'motorcycle' : 'car'} />}
        dismissDisabled={busy}
        onDismiss={() => setRideOpen(false)}
      >
        <label className="gift-picker">
          <span>Choose companion</span>
          <select value={activeRidePerson} disabled={busy} onChange={(e) => setSelectedRidePerson(e.target.value)}>
            {rideCompanions.map(({ person, relationTag }) => (
              <option key={person.id} value={person.id}>
                {person.name} ({relationTag})
              </option>
            ))}
          </select>
        </label>
        <Rows items={[
          { label: 'Vehicle', value: item.listing.name },
          { label: 'Impression', value: prestigeTier === 'luxury' ? 'High (Luxury)' : prestigeTier === 'upscale' ? 'Upscale' : 'Casual' },
        ]} />
        {activeRideIssue && <p className="healthcare-hint">{activeRideIssue}</p>}
        <Button
          kind="primary"
          disabled={busy || !!activeRideIssue || !activeRidePerson}
          onClick={() => {
            setRideOpen(false);
            void dispatch({ type: 'vehicle-ride-together', id: item.ownershipId, person: activeRidePerson });
          }}
        >
          {isMotorcycle ? 'Go for a Ride' : 'Go for a Drive'}
        </Button>
      </DetailDialog>
    )}
    {!details.house && showVehicleInfo && canOpenCatalogDetails(life) && (
      <DetailDialog
        title={item.listing.name}
        description={disposedText ? `See the ownership record for ${item.listing.name} (${disposedText.toLowerCase()}).` : `Review the condition and ownership record of your ${item.listing.name}.`} mode="details"
        eventCategory="Vehicles"
        titleIcon={<Icon name={isMotorcycle ? 'motorcycle' : 'car'} />}
        onDismiss={() => setShowVehicleInfo(false)}
      >
        <ProductPreviewStage listing={item.listing} />
        <Rows items={details.displayRows} />
        <div className="vehicle-dialog-condition">
          <VehicleConditionBar value={details.conditionInfo.value} />
        </div>
        {!!details.household.length && <Rows items={details.household} />}
      </DetailDialog>
    )}
    {giftOpen && !item.sale && canOpenCatalogDetails(life) && (
      <AssetGiftDialog
        life={life}
        item={item}
        isHouseAsset={details.house}
        isMotorcycle={isMotorcycle}
        close={() => setGiftOpen(false)}
      />
    )}
    {selected && canOpenCatalogDetails(life) && ('confirm' in selected && selected.confirm ?
      <VehicleConfirmDialog vehicleName={item.listing.name} icon={isMotorcycle ? 'motorcycle' : 'car'}
        control={selected} close={() => select(null)} /> :
      <TransactionConfirm selection={selected}
        description={assetConfirmationDescription(life, item.listing.name, selected.action) ?? selected.detail ?? `Review the terms before making changes to ${item.listing.name}.`}
        asset={{ category: details.house ? 'Properties' : 'Vehicles', icon: details.house ? 'home' : isMotorcycle ? 'motorcycle' : 'car' }}
        close={() => select(null)} />)}
  </>;
}

function WorldCity({ life, city }: { life: Life; city: City }) {
  const [confirm, setConfirm] = useState(false);
  const { busy, dispatch } = useGame();
  const report = cityReport(life, city);
  return <>
    <CatalogProfile key={city} life={life} label="City profile" title={city} icon="world"
      detail={report.current ? 'Current city' : countries[countryOf(city)].name} category="World"
      description={report.description} details={<>
        <Rows items={report.rows} />
        <section className="detail-bond"><h3>Local Industry Demand</h3><Rows items={report.industries} /></section>
      </>} />
    {!report.current && <PageGroup title="Relocation">
      <MenuRow title={`Move to ${city}`} icon="train" detail={report.issue ?? `Moving cost ${report.fee}`} opensDialog
        disabled={busy || !!report.issue} onClick={() => setConfirm(true)} />
    </PageGroup>}
    {report.places.filter(({ names }) => names.length).map(({ title, names }) => <PageGroup key={title} title={title}>
      {names.map((name) => <MenuRow key={name} title={name} />)}
    </PageGroup>)}
    {confirm && canOpenCatalogDetails(life) && <DetailDialog title="Confirm Relocation"
      description={relocationDescription} mode="confirmation" eventCategory="Properties" titleIcon={<Icon name="home" />} onDismiss={() => setConfirm(false)}>
      {petHousingWarning(life, 'rent', true) && <p role="status">{petHousingWarning(life, 'rent', true)}</p>}
      <Rows items={[{ label: 'Moving cost', value: report.fee }]} />
      <Button kind="primary" icon="accept" disabled={busy || !!report.issue} onClick={() => {
        setConfirm(false);
        void dispatch({ type: 'relocate', city });
      }}>Confirm Move</Button>
    </DetailDialog>}
  </>;
}


function stylePopupDescription(action: StyleAction, row: StyleRow) {
  switch (action.change) {
    case 'buy': return `Add ${styleItems[action.item].name} to your wardrobe. Preview the fit and review the price before buying.`;
    case 'wear': return action.item ? `Preview how ${styleItems[action.item].name} looks on your character.` : `See how your character looks without ${row.title} equipped.`;
    case 'outfit': return 'Preview the basic outfits that fit your current appearance.';
    case 'routine': return 'Choose a personal care habit. It continues until you change or end it.';
    case 'salon': return row.detail;
    case 'beard': return 'Preview how a different facial hair style would look on your character.';
    case 'tattoo': return action.design ? 'Preview this tattoo and review the cost of getting it.' : 'Preview how your character would look after removing the current tattoo.';
    case 'piercing': return action.design ? 'Preview this piercing and review the cost of getting it.' : 'Preview how your character would look after removing the current piercing.';
  }
}

function StyleCarePage({ life, screen, go }: { life: Life; screen: StyleScreen; go: Navigate }) {
  const { busy, dispatch } = useGame();
  const [selection, select] = useState<{ row: StyleRow; index: number }>();
  const choice = selection?.row.choices[selection.index];
  const quote = choice && styleQuote(life, choice.action);
  const clinical = careClinicalLink(screen);
  const { appearance } = life.character;
  const groups = styleGroups(life, screen, styleItems, webFittedOutfitLabels(life.character)).map((group) => ({
    ...group,
    rows: group.rows?.flatMap((row) => {
      const choices = row.choices.filter(({ action }) => {
        if (action.change === 'outfit' && !webAppearanceCatalog.canonicalChoice(life.character, appearance, 'outfit', String(action.index))) return false;
        return !webAppearanceCatalog.styleIssue(life, action);
      });
      if (choices.length) return [{ ...row, choices }];
      const legacy = row.choices.some(({ action }) => action.change === 'wear' && action.item);
      return legacy ? [{ ...row, choices, detail: `${row.detail} · No compatible fit for this appearance` }] : [];
    }),
  }));
  return <>
    {screen === 'my-appearance' && <div className="profile-art">
      <Portrait appearance={life.character.appearance} age={life.character.age} gender={life.character.gender} label="Current portrait" large />
    </div>}
    {groups.map(({ title, rows, values }) => <PageGroup key={title} title={title}>
      {values && <Rows items={values.map((row, index) => ({ ...row, key: `${index}-${row.label}` }))} />}
      {rows?.map((row) => <MenuRow key={row.title} title={row.title} detail={row.detail} icon={row.icon} opensDialog disabled={!row.choices.length}
        onClick={() => select({ row, index: defaultChoice(life, row) })} />)}
    </PageGroup>)}
    {clinical && <PageGroup title="Healthcare">
      <MenuRow title={screen === 'oral' ? 'Dental Care in Doctor' : 'Open Doctors'} icon="medical"
        onClick={() => go('doctor', `style-care~${screen}`)} />
    </PageGroup>}
    {selection && choice && quote && !life.notices.length && !life.pending &&
      <DetailDialog title={selection.row.title}
        description={stylePopupDescription(choice.action, selection.row)} mode={choice.action.change === 'buy' ? 'confirmation' : 'selection'}
        eventCategory={choice.action.change === 'buy' ? 'Shopping' : 'Wardrobe'}
        titleIcon={<Icon name={selection.row.icon} />} dismissDisabled={busy} onDismiss={() => { if (!busy) select(undefined); }}>
        {choice.action.change !== 'salon' && <p className="healthcare-hint">{selection.row.detail}</p>}
        {selection.row.visual && <div className="profile-art">
          <Portrait appearance={stylePreview(life, choice.action)} age={life.character.age} gender={life.character.gender} label="Style preview" large />
        </div>}
        {(selection.row.choices.length > 1 || choice.action.change === 'outfit') && <div className="field-grid style-selection">
          <label>Selection<select value={selection.index} onChange={(event) => select({ ...selection, index: Number(event.target.value) })}>
            {selection.row.choices.map((item, index) => <option key={item.label} value={index}>{item.label}</option>)}
          </select></label>
        </div>}
        {quote.fee > 0 && <Rows items={[{ label: 'Total', value: money(quote.fee) }]} />}
        {quote.issue && <p className="healthcare-hint">{quote.issue}</p>}
        <Button icon="accept" kind="primary" disabled={busy || !!quote.issue}
          onClick={() => void dispatch(choice.action).then((ok) => { if (ok) select(undefined); })}>
          {selection.row.choices.length > 1 ? 'Confirm' : choice.label}
        </Button>
      </DetailDialog>}
  </>;
}

function AccessoryEditor({ life, field, go, onSaved }: { life: Life; field: AccessoryField; go: Navigate; onSaved?: () => void }) {
  const { busy, dispatch, problem } = useGame();
  const [choices, setChoices] = useState<Accessories>(life.character.appearance.accessories ?? noAccessories);
  const { appearance, age } = life.character;
  const { key, label, remove } = field;
  const issue = accessoryIssue(life, choices) ?? webAppearanceCatalog.accessoryChangeIssue(life, choices);
  const eyewear = key === 'glasses';
  const worn = appearance.wear?.[key];
  const unequip = { type: 'personal-style', change: 'wear', slot: key } as const;
  const unequipIssue = worn && (styleQuote(life, unequip).issue ?? webAppearanceCatalog.styleIssue(life, unequip));
  function withChoice(value: Accessories[typeof key]) {
    return key === 'glasses' ? chooseGlasses(life, choices, value as Accessories['glasses']) : { ...choices, hat: value as Accessories['hat'] };
  }
  async function save(action: Action) {
    if (await dispatch(action)) onSaved?.();
  }
  return <div className="accessory-editor">
    <div className="profile-art"><Portrait appearance={applyAccessories(appearance, choices)} age={age} gender={life.character.gender} label="Accessory preview" large /></div>
    <div className="personal-care-form">
      <div className="field-grid">
        <label>{label}<select aria-label={label} value={choices[key]} onChange={(event) => {
          const value = accessoryOptions[key].find((item) => item === event.target.value);
          if (value) setChoices(withChoice(value));
        }}>
          {accessoryOptions[key].flatMap((item) => {
            const locked = item === 'Prescription Frames' && !hasVisionPrescription(life);
            const unavailable = !!webAppearanceCatalog.accessoryChangeIssue(life, withChoice(item));
            if (unavailable && item !== choices[key] && item !== 'Prescription Frames') return [];
            return [<option key={item} value={item} disabled={locked || unavailable}>
              {locked ? 'Prescription Frames (requires prescription)' : item === 'None' ? remove : unavailable ? `${item} (saved choice)` : item}
            </option>];
          })}
        </select></label>
      </div>
      {eyewear && hasVisionPrescription(life) && <>
        <p className="healthcare-hint">{prescriptionDetail(life, choices)}</p>
        {choices.glasses !== 'None' && choices.glasses !== 'Prescription Frames' && <Button icon="glasses" disabled={busy}
          onClick={() => setChoices(chooseLenses(life, choices))}>{choices.prescription ? 'Use Cosmetic Lenses' : 'Use Prescribed Lenses'}</Button>}
      </>}
      {worn && <>
        <p className="healthcare-hint">Equipped from your collection: {styleItems[worn].name}</p>
        <Button icon={field.icon} disabled={busy || !!unequipIssue} onClick={() => void save(unequip)}>Unequip {styleItems[worn].name}</Button>
      </>}
      {issue && issue !== 'These accessories are already equipped.' && <p className="healthcare-hint">{issue}</p>}
      {onSaved && <Feedback error={problem} />}
      <Button icon="cart" onClick={() => go('style-care', 'accessory-shop')}>Accessory Shop</Button>
      <Button kind="primary" icon="accept" disabled={busy || !!issue}
        onClick={() => void save({ type: 'change-accessories', choices })}>Save Accessories</Button>
    </div>
  </div>;
}

function AccessoriesDirectory({ life, go }: { life: Life; go: Navigate }) {
  const { busy, clearMessage } = useGame();
  const [field, select] = useState<AccessoryField>();
  return <>
    <FlatDirectory label="Accessories menu">
      {accessoryFields.map((item) => <MenuRow key={item.key} title={item.title} icon={item.icon} detail={item.detail} opensDialog
        disabled={busy || !!life.character.causeOfDeath} onClick={() => { clearMessage(); select(item); }} />)}
      <MenuRow title="Outfit" detail="Change your outfit" icon="shirt" chevron onClick={() => go('accessories', 'outfit')} />
    </FlatDirectory>
    {field && !life.pending && !life.notices.length &&
      <DetailDialog title={field.title}
        description={field.key === 'glasses' ? 'Preview the available frames and choose which glasses to wear.' : 'Preview the available hats and choose which one to wear.'} mode="selection" eventCategory="Wardrobe" titleIcon={<Icon name={field.icon} />} variant="accessories"
        dismissDisabled={busy} onDismiss={() => { if (!busy) { clearMessage(); select(undefined); } }}>
        <AccessoryEditor key={field.key} life={life} field={field} go={go} onSaved={() => select(undefined)} />
      </DetailDialog>}
  </>;
}

const defaultWalk: WalkPlan = { pace: 'Easy', minutes: 15 };

function lifestylePopupDescription(life: Life, { action, detail, label }: ActivityControl) {
  if (action.type === 'lifestyle-routine') return action.choice
    ? 'Follow this diet until you change it. Any price difference applies to your annual food expenses.'
    : 'Stop following your current diet and return to your usual food expenses.';
  if (action.type === 'gym') {
    switch (action.change) {
      case 'join': return `Review what this plan includes at ${venueFor(life.character.city, 'gym').name} before paying.`;
      case 'renew': return 'Pay to restore access to your current gym membership.';
      case 'cancel': return 'End your current gym membership and stop future automatic payments.';
      case 'toggle': return life.lifestyle?.gym?.auto
        ? 'Keep this membership for the paid period and handle future renewals yourself.'
        : 'Allow the membership to renew automatically at the price shown below.';
    }
  }
  if (action.type === 'train-skill') return 'Work with a fitness coach for one session.';
  if (action.type === 'fitness-session') {
    switch (action.session) {
      case 'home': return 'Exercise at home to build strength without using a gym.';
      case 'cardio': return 'Set aside time for a workout focused on endurance.';
      case 'strength': return 'Work on building strength with a focused exercise session.';
      case 'swimming': return 'Use a pool session to work on your endurance.';
      case 'yoga': return 'Take time to stretch and work on your mobility.';
    }
  }
  return detail ?? label;
}

function LifestyleRows({ items, life, confirm = false }: { items: ActivityControl[]; life: Life; confirm?: boolean }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selection, select] = useState<string>();
  const selected = items.find((item) => item.label === selection);
  return <>
    {items.map(({ action, label, icon, detail, issue }) => <MenuRow key={label} title={label} icon={icon} opensDialog={confirm}
      detail={[detail, issue].filter(Boolean).join(' · ')} disabled={busy || !!issue} onClick={() => {
        if (confirm) { clearMessage(); select(label); }
        else void dispatch(action);
      }} />)}
    {selected && !life.pending && !life.notices.length && <DetailDialog title={selected.label}
      description={lifestylePopupDescription(life, selected)} mode="confirmation" eventCategory="Mind & Body"
      titleIcon={<Icon name={selected.icon} />} variant="activity" dismissDisabled={busy} onDismiss={() => { if (!busy) select(undefined); }}>
      <div className="activity-form">
        {selected.detail && <p>{selected.detail}</p>}
        {selected.issue && <p className="healthcare-hint" role="status">{selected.issue}</p>}
        <Feedback error={problem} />
        <Button kind="primary" disabled={busy || !!selected.issue}
          onClick={() => void dispatch(selected.action).then((ok) => { if (ok) select(undefined); })}>Confirm</Button>
      </div>
    </DetailDialog>}
  </>;
}

function GymPage({ life }: { life: Life }) {
  const { workouts, plans, management, membership } = gymControls(life);
  return <>
    {membership && <CatalogProfile life={life} label="Gym membership" title={membership.label} icon="fitness"
      detail="Current membership" category="Mind & Body"
      description="Review where your membership is valid and when you pay for it." details={<Rows items={[membership]} />} />}
    <PageGroup title="Workouts"><LifestyleRows items={workouts} life={life} confirm /></PageGroup>
    <PageGroup title={membership ? 'Manage Membership' : 'Join a Gym'}>
      <LifestyleRows items={[...management, ...plans]} life={life} confirm />
    </PageGroup>
  </>;
}

function MindAndBodyPage({ life, go, fromStatistics }: { life: Life; go: Navigate; fromStatistics: boolean }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [choosingWalk, chooseWalk] = useState(false);
  const [walk, setWalk] = useState(defaultWalk);
  const firstWalkIssue = walkIssue(life, defaultWalk);
  const meditationIssue = wellbeingIssue(life, 'meditate');
  const issue = choosingWalk ? walkIssue(life, walk) : null;
  const { rest, yoga } = mindAndBodyQuickActions(life);
  const origin = fromStatistics ? 'statistics' : undefined;
  const returnRoute = fromStatistics ? 'mind-body~statistics' : 'mind-body';
  return <>
    <FlatDirectory label="Mind & Body menu">
      <MenuRow title="Walk" detail={firstWalkIssue ?? 'Choose a pace and duration'} icon="walk" opensDialog
        disabled={busy || !!firstWalkIssue} onClick={() => { clearMessage(); setWalk(defaultWalk); chooseWalk(true); }} />
      <MenuRow title="Meditate" detail={meditationIssue ?? 'Take a quiet moment'} icon="meditation"
        disabled={busy || !!meditationIssue} onClick={() => { clearMessage(); void dispatch({ type: 'lifestyle', activity: 'meditate' }); }} />
      <MenuRow title="Library" detail="Visit the public library" icon="library" chevron onClick={() => go('local-library', returnRoute)} />
      <MenuRow title="Gym" detail="Work out or manage your membership" icon="fitness" chevron onClick={() => go('gym', origin)} />
      <MenuRow title="Diet" detail="Choose how you eat" icon="food" chevron onClick={() => go('diet', origin)} />
      <LifestyleRows items={[rest]} life={life} />
      <LifestyleRows items={[yoga]} life={life} confirm />
      <MenuRow title="Therapy" detail="View mental health appointments" icon="thoughts" chevron onClick={() => go('doctor', returnRoute)} />
    </FlatDirectory>
    {choosingWalk && !life.pending && !life.notices.length && <DetailDialog title="Walk"
      description={`Choose a pace and duration for a walk in ${life.character.city}.`} mode="selection"
      eventCategory="Mind & Body"
      titleIcon={<Icon name="walk" />} variant="activity" dismissDisabled={busy} onDismiss={() => chooseWalk(false)}>
      <form className="activity-form field-grid" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !issue) void dispatch({ type: 'walk-session', plan: walk }).then((ok) => { if (ok) chooseWalk(false); });
      }}>
        <label>Pace<select value={walk.pace} onChange={(event) => {
          const pace = walkPaces.find((option) => option === event.target.value);
          if (!pace) return;
          const minutes = !walkIssue(life, { ...walk, pace }) ? walk.minutes : walkMinutes.find((minutes) => !walkIssue(life, { pace, minutes }));
          if (minutes) setWalk({ pace, minutes });
        }}>
          {walkPaces.map((pace) => <option key={pace} disabled={!walkMinutes.some((minutes) => !walkIssue(life, { pace, minutes }))}>{pace}</option>)}
        </select></label>
        <label>Duration<select value={walk.minutes} onChange={(event) => {
          const minutes = walkMinutes.find((option) => option === Number(event.target.value));
          if (minutes) setWalk({ ...walk, minutes });
        }}>
          {walkMinutes.map((minutes) => <option key={minutes} value={minutes} disabled={!!walkIssue(life, { ...walk, minutes })}>{minutes} minutes</option>)}
        </select></label>
        {issue && <p className="healthcare-hint" role="status">{issue}</p>}
        <Feedback error={problem} />
        <Button type="submit" kind="primary" disabled={busy || !!issue}>Start Walk</Button>
      </form>
    </DetailDialog>}
  </>;
}

function NightlifePage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage, mature } = useGame();
  const [selection, select] = useState<NightlifeAction>();
  const option = selection && nightlife[selection.outing];
  const venue = selection && nightlifeVenue(life, selection.outing);
  const companions = selection ? nightlifeCompanions(life, selection.outing) : [];
  const issue = selection && nightlifeIssue(life, selection);
  const alcoholAge = policyForCity(life.character.city).legal.alcohol;
  const alcoholFree = !!option?.drinks && life.character.age < alcoholAge;
  const note = selection && {
    bar: alcoholFree ? 'Spend some time at the bar with an alcohol-free drink.' :
      'A drink can help you unwind. Having too much can leave you tired or make the evening take a bad turn.',
    club: 'You’re more likely to meet someone here, but a crowded night out can be tiring.',
    'house-party': 'Go with someone you know or see who’s there. The mix of guests can make the evening fun or tense.',
    hangout: 'A quiet place to catch up with a friend or partner.',
    afterparty: 'Stay out a little longer. You can decide whether to pursue anything further.',
  }[selection.outing];

  function open(outing: NightlifeId) {
    clearMessage();
    const action: NightlifeAction = { type: 'nightlife', outing };
    const firstCompanion = nightlifeCompanions(life, outing)[0];
    select(firstCompanion && (outing === 'afterparty' || outing === 'hangout') ? { ...action, person: firstCompanion.id } : action);
  }

  return <>
    <FlatDirectory label="Nightlife menu">
      {nightlifeIds.filter((id) => id !== 'afterparty' || afterpartyVisible(life)).map((id) => {
        const item = nightlife[id];
        const age = nightlifeAge(life, id);
        return <MenuRow key={id} title={item.title} icon={item.icon} opensDialog
          detail={life.character.age < age ? `Available from age ${age}` : nightlifeVenue(life, id)?.name ?? item.description}
          disabled={busy || !!life.character.causeOfDeath} onClick={() => open(id)} />;
      })}
      {mature && <MenuRow icon="cocktail" title="After Dark (21+)"
        detail={life.character.age < 21 ? 'Unlocks at age 21' : 'VIP lounges, yacht parties & FWB'}
        chevron onClick={() => go('adult-hub')} />}
    </FlatDirectory>
    {selection && option && !life.pending && !life.notices.length && <DetailDialog title={option.title}
      description={venue ? `You’re considering a night out at ${venue.name}. ${note ?? option.description}` : note ?? option.description} mode="selection"
      eventCategory="Nightlife"
      titleIcon={<Icon name={option.icon} />} variant="activity" dismissDisabled={busy} onDismiss={() => { if (!busy) select(undefined); }}>
      <form className="activity-form field-grid" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && !issue) void dispatch(selection).then((ok) => { if (ok) select(undefined); });
      }}>
        {companions.length > 0 && <label>{selection.outing === 'house-party' ? 'Host' : 'Company'}
          <select value={selection.person ?? ''} onChange={(event) => select({ ...selection, person: event.target.value || undefined })}>
            <option value="">{selection.outing === 'afterparty' ? 'Meet someone new' :
              selection.outing === 'house-party' ? 'See who invited you' : 'Go alone'}</option>
            {companions.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>}
        {(selection.outing === 'club' || selection.outing === 'house-party') && life.character.age >= nightlifeAge(life, selection.outing) &&
          <label className="nightlife-option"><input type="checkbox" checked={!!selection.flirt}
            onChange={(event) => select({ ...selection, flirt: event.target.checked })} /> Open to flirting</label>}
        <Rows items={[
          ...(venue ? [{ label: 'Venue', value: venue.name }] : []),
          { label: 'Cost', value: money(nightlifePrice(life, selection.outing)) },
          ...(alcoholFree ? [{ label: 'Alcohol policy', value: `Alcohol-free outing · Alcohol opens at age ${alcoholAge}` }] : []),
        ]} />
        {issue && <p className="healthcare-hint" role="status">{issue}</p>}
        <Feedback error={problem} />
        <Button type="submit" kind="primary" disabled={busy || !!issue}>{selection.outing === 'afterparty' ? 'Go to the Afterparty' : 'Go Out'}</Button>
      </form>
    </DetailDialog>}
  </>;
}

function SalonSpaPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selection, select] = useState<{ service: typeof salonSpaMenu[number]; index: number }>();
  const available = (service: typeof salonSpaMenu[number]) =>
    service.choices.filter(({ action }) => !webAppearanceCatalog.styleIssue(life, action));
  const choices = selection ? available(selection.service) : [];
  const choice = selection && choices[selection.index];
  const quote = choice && styleQuote(life, choice.action);
  return <>
    <FlatDirectory label="Salon & Spa menu">
      {salonSpaMenu.map((service) => <MenuRow key={service.title} title={service.title} detail={service.detail} icon={service.icon} opensDialog
        disabled={busy || !!life.character.causeOfDeath} onClick={() => {
          clearMessage();
          select({ service, index: defaultChoice(life, { ...service, choices: available(service) }) });
        }} />)}
    </FlatDirectory>
    {selection && !life.pending && !life.notices.length &&
      <DetailDialog title={selection.service.title}
        description={`${selection.service.detail.replace(/\.$/, '')} at ${venueFor(life.character.city, 'salon').name}. The cost depends on the service you choose.`}
        eventCategory="Wardrobe" titleIcon={<Icon name={selection.service.icon} />} variant="activity"
        dismissDisabled={busy} onDismiss={() => { if (!busy) select(undefined); }}>
        {choice && quote ? <form className="activity-form field-grid" onSubmit={(event) => {
          event.preventDefault();
          if (!busy && !quote.issue) void dispatch(choice.action).then((ok) => { if (ok) select(undefined); });
        }}>
          {selection.service.visual && <div className="profile-art"><Portrait appearance={stylePreview(life, choice.action)}
            age={life.character.age} gender={life.character.gender} label="Style preview" large /></div>}
          <label>{selection.service.field}<select value={selection.index}
            onChange={(event) => select({ ...selection, index: Number(event.target.value) })}>
            {choices.map((item, index) => <option key={item.label} value={index}>{item.label}</option>)}
          </select></label>
          <Rows items={[{ label: 'Venue', value: venueFor(life.character.city, 'salon').name }, { label: 'Cost', value: money(quote.fee) }]} />
          {quote.issue && <p className="healthcare-hint" role="status">{quote.issue}</p>}
          <Feedback error={problem} />
          <Button type="submit" kind="primary" disabled={busy || !!quote.issue}>{selection.service.confirm}</Button>
        </form> : <p>There are no compatible options for your current appearance.</p>}
      </DetailDialog>}
  </>;
}

function AdoptionPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selected, setSelected] = useState<string>();
  const candidates = adoptionCandidates(life);
  const candidate = candidates.find(({ person }) => person.id === selected);
  const profile = candidate && adoptionProfile(life, candidate);
  const issue = adoptionIssue(life, true);
  if (life.social.adoption) return <PageGroup title="Application Under Review">
    <MenuRow icon="calendar" title={`Review in ${life.social.adoption.due}`} detail="The agency will respond when you age up." />
  </PageGroup>;
  return <>
    <FlatDirectory label="Children available for adoption">
      {candidates.length === 0 && <p className="play-empty">There are no child profiles available right now.</p>}
      {candidates.map(({ person, behavior }) =>
        <MenuRow key={person.id} title={person.name} detail={en.age(person.age)}
          avatar={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} focusFace />} opensDialog
          onClick={() => { clearMessage(); setSelected(person.id); }}>
          <PageMeter label="Behavior" value={behavior} />
        </MenuRow>)}
    </FlatDirectory>
    {candidate && profile && !life.pending && !life.notices.length && <DetailDialog title="Adoption Profile"
      description={`Review ${candidate.person.name}’s family background, needs, and adoption requirements before making a decision.`} mode="confirmation" eventCategory="Family" titleIcon={<Icon name="adoption" />} variant="activity"
      dismissDisabled={busy} onDismiss={() => { if (!busy) { clearMessage(); setSelected(undefined); } }} footer={<footer className="adoption-footer">
        <section className="adoption-requirements">
          <h3>Adoption Requirement</h3>
          <p>{adoptionHousingRequirement(life)} <strong>{adoptionResidenceEligible(life) ? 'Met' : 'Not met'}</strong></p>
          {issue && issue !== adoptionHousingRequirement(life) && <p role="status">{issue}</p>}
        </section>
        <Feedback error={problem} />
        <Button kind="primary" icon="adoption" disabled={busy || !!issue} onClick={() => {
          void dispatch({ type: 'adopt-child', person: candidate.person.id, placement: 'immediate' })
            .then((ok) => { if (ok) setSelected(undefined); });
        }}>Adopt</Button>
      </footer>}>
      <div className="adoption-profile">
        <div className="personal-care-identity">
          <Portrait appearance={candidate.person.appearance} age={candidate.person.age} gender={candidate.person.gender}
            label={`Portrait of ${candidate.person.name}`} focusFace />
          <strong>{candidate.person.name}</strong>
        </div>
        <section className="adoption-background">
          <h3>Family Background</h3>
          <p>{candidate.background}</p>
        </section>
        <Rows items={profile.details} />
        <div className="adoption-meters">{adoptionMetrics(candidate).map((stat) => <PageMeter key={stat.label} {...stat} />)}</div>
        <details><summary>Interests & Support</summary><Rows items={profile.care} /></details>
      </div>
    </DetailDialog>}
  </>;
}

function SurgeryPage({ life, go }: { life: Life; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selection, setSelection] = useState<CosmeticSelection>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const details = cosmeticDetails(life, selection);
  const shapeIssue = selection && webAppearanceCatalog.surgeryIssue(life, selection.procedure, selection.target);
  const targets = details?.targets.filter((target) => !webAppearanceCatalog.surgeryIssue(life, details.procedure.id, target));
  const { consultation, recovery, issue, needsDoctor, history } = cosmeticProgress(life);
  return <>
    {recovery && <PageGroup title="Recovery">
      <Rows items={[{ label: findProcedure(recovery.procedure)!.title, value: issue ?? 'Ready for follow-up' }]} />
      {needsDoctor && <MenuRow icon="medical" title="Open Doctors" onClick={() => go('doctor', 'plastic-surgery')} />}
      <MenuRow icon="calendar" title="Attend Follow-up" disabled={busy || !!issue}
        onClick={() => void dispatch({ type: 'cosmetic-follow-up' })} />
    </PageGroup>}
    {consultation && <PageGroup title="Saved Consultation">
      <MenuRow icon="calendar" title="Review Consultation" detail={consultation.title} opensDialog disabled={busy}
        onClick={() => { clearMessage(); setSelection(newCosmeticSelection(life, consultation)); }} />
      <MenuRow icon="close" title="Clear Consultation" disabled={busy}
        onClick={() => void dispatch({ type: 'cancel-cosmetic-consultation' })} />
    </PageGroup>}
    <FlatDirectory label="Plastic surgery procedures">
      {procedures.filter(({ area }) => area !== 'chest').map((item) => {
        const unavailable = surgeryIssue(life, item);
        return <MenuRow key={item.id} title={item.title} detail={unavailable ?? item.detail} icon={item.icon} opensDialog
          disabled={busy || !!unavailable} onClick={() => { clearMessage(); setSelection(newCosmeticSelection(life, item)); }} />;
      })}
      <MenuRow icon="history" title="Procedure History"
        detail={history.length ? `${history.length} past ${history.length === 1 ? 'procedure' : 'procedures'}` : 'Review your past procedures'}
        opensDialog onClick={() => setHistoryOpen(true)} />
    </FlatDirectory>
    {historyOpen && !life.pending && !life.notices.length && <DetailDialog
      title="Procedure History"
      description={history.length ? 'Review your past cosmetic procedures and outcomes.' : 'You haven’t completed a cosmetic procedure yet.'}
      eventCategory="Plastic Surgery"
      titleIcon={<Icon name="history" />}
      mode="details"
      showCategory
      variant="activity"
      onDismiss={() => setHistoryOpen(false)}>
      {!!history.length && <Rows items={history.map(({ key, ...row }) => ({ key: String(key), ...row }))} />}
    </DetailDialog>}
    {details && selection && !life.pending && !life.notices.length && <DetailDialog title={details.procedure.title}
      description="Compare the available surgeons before booking a consultation." mode="selection" eventCategory="Plastic Surgery" titleIcon={<Icon name={details.procedure.icon} />} variant="activity"
      dismissDisabled={busy} onDismiss={() => { if (!busy) setSelection(undefined); }}>
      <div className="healthcare-dialog-body">
        <p>{details.prediction}</p>
        {!!details.targets.length && <div className="healthcare-patient">
          <Portrait appearance={details.portrait} age={life.character.age} gender={life.character.gender} label="Requested shape preview" />
          <label htmlFor="cosmetic-shape">Requested Shape
            <select id="cosmetic-shape" disabled={busy} value={selection.target}
              onChange={(event) => {
                const target = details.targets.find((item) => item === event.target.value);
                if (target) setSelection({ ...selection, target });
              }}>
              {selection.target && !targets?.includes(selection.target) && <option disabled>{selection.target}</option>}
              {targets?.map((target) => <option key={target}>{target}</option>)}
            </select>
          </label>
        </div>}
        <div className="personal-care-providers">{details.providers.map(({ surgeon, detail }) =>
          <MenuRow key={surgeon.id} title={surgeon.name} icon="medical" detail={detail}
            pressed={selection.surgeon === surgeon.id} disabled={busy} onClick={() => setSelection({ ...selection, surgeon: surgeon.id })}>
            <PageMeter label="Reputation" value={surgeon.base} />
          </MenuRow>)}</div>
        <Rows items={[{ label: 'Gross treatment cost', value: details.fee }, { label: 'Public coverage', value: money(0) },
          { label: 'Private insurance', value: money(0) }, { label: 'Patient payment', value: details.fee }]} />
        <p className="healthcare-hint">{details.forecast} Follow-up is included.</p>
        {(details.issue || details.bookingIssue || shapeIssue || problem) && <p className="healthcare-hint">{details.issue ?? details.bookingIssue ?? shapeIssue ?? problem}</p>}
        {details.consulted ? <Button icon="accept" kind="primary" disabled={busy || !!details.bookingIssue || !!shapeIssue}
          onClick={() => void dispatch({ type: 'plastic-surgery', procedure: selection.procedure, surgeon: selection.surgeon })
            .then((ok) => { if (ok) setSelection(undefined); })}>Confirm Procedure</Button> :
          <Button icon="calendar" kind="primary" disabled={busy || !!details.issue || !!shapeIssue}
            onClick={() => void dispatch({ type: 'consult-cosmetic', ...selection })}>Complete Consultation</Button>}
      </div>
    </DetailDialog>}
  </>;
}

function relationshipPaymentDescription(life: Life, contact: Contact, action: Action) {
  switch (action.type) {
    case 'relationship-care':
      return action.action === 'counseling'
        ? `Book a counseling session with ${contact.name} to discuss your relationship.`
        : `Travel to spend time with ${contact.name}.`;
    case 'parent-child':
      return `Pay for hobby lessons to help ${contact.name} develop their interests.`;
    case 'connection':
      return action.action === 'support-university'
        ? `Use your own money to help cover ${contact.name}’s education costs.`
        : `Give ${contact.name} financial support from your balance.`;
    case 'household':
      if (action.action === 'deposit') return `Move money from your balance into the savings you share with ${contact.name}.`;
      if (action.action === 'custody-visit') {
        const child = findContact(life, action.child);
        return `Pay the travel costs for a visit with ${child?.name ?? 'your child'}.`;
      }
      return `Put money toward a family vacation with ${contact.name}.`;
    default:
      return `Review the cost and your available balance before continuing with ${contact.name}.`;
  }
}

function NationalPoliciesPage({ life, go, initialTopic }: { life: Life; go: Navigate; initialTopic?: CompactPolicyTopic }) {
  const [selected, setSelected] = useState<CompactPolicyTopic>();
  const topic = initialTopic ?? selected;
  const showDetails = canOpenCatalogDetails(life);
  const { city, country } = life.character;

  return <>
    <FlatDirectory label={`National policies for ${country}`}>
      {(Object.keys(nationalPolicyPages) as NationalPolicyPage[]).map((section) => {
        const opensDialog = isCompactPolicyTopic(section);
        return <MenuRow key={section} title={nationalPolicyPages[section]} icon={policyIcons[section]}
          chevron={!opensDialog} opensDialog={opensDialog} disabled={opensDialog && !showDetails}
          onClick={() => isCompactPolicyTopic(section) ? setSelected(section) : go(section)} />;
      })}
    </FlatDirectory>
    {topic && showDetails && <DetailDialog title={nationalPolicyPages[topic]} titleIcon={<Icon name={policyIcons[topic]} />}
      eventCategory="National Policies" mode="details" showCategory={false} description={country}
      onDismiss={() => {
        setSelected(undefined);
        if (initialTopic) go('national-policies', undefined, true);
      }}>
      <Rows items={nationalPolicyRows(city, topic)} />
    </DetailDialog>}
  </>;
}

function ActivitiesDirectory({ life, mature, go }: { life: Life; mature: boolean; go: Navigate }) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteActivities());

  const toggleFavorite = (id: string) => {
    setFavoriteIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      saveFavoriteActivities(next);
      return next;
    });
  };

  const visibleEntries: ActivityMenuEntry[] = [
    ...activityCatalog.filter(({ visible }) => visible?.(life) ?? true),
    {
      id: 'challenges',
      title: 'Life Challenges',
      description: `Trophy cabinet & goals · World Era: ${currentWorldEra(life).title}`,
      icon: 'trophy' as const,
      route: 'challenges' as const,
    },
    ...(isOfficiallyFamous(life) || (life.brandEmpire?.deals.some((d) => d.active) || life.brandEmpire?.brands.some((b) => b.active)) ? [{
      id: 'brand-empire',
      title: 'Fame & Brand Empire',
      description: 'Brand ambassador deals, personal lines & PR',
      icon: 'star' as const,
      route: 'brand-empire' as const,
    }] : []),
    ...(life.character.age >= 18 ? [{
      id: 'luxury',
      title: 'Luxury Lifestyle',
      description: 'Yachts, Private Jets & VIP Parties',
      icon: 'gem' as const,
      route: 'luxury' as const,
    }] : []),
    ...(life.character.age >= 18 || activeRoyalty(life) ? [{
      id: 'royalty',
      title: activeRoyalty(life) ? `${royalDisplayTitle(life)} · Royalty` : 'Royalty & High Society',
      description: activeRoyalty(life) ? `${activeRoyalty(life)!.houseName} · Respect ${activeRoyalty(life)!.respect}%` : 'Attend Royal Galas & marry into nobility',
      icon: 'crown' as const,
      route: 'royalty' as const,
    }] : []),
    ...(mature && life.character.age >= 18 ? [{
      id: 'adult-hub',
      title: 'After Dark (21+)',
      description: life.character.age < 21 ? 'Unlocks at age 21' : 'FWB, VIP nightlife & Sugar Dating',
      icon: 'cocktail' as const,
      route: 'adult-hub' as const,
    }] : []),
  ];

  const favoriteSet = new Set(favoriteIds);
  const favorites = visibleEntries.filter((entry) => favoriteSet.has(entry.id));
  const others = visibleEntries.filter((entry) => !favoriteSet.has(entry.id));

  const renderRow = (entry: ActivityMenuEntry) => {
    const pinned = favoriteSet.has(entry.id);
    return (
      <div className="activity-row-wrap" key={entry.id}>
        <MenuRow title={entry.title} detail={entry.description} icon={entry.icon} chevron onClick={() => go(entry.route, entry.route === 'fame' || entry.route === 'luxury' ? 'activities' : undefined)} />
        <button
          type="button"
          className={`activity-fav-btn${pinned ? ' activity-fav-btn--active' : ''}`}
          aria-pressed={pinned}
          aria-label={pinned ? `Remove ${entry.title} from Favorites` : `Add ${entry.title} to Favorites`}
          title={pinned ? 'Remove from Favorites' : 'Add to Favorites'}
          onClick={() => toggleFavorite(entry.id)}
        >
          {pinned ? '★' : '☆'}
        </button>
      </div>
    );
  };

  return <>
    {favorites.length > 0 && <PageGroup title="Favorites">{favorites.map(renderRow)}</PageGroup>}
    <PageGroup title={favorites.length > 0 ? 'All Activities' : 'Activities'}>{others.map(renderRow)}</PageGroup>
  </>;
}

export function PlayPage({ life, page, person, detail, go, openSlot, home, newLife }: {
  life: Life; page: DetailPage; person?: Contact; detail?: string; go: Navigate; openSlot?: (id: string) => void; home: () => void; newLife: () => void;
}) {
  const { busy, dispatch, problem, save, mature } = useGame();
  const [datingApp, setDatingApp] = useState<DatingAppSource>();
  const [lovePopup, setLovePopup] = useState<'date' | 'hookup' | 'threesome'>();
  const partnerCinemaRound = useRef(0);
  const [relationshipSelection, setRelationshipSelection] = useState<{ person: string; kind: RelationshipDialogKind; round: number }>();
  const [loveConfirm, setLoveConfirm] = useState<{ person: string; item: InteractionRow }>();
  const [askPrenup, setAskPrenup] = useState(false);
  const [careConfirm, setCareConfirm] = useState<{ person: string; item: InteractionRow }>();
  const giftRound = useRef(0);
  const [giftShop, setGiftShop] = useState<{ person: string; round: number }>();
  const [directoryQuery, setDirectoryQuery] = useState('');
  const [directorySort, setDirectorySort] = useState<DirectorySort>('closeness');
  const [expandedHousehold, setExpandedHousehold] = useState<{ person: string; title: string }>();
  const [jobFilters, setJobFilters] = useState<Record<EmploymentType, JobFilters>>({ 'full-time': defaultJobFilters, 'part-time': defaultJobFilters });
  const [jobDetailsOpen, setJobDetailsOpen] = useState(false);
  const [clubDetailsOpen, setClubDetailsOpen] = useState(false);
  const [careerPopup, setCareerPopup] = useState<'summary' | 'raise' | 'promotion' | 'hours' | 'resign' | 'retire'>();
  const [specialtyChoice, setSpecialtyChoice] = useState<{ id: string; training: boolean }>();
  const [selectedNewsKey, setSelectedNewsKey] = useState<string>();
  const [selectedIndustry, setSelectedIndustry] = useState<string>();
  const { character } = life;
  const canOpenLoveLife = character.age >= 18;
  const incarcerated = !!activePrison(life);
  const policies = policyForCity(character.city);
  const { partTimeAge: partTimeWorkAge, fullTimeAge: workAge } = policies.employment;
  const job = life.career.current;
  const canFindJob = character.age >= partTimeWorkAge && !character.causeOfDeath && life.career.retiredYear === null;
  const canFindFullTime = canFindJob && character.age >= workAge;
  const activityRow = (item: ActivityControl) => <MenuRow key={item.label} icon={item.icon} title={item.label}
    detail={item.issue ?? item.detail} disabled={busy || !!item.issue}
    opensDialog={item.action.type === 'dating-match' || item.action.type === 'intimacy' || item.action.type === 'meet'}
    onClick={() => {
      if (item.action.type === 'dating-match' && isDatingApp(item.action.source)) setDatingApp(item.action.source);
      else if (item.action.type === 'dating-match' && item.action.source === 'date') setLovePopup('date');
      else if (item.action.type === 'intimacy' && item.action.encounter === 'hookup') setLovePopup('hookup');
      else void dispatch(item.action);
    }} />;
  const datingDialog = datingApp && !life.pending && !life.notices.length && <DatingDialog key={datingApp} source={datingApp} life={life} busy={busy}
    onClose={() => setDatingApp(undefined)} search={(preferences) => {
      setDatingApp(undefined);
      void dispatch({ type: 'dating-match', source: datingApp, preferences });
    }} />;

  if (isJusticePage(page)) return <JusticePageView life={life} page={page} detail={detail} go={go} />;
  if (isPrisonPage(page)) return <PrisonPageView life={life} page={page} detail={detail} go={go} />;
  if (isLivingLawPage(page)) return <LivingLawPageView life={life} page={page} detail={detail} go={go} />;
  if (incarcerated && !['activities', 'assets', 'finances', 'transactions', 'properties', 'housing', 'vehicles', 'owned-detail',
    'asset-records', 'career-history', 'records', 'player-profile', 'medical-records', 'doctor', 'family-tree', 'person-info',
    'tree-person-info', 'relationship-history', 'settings', 'summary', 'veterinarian', 'pet-medical', 'stats', 'world', 'world-news',
    'world-history', 'owned-assets', 'banking', 'loans', 'retirement', 'investments', 'fund'].includes(page)) {
    return <div className="prison-detail"><p>This page is unavailable while you are in custody.</p>
      <Button icon="court" onClick={() => go('prison')}>Open Prison</Button></div>;
  }
  if (isEntertainmentPage(page)) return <EntertainmentPageView key={`${page}:${detail ?? ''}`} life={life} page={page} detail={detail} go={go} />;
  if (isHobbyPage(page)) return <HobbyPageView key={`${page}:${detail ?? ''}`} life={life} page={page} detail={detail} go={go} />;
  if (isSocialPage(page)) return localSocialGroups(life, page, detail).map((group) =>
    <PageGroup key={group.title} title={group.title}>
      {group.rows.map(({ key, label, icon, detail: description, issue, person, route, action }) => <MenuRow
        key={key ?? label} title={label} icon={icon} detail={issue ?? description} disabled={busy || !!issue}
        avatar={person && <Portrait appearance={person.appearance} age={person.age} gender={person.gender} label={`Portrait of ${person.name}`} />}
        onClick={action ? () => void dispatch(action) : route ? () => go(route.page,
          page === 'local-library' && (detail === 'mind-body' || detail === 'mind-body~statistics' || detail === 'education' || detail === 'entertainment') &&
            (route.page === 'library-books' || route.page === 'reading-history') ? detail : route.detail) : undefined} />)}
    </PageGroup>);

  switch (page) {
    case 'career':
      return <OccupationPage life={life} go={go} />;
    case 'special-careers':
      return <SpecialCareersPage life={life} go={go} />;
    case 'professional-sports':
      return <ProfessionalSportsPage go={go} />;
    case 'football-career':
      return <FootballCareerPage life={life} go={go} />;
    case 'basketball-career':
      return <BasketballCareerPage life={life} go={go} />;
    case 'basketball-youth':
      return <BasketballYouthPage life={life} go={go} fromOccupation={detail === 'career'} />;
    case 'basketball-teams': {
      const mode = detail === 'tryouts' || detail === 'scouting' ? detail : 'browse';
      return <BasketballTeamsPage key={mode} life={life} mode={mode} />;
    }
    case 'basketball-market':
      return <BasketballMarketPage life={life} go={go} />;
    case 'basketball-competitions':
      return <BasketballCompetitionsPage life={life} />;
    case 'basketball-national':
      return <BasketballNationalPage life={life} go={go} />;
    case 'basketball-achievements':
      return <BasketballAchievementsPage life={life} internationalOnly={detail === 'national'} />;
    case 'basketball-injuries':
      return <BasketballInjuriesPage life={life} go={go} />;
    case 'basketball-team':
      return <BasketballTeamPage life={life} go={go} />;
    case 'basketball-history': {
      const scope = detail === 'seasons' ? 'seasons' : detail === 'youth-overview' || detail?.startsWith('basketball-youth') ? 'youth' : 'all';
      return <BasketballHistoryPage life={life} scope={scope} />;
    }
    case 'football-clubs': {
      const mode = detail === 'trials' || detail === 'scouting' ? detail : 'browse';
      return <FootballClubsPage key={mode} life={life} mode={mode} />;
    }
    case 'football-academy':
      return <FootballAcademyPage life={life} go={go} fromOccupation={detail === 'career'} />;
    case 'football-transfers':
      return <FootballTransfersPage life={life} go={go} />;
    case 'football-national':
      return <FootballNationalPage life={life} go={go} />;
    case 'football-competitions':
      return <FootballCompetitionsPage life={life} go={go} />;
    case 'football-injuries':
      return <FootballInjuriesPage life={life} go={go} />;
    case 'football-team':
      return <FootballTeamPage life={life} go={go} />;
    case 'football-achievements':
      return <FootballAchievementsPage life={life} internationalOnly={detail === 'national'} />;
    case 'sports-history':
      return <SportsHistoryPage key={detail} life={life}
        scope={detail === 'seasons' ? 'seasons' : isAcademyHistory(detail) ? 'academy' : 'all'} />;
    case 'career-info': {
      const career = careerCard(life);
      const details = careerRows(life);
      return <>
        <OccupationPage life={life} go={go} />
        {page === 'career-info' && <DetailDialog title="Career Details"
          description={job ? `Review your work performance and education while employed as ${career.title}.` : 'Review your education and current employment status.'} mode="details" eventCategory="Career" titleIcon={<Icon name="career" />} onDismiss={() => go('career', undefined, true)}>
          <div className="detail-identity"><span className="play-row-icon"><Icon name={career.icon} /></span>
            <div><strong>{career.title}</strong>{career.detail && <p>{career.detail}</p>}</div>
          </div>
          {details.length > 0 && <Rows items={details} />}
          {job && <section className="detail-bond"><h3>Work performance</h3>
            {jobRatings(life).map((row) => <PageMeter key={row.label} {...row} />)}
          </section>}
          <section className="detail-bond"><h3>Education</h3><Rows items={educationOverview(life)} /></section>
        </DetailDialog>}
      </>;
    }
    case 'freelance-gigs':
      return <FreelanceGigsPage life={life} />;
    case 'current-job': {
      if (!job) return <p className="play-empty">You are not currently employed.</p>;
      const career = careerCard(life);
      const jobDef = jobById.get(job.jobId)!;
      const employer = employerById.get(job.employerId)!;
      const supervisor = supervisorFor(life);
      const nextPosition = promotionPositions(job)[0];
      const profession = professionForJob(job.jobId);
      const specialty = activeSpecialty(job);
      const warnings = jobWarnings(life);
      const showSpecialization = canShowSpecialization(life);
      const showDevelopment = canShowProfessionalDevelopment(life);
      const raiseControl = careerControl(life, { type: 'request-raise' }, 'Request a Raise', 'bank', 'Ask for a salary review.');
      const promotionControl = nextPosition
        ? careerControl(life, { type: 'request-promotion' }, 'Request a Promotion', 'harder', `Ask to be considered for ${nextPosition.title}.`)
        : undefined;
      const resignControl = careerControl(life, { type: 'resign' }, 'Confirm Resignation', 'exit');
      const retireControl = careerControl(life, { type: 'retire' }, 'Confirm Retirement', 'retire');
      const latestReview = currentPositionReviews(job).at(-1);
      const roleYears = timeInCurrentRole(life, job);
      const employedYears = yearsEmployed(life, job);
      const changedRole = roleStartedYear(job) > job.startedYear;
      const contracted = contractedWorkHours(life, jobDef, employer.city);
      const hourOptions = availableWorkHours(life, jobDef, employer.city);
      const canShowCareerPopup = !!careerPopup && canOpenCatalogDetails(life);
      const roleSummary = [
        employer.name,
        money(jobAnnualSalary(life)),
        `${roleYears} ${roleYears === 1 ? 'year' : 'years'}`,
      ].filter(Boolean).join(' · ');
      return <>
          <PrimaryCatalog
            label="Current job"
            icon={career.icon}
            title={career.title}
            detail={roleSummary}
            opensDialog
            disabled={!canOpenCatalogDetails(life)}
            onClick={() => setCareerPopup('summary')}
          >
            <PageMeter label="Performance" value={job.performance} />
          </PrimaryCatalog>
        {warnings.length > 0 && <section className="job-warnings" role="status" aria-label="Workplace warnings">
          {warnings.map((item) => <p key={item.label}><strong>{item.label}:</strong> {item.detail}</p>)}
        </section>}
        <PageGroup title="Actions">
          <ControlRows go={go} controls={[
            careerControl(life, { type: 'work-harder' }, 'Work Harder', 'harder', 'Put in extra effort this year.'),
          ]} />
          <MenuRow icon={raiseControl.icon} title={raiseControl.label}
            detail={raiseControl.issue ?? raiseControl.detail} disabled={busy || !!raiseControl.issue}
            opensDialog onClick={() => setCareerPopup('raise')} />
          {promotionControl && <MenuRow icon={promotionControl.icon} title={promotionControl.label}
            detail={promotionControl.issue ?? promotionControl.detail} disabled={busy || !!promotionControl.issue}
            opensDialog onClick={() => setCareerPopup('promotion')} />}
          <MenuRow icon="hours" title="Working Hours" detail={`${job.hours} hours per week`} opensDialog onClick={() => setCareerPopup('hours')} />
          <MenuRow icon="guidance" title={supervisor?.role ?? 'Supervisor'} detail={supervisor ? `${supervisor.name} · ${supervisor.occupation}` : 'No direct supervisor is available.'}
            avatar={supervisor && <Portrait appearance={supervisor.appearance} age={supervisor.age} gender={supervisor.gender} focusFace />}
            chevron disabled={!supervisor} onClick={() => { if (supervisor) go('work-person', `${supervisor.id}~supervisor`); }} />
          <MenuRow icon="relationships" title="Co-workers" detail="See your workplace contacts." chevron onClick={() => go('coworkers')} />
          {showSpecialization && <MenuRow icon="guidance" title="Specialization" detail={specialty?.title ?? 'Choose an assignment in your field.'}
            chevron onClick={() => go('professional-specialization')} />}
          {profession && <ControlRows go={go} controls={[careerControl(life, { type: 'professional-activity' }, 'Professional Activities',
            'work', professionalScenarios[professions[profession].activity]!.title)]} />}
          {showDevelopment && <MenuRow icon="study" title="Professional Development" detail="Take continuing education courses and earn certificates."
            chevron onClick={() => go('professional-development')} />}
          <MenuRow icon="career" title="Career Details" detail="View reputation, stress, and full job stats." opensDialog onClick={() => setJobDetailsOpen(true)} />
          <MenuRow icon="exit" title="Resign" detail="End your current contract." opensDialog onClick={() => setCareerPopup('resign')} />
          {canShowRetirement(life) && <MenuRow icon="retire" title="Retirement" detail="Leave the workforce." opensDialog onClick={() => setCareerPopup('retire')} />}
        </PageGroup>
        {canShowCareerPopup && careerPopup === 'summary' && <DetailDialog title={career.title}
          description={`Review your current role at ${employer.name}, including your weekly schedule and performance.`} mode="details" eventCategory="Career" variant="activity"
          titleIcon={<Icon name={career.icon} />} onDismiss={() => setCareerPopup(undefined)}>
          <div className="activity-form field-grid">
            {career.detail && <p>{career.detail}</p>}
            <Rows items={jobPrimaryRows(life)} />
            <div className="job-summary-meters">
              {jobPrimaryRatings(life).map((row) => <PageMeter key={row.label} {...row} />)}
            </div>
          </div>
        </DetailDialog>}
        {canShowCareerPopup && careerPopup === 'raise' && <DetailDialog title="Request a Raise"
          description={`Ask ${employer.name} to review your salary as ${jobDef.title}.`} mode="confirmation" eventCategory="Career" variant="activity"
          titleIcon={<Icon name="bank" />} dismissDisabled={busy} onDismiss={() => { if (!busy) setCareerPopup(undefined); }}>
          <div className="activity-form field-grid">
            <Rows items={[
              { label: 'Employer', value: employer.name },
              { label: 'Current salary', value: money(jobAnnualSalary(life)) },
              { label: 'Time in current role', value: `${roleYears} ${roleYears === 1 ? 'year' : 'years'}` },
              ...(changedRole ? [{ label: 'Years employed', value: `${employedYears} ${employedYears === 1 ? 'year' : 'years'}` }] : []),
              ...(latestReview ? [{ label: 'Latest review', value: latestReview.score === undefined ? latestReview.rating : `${latestReview.rating} · ${latestReview.score}%` }] : []),
            ]} />
            {raiseControl.issue && <p role="status">{raiseControl.issue}</p>}
            <Feedback error={problem} />
            <Button kind="primary" icon="bank" disabled={busy || !!raiseControl.issue} onClick={() => {
              setCareerPopup(undefined);
              void dispatch({ type: 'request-raise' });
            }}>Request a Raise</Button>
          </div>
        </DetailDialog>}
        {canShowCareerPopup && careerPopup === 'promotion' && nextPosition && promotionControl && <DetailDialog title="Request a Promotion"
          description={`Ask ${employer.name} to consider you for ${nextPosition.title}. Approval depends on performance, experience, and internal openings.`} mode="confirmation"
          eventCategory="Career" variant="activity" titleIcon={<Icon name="harder" />} dismissDisabled={busy} onDismiss={() => { if (!busy) setCareerPopup(undefined); }}>
          <div className="activity-form field-grid">
            <Rows items={[
              { label: 'Current position', value: jobDef.title },
              { label: 'Next position', value: nextPosition.title },
              { label: 'Employer', value: employer.name },
              { label: 'Time in current role', value: `${roleYears} ${roleYears === 1 ? 'year' : 'years'}` },
              ...(latestReview ? [{ label: 'Latest review', value: latestReview.score === undefined ? latestReview.rating : `${latestReview.rating} · ${latestReview.score}%` }] : []),
            ]} />
            {promotionControl.issue && <p role="status">{promotionControl.issue}</p>}
            <Feedback error={problem} />
            <Button kind="primary" icon="harder" disabled={busy || !!promotionControl.issue} onClick={() => {
              setCareerPopup(undefined);
              void dispatch({ type: 'request-promotion' });
            }}>Request a Promotion</Button>
          </div>
        </DetailDialog>}
        {canShowCareerPopup && careerPopup === 'hours' && <DetailDialog title="Working Hours"
          description={`Adjust your weekly schedule at ${employer.name}. Extra hours can increase overtime pay and workload stress.`} mode="selection" eventCategory="Career" variant="activity"
          titleIcon={<Icon name="hours" />} dismissDisabled={busy} onDismiss={() => { if (!busy) setCareerPopup(undefined); }}>
          <div className="activity-form field-grid">
            <Rows items={[
              { label: 'Current schedule', value: `${job.hours} hrs/week` },
              { label: 'Standard schedule', value: `${contracted} hrs/week` },
            ]} />
            <Feedback error={problem} />
            {hourOptions.map((hours) => {
              const control = careerControl(life, { type: 'work-hours', hours }, `${hours} Hours`, 'hours');
              const isCurrent = hours === job.hours;
              return <Button key={hours} icon="hours" kind={isCurrent ? 'plain' : 'primary'} disabled={busy || !!control.issue}
                onClick={() => {
                  setCareerPopup(undefined);
                  void dispatch({ type: 'work-hours', hours });
                }}>{isCurrent ? `${hours} Hours · Current` : `${hours} Hours`}</Button>;
            })}
          </div>
        </DetailDialog>}
        {canShowCareerPopup && careerPopup === 'resign' && <DetailDialog title="Resign"
          description={`Ending your contract as ${jobDef.title} at ${employer.name} will leave you out of this position immediately.`} mode="confirmation" eventCategory="Career" variant="activity"
          titleIcon={<Icon name="exit" />} dismissDisabled={busy} onDismiss={() => { if (!busy) setCareerPopup(undefined); }}>
          <div className="activity-form field-grid">
            <Rows items={[
              { label: 'Position', value: jobDef.title },
              { label: 'Employer', value: employer.name },
              { label: 'Annual salary', value: money(jobAnnualSalary(life)) },
            ]} />
            <Feedback error={problem} />
            <Button kind="danger" icon="exit" disabled={busy || !!resignControl.issue} onClick={() => {
              setCareerPopup(undefined);
              void dispatch({ type: 'resign' }).then((saved) => { if (saved) go('career'); });
            }}>Confirm Resignation</Button>
            <Button kind="plain" disabled={busy} onClick={() => setCareerPopup(undefined)}>Stay in Role</Button>
          </div>
        </DetailDialog>}
        {canShowCareerPopup && careerPopup === 'retire' && canShowRetirement(life) && <DetailDialog title="Retirement"
          description="Retiring ends your current job and permanently closes access to job listings." mode="confirmation" eventCategory="Career"
          variant="activity" titleIcon={<Icon name="retire" />} dismissDisabled={busy} onDismiss={() => { if (!busy) setCareerPopup(undefined); }}>
          <div className="activity-form field-grid">
            <Rows items={retirementView(life).rows.slice(0, 3)} />
            {retireControl.issue && <p role="status">{retireControl.issue}</p>}
            <Feedback error={problem} />
            <Button kind="primary" icon="retire" disabled={busy || !!retireControl.issue} onClick={() => {
              setCareerPopup(undefined);
              void dispatch({ type: 'retire' }).then((saved) => { if (saved) go('career'); });
            }}>Confirm Retirement</Button>
            <Button kind="plain" disabled={busy} onClick={() => setCareerPopup(undefined)}>Keep Working</Button>
          </div>
        </DetailDialog>}
        {jobDetailsOpen && canOpenCatalogDetails(life) && <DetailDialog title="Career Details"
          description={`Review your performance at ${employer.name} alongside your education records.`} mode="details" eventCategory="Career" titleIcon={<Icon name="career" />} onDismiss={() => setJobDetailsOpen(false)}>
          <div className="detail-identity"><span className="play-row-icon"><Icon name={career.icon} /></span>
            <div><strong>{career.title}</strong>{career.detail && <p>{career.detail}</p>}</div>
          </div>
          <Rows items={careerRows(life)} />
          <section className="detail-bond"><h3>Work performance</h3>
            {jobRatings(life).map((row) => <PageMeter key={row.label} {...row} />)}
          </section>
          <section className="detail-bond"><h3>Education</h3><Rows items={educationOverview(life)} /></section>
        </DetailDialog>}
      </>;
    }
    case 'professional-specialization':
    case 'professional-development': {
      const profession = job && professionForJob(job.jobId);
      if (!profession) return <p className="play-empty">Your current job has no professional program.</p>;
      const training = page === 'professional-development';
      const chosenEntry = specialtyChoice && specialtyChoice.training === training ? specialties[specialtyChoice.id] : undefined;
      const chosenControl = chosenEntry && specialtyChoice
        ? careerControl(life, { type: training ? 'professional-training' : 'professional-specialization', specialty: specialtyChoice.id },
          chosenEntry.title, training ? 'study' : 'work')
        : undefined;
      return <>
        <div className="school-summary">
          <MenuRow icon={training ? 'study' : 'guidance'} title={professions[profession].title}
            detail={`${professionalYears(life, profession)} years in this profession`} />
        </div>
        <FlatDirectory label={training ? 'Continuing education' : 'Specialty assignments'}>
          {professions[profession].specialties.map((id) => {
            const entry = specialties[id]!;
            const control = careerControl(life, { type: training ? 'professional-training' : 'professional-specialization', specialty: id },
              entry.title, training ? 'study' : 'work');
            const course = life.career.professionalTraining?.find((record) => record.id === id);
            const progress = course && (course.completedYear === undefined ? `Due in ${course.startedYear + 1}.` : `Certified in ${course.completedYear}.`);
            const detail = training ? `${money(trainingPrice(life, entry))} · 1 year · ${skills[entry.skill].name}` :
              `+${entry.premium}% annual allowance · ${entry.pressure ? `+${entry.pressure} workload pressure` : 'Standard workload'}`;
            return <MenuRow key={id} icon={control.icon} title={control.label}
              detail={[detail, progress, control.issue].filter(Boolean).join(' · ')} disabled={busy || !!control.issue}
              opensDialog onClick={() => setSpecialtyChoice({ id, training })} />;
          })}
        </FlatDirectory>
        {chosenEntry && chosenControl && !life.pending && !life.notices.length && <DetailDialog title={chosenEntry.title}
          description={training ? `Enroll in a 1-year continuing education course to earn certification in ${chosenEntry.title}.` : `Take on the ${chosenEntry.title} specialty assignment in your current role.`} mode="confirmation" eventCategory="Career"
          variant="activity" titleIcon={<Icon name={chosenControl.icon} />} dismissDisabled={busy} onDismiss={() => { if (!busy) setSpecialtyChoice(undefined); }}>
          <div className="activity-form field-grid">
            <Rows items={training ? [
              { label: 'Course fee', value: money(trainingPrice(life, chosenEntry)) },
              { label: 'Your balance', value: money(character.bank) },
              { label: 'Duration', value: '1 year' },
              { label: 'Skill focus', value: skills[chosenEntry.skill].name },
            ] : [
              { label: 'Annual allowance', value: `+${chosenEntry.premium}%` },
              { label: 'Workload', value: chosenEntry.pressure ? `+${chosenEntry.pressure} pressure` : 'Standard workload' },
              { label: 'Skill focus', value: skills[chosenEntry.skill].name },
            ]} />
            {chosenControl.issue && <p role="status">{chosenControl.issue}</p>}
            <Feedback error={problem} />
            <Button kind="primary" icon={chosenControl.icon} disabled={busy || !!chosenControl.issue} onClick={() => {
              setSpecialtyChoice(undefined);
              void dispatch(chosenControl.action);
            }}>{training ? 'Enroll in Course' : 'Confirm Specialization'}</Button>
          </div>
        </DetailDialog>}
      </>;
    }
    case 'jobs':
    case 'part-time-jobs': {
      const type = page === 'jobs' ? 'full-time' : 'part-time';
      const available = type === 'full-time' ? canFindFullTime : canFindJob;
      return available ? <JobListings life={life} go={go} type={type} filters={jobFilters[type]}
        setFilters={(filters) => setJobFilters((previous) => ({ ...previous, [type]: filters }))} /> : <p className="play-empty">Job listings are unavailable.</p>;
    }
    case 'job': {
      const [id, origin] = detail?.split('~') ?? [];
      const listing = canFindJob && jobListings(life).find((item) => item.id === id);
      if (!listing) return <p className="play-empty">This vacancy is no longer available.</p>;
      const controls = vacancyActions(life, listing);
      return <>
        <CatalogProfile key={listing.id} life={life} label="Vacancy profile" title={listing.job.title} icon={jobIcon(listing.job)}
          detail={`${listing.employer.name} · ${listing.employer.city}`} value={money(listing.salary)}
          category="Career" description="Review the pay, work schedule, and qualifications for this opening."
          details={<Rows items={vacancyRows(listing, life)} />} />
        {controls.length > 0 && <PageGroup title="Application"><ControlRows controls={controls} go={go} /></PageGroup>}
        {listing.employer.city !== character.city && character.age >= policies.legal.adulthood && <FlatDirectory label="Work location">
          <MenuRow icon="train" title="View Relocation Options" detail={`See costs and requirements for moving to ${listing.employer.city}.`} chevron
            onClick={() => go('world-city', [citySlug(listing.employer.city), 'job', listing.id, origin].filter(Boolean).join('~'))} />
        </FlatDirectory>}
      </>;
    }
    case 'work-hours':
      return job ? <PageGroup title="Hours per week">
        <ControlRows go={go} controls={availableWorkHours(life, jobById.get(job.jobId)!, employerById.get(job.employerId)!.city).map((hours) =>
          careerControl(life, { type: 'work-hours', hours }, `${hours} Hours`, 'hours', 'Workload affects performance and stress.'))} />
      </PageGroup> : <p className="play-empty">You are not currently employed.</p>;
    case 'coworkers': {
      if (!job) return <p className="play-empty">You are not currently employed.</p>;
      const team = activeCoworkers(life);
      return <>
        <PageGroup title="Supervision">
          {team.filter(({ role }) => role !== 'Co-worker').map((contact) =>
            <RelationshipRow key={contact.id} life={life} person={contact} roster rosterRole={`${contact.role} · ${contact.occupation}`}
              onClick={() => go('work-person', contact.id)} />)}
        </PageGroup>
        <PageGroup title="Co-workers">
          {team.filter(({ role }) => role === 'Co-worker').map((contact) =>
            <RelationshipRow key={contact.id} life={life} person={contact} roster rosterRole={contact.occupation}
              onClick={() => go('work-person', contact.id)} />)}
        </PageGroup>
      </>;
    }
    case 'career-history': {
      const timeline = careerTimeline(life);
      const credentials = professionalCredentials(life);
      return <>
        <PageGroup title="Career totals"><Rows items={[{ label: 'Lifetime gross earnings', value: money(lifetimeEarnings(life)) },
          { label: 'General experience', value: life.career.experience === 1 ? '1 year' : `${life.career.experience} years` }]} /></PageGroup>
        {(!!life.sports?.contracts.length || !!life.sports?.football?.academyHistory?.length || !!life.sports?.basketball?.youthHistory?.length) && <FlatDirectory label="Sports career records">
          {(life.sports?.contracts.some((c) => c.sport === 'football') || !!life.sports?.football?.academyHistory?.length) &&
            <MenuRow icon="trophy" title="Football Career History" chevron onClick={() => go('sports-history', 'career-history')} />}
          {(life.sports?.contracts.some((c) => c.sport === 'basketball') || !!life.sports?.basketball?.youthHistory?.length) &&
            <MenuRow icon="basketball" title="Basketball Career History" chevron onClick={() => go('basketball-history', 'career-history')} />}
        </FlatDirectory>}
        {credentials.length > 0 && <PageGroup title="Professional Credentials"><Rows items={credentials} /></PageGroup>}
        {timeline.length ? timeline.map((entry, index) => <PageGroup key={index} title={entry.title}><Rows items={entry.rows} /></PageGroup>) :
          <p className="play-empty">No employment records yet.</p>}
      </>;
    }
    case 'career-exit': {
      const retiring = detail === 'retire';
      if (retiring ? !canShowRetirement(life) : !job) return <p className="play-empty">This action is unavailable.</p>;
      return <PageGroup title={retiring ? 'Retire' : 'Resign'}>
        <p className="play-empty">{retiring ? 'Retirement ends your current job and closes access to job listings.' : 'Resigning ends your current contract before the next Age Up.'}</p>
        <ControlRows go={go} controls={[careerControl(life, { type: retiring ? 'retire' : 'resign' }, retiring ? 'Confirm Retirement' : 'Confirm Resignation', retiring ? 'retire' : 'exit')]} />
      </PageGroup>;
    }
    case 'education':
    case 'institution-info': {
      const enrollment = life.academic.enrollment;
      const school = enrollment && isSchoolStage(enrollment.level);
      if (school) return <SchoolPage life={life} go={go} showingDetails={page === 'institution-info'} />;
      const classmates = currentClass(life).filter(isPeer);
      const popularity = Math.round(classmates.reduce((total, contact) => total + contact.bond.affection, 0) / (classmates.length || 1));
      const fees = enrollmentControls(life);
      const institution = enrollment && institutionCard(life, enrollment);
      return <>
        {enrollment && institution ? <>
          <PrimaryCatalog label="Current enrollment" icon={institution.icon} title={institution.name} detail={institution.detail}
            opensDialog disabled={!canOpenCatalogDetails(life)} onClick={() => go('institution-info')}>
              {enrollment.performanceRecorded ? <PageMeter label="Grades" value={enrollment.performance} /> : gradeLabel(enrollment)}
          </PrimaryCatalog>
          <ActiveSchoolClub enrollment={enrollment} go={go} />
          {page === 'institution-info' && canOpenCatalogDetails(life) && <DetailDialog title="Institution Details"
            description={`See your academic progress and enrollment details for ${institution.name}.`} mode="details" eventCategory="Education" titleIcon={<Icon name={institution.icon} />} onDismiss={() => go('education', undefined, true)}>
            <div className="detail-identity"><span className="play-row-icon"><Icon name={institution.icon} /></span>
              <div><strong>{institution.name}</strong>{institution.detail && <p>{institution.detail}</p>}</div>
            </div>
            <Rows items={[{ label: 'Grades', value: gradeLabel(enrollment) }, ...enrollmentRows(life).slice(1)]} />
          </DetailDialog>}
          <PageGroup title="Program activities">
            <MenuRow icon="classroom" title="Class" detail="Meet your professor and fellow students." onClick={() => go('class')}>
              <PageMeter label="Popularity" value={popularity} />
            </MenuRow>
            <MenuRow icon="guidance" title="Faculty" detail="Meet your instructors and ask for help." chevron onClick={() => go('faculty')} />
            <AcademicActivityRows life={life} />
            {enrollment.level !== 'equivalency' && <MenuRow icon="extracurricular" title="Extracurricular Activities"
              detail="Join a campus club or team." chevron onClick={() => go('extracurriculars')} />}
            <MenuRow icon="medical" title="School Nurse" detail="Review your health and find campus care." chevron onClick={() => go('school-nurse')} />
          </PageGroup>
          {fees.length > 0 && <PageGroup title="Funding"><ControlRows controls={fees} go={go} /></PageGroup>}
        </> : <CatalogProfile life={life} label="Education profile" title="Education Status" icon="school"
          detail={educationOverview(life)[0]?.value} category="Education"
          description="Review your highest qualification and chosen education path." details={<Rows items={educationOverview(life)} />} />}
        <PageGroup title="Academic options">
          {enrollment && character.age >= policies.employment.partTimeAge && <MenuRow icon="career" title="View Occupation" onClick={() => go('career', 'education')} />}
          {!enrollment && character.age >= Math.min(18, policies.education.higherAge) && <MenuRow icon="university" title="Browse Programs" onClick={() => go('programs')} />}
          <MenuRow icon="history" title="Academic Records" onClick={() => go('records')} />
          {enrollment && <MenuRow icon="decline" title="Drop Out" onClick={() => go('withdraw')} />}
        </PageGroup>
      </>;
    }
    case 'withdraw':
      if (isSchoolStage(life.academic.enrollment?.level) && character.age < policies.education.leaving) {
        return <p className="play-empty">Dropping out is available from age {policies.education.leaving}.</p>;
      }
      return <PageGroup title="Confirm withdrawal">
        <p className="play-empty">Leaving ends this enrollment. Tuition already paid stays in your transaction history.</p>
        <ControlRows controls={[academicControl(life, { type: 'drop-out' }, 'Confirm Dropout', 'decline')]} go={go} />
      </PageGroup>;
    case 'programs':
      return <EducationPrograms life={life} go={go} />;
    case 'program': {
      const program = programById.get(detail ?? '');
      if (!program) return <p className="play-empty">This program is unavailable.</p>;
      const rows = programRows(life, program);
      return <>
        <CatalogProfile key={program.id} life={life} label="Program profile" title={program.title} icon="university"
          detail={[institutionName(program.institutionId), rows.find(({ label }) => label === 'Latest application')?.value].filter(Boolean).join(' · ')}
          value={rows.find(({ label }) => label === 'Annual tuition')?.value}
          category="Education" description="Review tuition, entry requirements, and the qualification you can earn."
          details={<Rows items={rows} />} />
        <PageGroup title="Application"><ControlRows controls={programControls(life, program)} go={go} /></PageGroup>
      </>;
    }
    case 'records':
      return <AcademicRecordsPage life={life} />;
    case 'change-schools': {
      const enrollment = life.academic.enrollment;
      if (!enrollment || !isSchoolStage(enrollment.level)) return <p className="play-empty">You are not enrolled in school.</p>;
      return <FlatDirectory label="Available school campuses">
        {schoolCampuses(character.city, enrollment.level).map(({ id, name, public: publicCampus }) => {
          const current = enrollment.institutionId === id;
          const item = academicControl(life, { type: 'change-school', institutionId: id }, name, 'school');
          const fee = schoolTuition(life, id);
          const funding = publicCampus ? 'Public school · Free tuition' : fee ? `Private school · ${money(fee)} per upcoming year` : 'Alternative campus';
          return <MenuRow key={id} icon="school" title={name} detail={current ? 'Current school' : item.issue ??
            (enrollment.extracurricular ? `${funding}. Your current activity ends when you transfer.` : funding)}
            disabled={busy || !!item.issue} onClick={() => void dispatch(item.action)} />;
        })}
      </FlatDirectory>;
    }
    case 'school-nurse':
      if (!life.academic.enrollment) return <p className="play-empty">The school nurse is available while enrolled.</p>;
      return <>
        <CatalogProfile life={life} label="Student health profile" title="Student Health" icon="medical" category="Healthcare"
          description="Review your current health and the number of active conditions."
          details={<Rows items={[
            { label: 'Health', value: `${character.attributes.health}%` },
            { label: 'Active conditions', value: life.illnesses.filter(({ patient }) => patient === playerPatient).length },
          ]} />}>
          <PageMeter label="Health" value={character.attributes.health} />
        </CatalogProfile>
        <FlatDirectory label="School nurse options">
          <MenuRow icon="medical" title="Open Doctors" detail="Review conditions and appointment options." chevron onClick={() => go('doctor', 'school-nurse')} />
        </FlatDirectory>
      </>;
    case 'extracurriculars':
    case 'school-club': {
      const enrollment = life.academic.enrollment;
      if (!enrollment || enrollment.level === 'equivalency') return <p className="play-empty">Activities require an eligible enrollment.</p>;
      if (page === 'school-club') {
        const [id, origin = 'extracurriculars', section] = detail?.split('~') ?? [];
        if (!isSchoolClubId(id) || (enrollment.extracurricular !== id && !clubOffered(enrollment.level, id, enrollment.programId))) {
          const noun = clubInstitutionNoun(enrollment.level, enrollment.programId);
          return <p className="play-empty">{isSchoolStage(enrollment.level) ? 'This activity is not offered at your school stage.' : `This activity is not offered at your ${noun}.`}</p>;
        }
        const club = schoolClub(id);
        const joined = enrollment.extracurricular === id;
        const isSchool = isSchoolStage(enrollment.level);
        if (section === 'members') {
          if (!joined) return <p className="play-empty">Join this activity to meet its members.</p>;
          const { adviser, peers } = schoolClubRoster(life, enrollment);
          const memberPage = (member: Contact) => go('stage' in member ? 'class-person' : 'person',
            `${member.id}~school-club-members~${id}~${origin}`);
          const adviserRole = club.category === 'Sports' ? 'Coach' : isSchool ? 'Club Adviser' : 'Faculty Adviser';
          return <FlatDirectory label="Activity members">
            {adviser && <PersonRow life={life} person={adviser} detail={adviserRole} onClick={() => memberPage(adviser)} />}
            {peers.map((member) => <RelationshipRow key={member.id} life={life} person={member} onClick={() => memberPage(member)} />)}
            {!adviser && !peers.length && <p className="play-empty">No members are available yet.</p>}
          </FlatDirectory>;
        }
        if (section === 'achievements') {
          const awards = (life.academic.achievements ?? []).filter((award) => award.club === id).reverse();
          return <FlatDirectory label="Activity achievements">
            {awards.map((award) => <MenuRow key={`${award.year}-${award.title}`} icon="trophy" title={award.title}
              detail={`${award.year} · ${institutionName(award.institutionId)}`} />)}
            {!awards.length && <p className="play-empty">No achievements recorded yet.</p>}
          </FlatDirectory>;
        }
        if (joined) {
          const mode = clubEntryMode(id, enrollment.level);
          const leaveLabel = mode === 'tryout' ? 'Leave Team' : mode === 'application' ? 'Leave Council' :
            id === 'band' ? 'Leave Band' : club.category === 'Sports' ? 'Leave Activity' : 'Leave Club';
          const item = academicControl(life, { type: 'school-club', action: 'leave', club: id }, leaveLabel, club.icon);
          const practiceLabel = id === 'council' ? 'Put In Extra Work' :
            club.category === 'Academic Clubs' ? 'Extra Preparation' :
            ['drama', 'dance', 'band', 'music'].includes(id) ? 'Extra Rehearsal' : 'Extra Practice';
          const practiceDetail = id === 'council' ? 'Take on extra council responsibilities.' :
            club.category === 'Academic Clubs' ? 'Spend extra time preparing with the club.' :
            ['drama', 'dance', 'band', 'music'].includes(id) ? 'Put in an extra rehearsal session.' : 'Put in an extra training session.';
          const practice = academicControl(life, { type: 'school-club', action: 'practice', club: id }, practiceLabel, 'study');
          const clubDetail = `${id}~${origin}`;
          const membersTitle = club.category === 'Sports' ? 'Teammates & Coach' : 'Members & Adviser';
          const clubTitle = clubDisplayName(id, enrollment.level);
          const clubRole = enrollment.clubLeader ? clubLeadershipTitle(id) : 'Member';
          const clubYears = enrollment.clubYears ?? 0;
          const clubPerformance = schoolClubPerformance(life, enrollment);
          const clubSummary = [
            clubRole,
            `${clubYears} ${clubYears === 1 ? 'year' : 'years'}`,
            skills[club.skill].name,
          ].join(' · ');
          return <>
              <PrimaryCatalog
                label="Current membership"
                icon={club.icon}
                title={clubTitle}
                detail={clubSummary}
                opensDialog
                disabled={!canOpenCatalogDetails(life)}
                onClick={() => setClubDetailsOpen(true)}
              >
                <PageMeter label="Performance" value={clubPerformance} />
              </PrimaryCatalog>
            <PageGroup title="Actions">
              <MenuRow icon={practice.icon} title={practice.label}
                detail={practice.issue ?? practiceDetail}
                disabled={busy || !!practice.issue} onClick={() => void dispatch(practice.action)} />
              <MenuRow icon="classroom" title={membersTitle} chevron onClick={() => go('school-club', `${clubDetail}~members`)} />
              <MenuRow icon="trophy" title="Achievements" chevron onClick={() => go('school-club', `${clubDetail}~achievements`)} />
              <MenuRow icon={item.icon} title={item.label} detail={item.issue ?? undefined} disabled={busy || !!item.issue}
                onClick={() => void dispatch(item.action).then((saved) => {
                  if (saved) go(origin === 'education' ? 'education' : 'extracurriculars', undefined, true);
                })} />
            </PageGroup>
            {clubDetailsOpen && canOpenCatalogDetails(life) && (
              <DetailDialog
                title={clubTitle}
                description={clubDescription(id, enrollment.level, enrollment.programId)} mode="details"
                eventCategory="Extracurricular"
                titleIcon={<Icon name={club.icon} />}
                variant="activity"
                onDismiss={() => setClubDetailsOpen(false)}
              >
                <div className="activity-form field-grid">
                  <Rows items={[
                    { label: 'Develops', value: skills[club.skill].name },
                    { label: 'Current Role', value: clubRole },
                    { label: 'Years Active', value: clubYears },
                  ]} />
                  <PageMeter label="Performance" value={clubPerformance} />
                </div>
              </DetailDialog>
            )}
          </>;
        }
        return <ExtracurricularsCatalog life={life} enrollment={enrollment} initialClub={id} go={go} />;
      }
      return <ExtracurricularsCatalog life={life} enrollment={enrollment} go={go} />;
    }
    case 'class':
    case 'faculty': {
      const contacts = currentClass(life);
      if (!contacts.length) return <p className="play-empty">You are not enrolled in a class.</p>;
      const school = life.academic.enrollment && isSchoolStage(life.academic.enrollment.level);
      return <>
        <PageGroup title={school ? 'Teacher' : 'Professor'}>
          {contacts.filter((contact) => !isPeer(contact)).map((contact) =>
            <RelationshipRow key={contact.id} life={life} person={contact} roster
              onClick={() => go('class-person', page === 'faculty' ? `${contact.id}~faculty` : contact.id)} />)}
        </PageGroup>
        {page === 'class' && <PageGroup title={school ? 'Classmates' : 'Students'}>
          {contacts.filter(isPeer).map((contact) =>
            <RelationshipRow key={contact.id} life={life} person={contact} roster onClick={() => go('class-person', contact.id)} />)}
        </PageGroup>}
      </>;
    }
    case 'relationships': {
      const issue = spendTimeAllIssue(life);
      const sections = relationshipSections(life, '', 'All', 'closeness', true);
      const [archived] = relationshipSections(life, '', 'Archived');
      const myAnimals = ownedPets(life);
      const familyAnimals = familyPets(life);
      const petGroups = <>
        {myAnimals.length > 0 && <PageGroup title="My Pets">
          <OwnedPetRows life={life} open={(id) => go('pet-profile', `${id}~relationships`)} />
        </PageGroup>}
        {familyAnimals.length > 0 && <PageGroup title="Family Pets">
          <OwnedPetRows life={life} pets={familyAnimals} open={(id) => go('pet-profile', `${id}~relationships`)} />
        </PageGroup>}
      </>;
      const topSections = new Set(['Family', 'Parents', 'Siblings', 'Grandparents', 'Extended Family', 'Friends With Benefits']);
      const insertAt = sections.findIndex(({ title }) => !topSections.has(title));
      const beforePets = insertAt === -1 ? sections : sections.slice(0, insertAt);
      const afterPets = insertAt === -1 ? [] : sections.slice(insertAt);
      const renderSection = ({ title, people, loveLife }: (typeof sections)[number]) => <PageGroup key={title} title={title}>
        {title === 'Acquaintances' ? <MenuRow icon="relationships" title="Acquaintances" detail="Browse contacts by where you met."
          value={String(people.length)} chevron onClick={() => go('acquaintances')} /> :
          people.map((person) => <RelationshipRow key={person.id} life={life} person={person} onClick={() => go('person', person.id)} />)}
        {loveLife && <MenuRow icon="rose" title="Open Love Life" detail="Dating, connections, and relationship history." onClick={() => go('love-life')} />}
      </PageGroup>;
      return <div className="relationship-list">
        <div className="relationship-directory">
          {beforePets.map(renderSection)}
          {petGroups}
          {afterPets.map(renderSection)}
          {archived && <details className="relationship-archive">
            <summary>{archived.title}</summary>
            {archived.people.map((person) => <RelationshipRow key={person.id} life={life} person={person}
              onClick={() => go('person', person.id)} />)}
          </details>}
        </div>
        <button className="relationship-all" type="button" disabled={busy || !!issue} aria-describedby={issue ? 'relationship-all-issue' : undefined}
          onClick={() => void dispatch({ type: 'spend-time-all' })}><Icon name="hours" /> Spend Time with All</button>
        {issue && <p className="relationship-unavailable" id="relationship-all-issue">{issue}</p>}
      </div>;
    }
    case 'pets': case 'animal-shelter': case 'shelter-pets': case 'pet-store':
    case 'store-pets': case 'pet-breed': case 'exotic-animals': case 'my-pets': case 'pet-history': case 'pet-profile':
    case 'family-pets': case 'ask-pet': case 'npc-pets': case 'veterinarian': case 'pet-medical':
      return <PetsPage key={`${life.seed}:${page}:${detail ?? ''}`} life={life} page={page} detail={detail} go={go} />;
    case 'acquaintances':
    case 'acquaintance-source':
    case 'acquaintance-country':
    case 'acquaintance-group': {
      const catalogs = acquaintanceCatalog(life, directoryQuery, directorySort);
      const [key, groupId] = detail?.split('~') ?? [];
      const source = page === 'acquaintance-country' ? 'travel' : acquaintanceSource(key);
      const catalog = catalogs.find((item) => item.source === source);
      const groups = page === 'acquaintance-country' ? catalog?.groups.filter(({ country }) => country === key) ?? [] : catalog?.groups ?? [];
      const group = groups.find(({ id }) => id === groupId);
      const root = page === 'acquaintances';
      const listingCountries = page === 'acquaintance-source' && source === 'travel';
      const flatSource = source === 'other' || source === 'former';
      const listingGroups = page === 'acquaintance-country' || page === 'acquaintance-source' && !flatSource;
      const travelCountries = [...new Set(groups.flatMap(({ country }) => country ? [country] : []))]
        .sort((a, b) => countries[a].name.localeCompare(countries[b].name));
      const people = page === 'acquaintance-group' ? group?.people ?? [] : flatSource ? catalog?.people ?? [] : [];
      const searching = Boolean(directoryQuery.trim());
      const matches = searching ? catalogs.flatMap((entry) => entry.groups.filter(({ id }) => root ||
        (listingGroups ? entry.source !== source : entry.source !== source || id !== groupId))) : [];
      const flatMatches = searching && !root ? catalogs.filter((entry) => (entry.source === 'former' || entry.source === 'other') && entry.source !== source) : [];
      return <div className="acquaintance-directory">
        <DirectoryTools query={directoryQuery} sort={directorySort} onQuery={setDirectoryQuery} onSort={setDirectorySort} />
        {root ? <FlatDirectory label="Acquaintance sources">
          {catalogs.map(({ source, title, icon, people }) => <MenuRow key={source} icon={icon} title={title}
            value={String(people.length)} chevron onClick={() => go('acquaintance-source', source)} />)}
          {!catalogs.length && <p className="play-empty">No acquaintances match your search.</p>}
        </FlatDirectory> : listingCountries ? <FlatDirectory label="Travel acquaintance countries">
          {travelCountries.map((country) => <MenuRow key={country} icon="world" title={countries[country].name} chevron
            value={String(groups.filter((entry) => entry.country === country).reduce((count, entry) => count + entry.people.length, 0))}
            onClick={() => go('acquaintance-country', country)} />)}
          {!travelCountries.length && <p className="play-empty">{searching ? 'No matches in Travel.' : 'You haven’t met anyone on a vacation yet.'}</p>}
        </FlatDirectory> : listingGroups ? <FlatDirectory label="Acquaintance groups">
          {groups.map(({ source, id, title, detail, people }) => <MenuRow key={id} icon={acquaintanceSources[source].icon}
            title={title} detail={detail} value={String(people.length)} chevron onClick={() => go('acquaintance-group', `${source}~${id}`)} />)}
          {!groups.length && <p className="play-empty">{searching ? 'No matches in this category.' : 'No acquaintances to show in this category.'}</p>}
        </FlatDirectory> : <>
          {!people.length && <p className="play-empty">{searching ? 'No matches here.' : 'No acquaintances to show here.'}</p>}
          {people.map((person) => <RelationshipRow key={person.id} life={life} person={person}
            originDetail={source === 'nightlife' ? nightlifeOutingLabel(life, person) : undefined}
            onClick={() => go('person', [person.id, source, groupId].filter(Boolean).join('~'))} />)}
        </>}
        {(matches.length > 0 || flatMatches.length > 0) && <FlatDirectory label="Matching acquaintance groups">
          <h2 className="acquaintance-search-heading">Matching groups</h2>
          {matches.map(({ source, id, title, detail, people }) => <MenuRow key={`${source}~${id}`} icon={acquaintanceSources[source].icon}
            title={title} detail={[acquaintanceSources[source].title, detail].filter(Boolean).join(' · ')} value={String(people.length)} chevron
            onClick={() => go('acquaintance-group', `${source}~${id}`)} />)}
          {flatMatches.map((entry) => <MenuRow key={entry.source} icon={entry.icon} title={entry.title} value={String(entry.people.length)} chevron
            onClick={() => go('acquaintance-source', entry.source)} />)}
        </FlatDirectory>}
      </div>;
    }
    case 'family-tree':
      return <>
        <PageGroup title="You"><MenuRow avatar={<Portrait appearance={character.appearance} age={character.age} gender={character.gender} />}
          title={characterName(character)} detail={`Born ${character.birthYear}`} onClick={() => go('player-profile')} /></PageGroup>
        {familyTreeGroups(life).map(({ label, people }) => <PageGroup key={label} title={label}>
          {people.map((person) => <PersonRow key={person.id} life={life} person={person} detail={childParents(life, person)}
            onClick={() => go('tree-person', person.id)} />)}
        </PageGroup>)}
      </>;
    case 'love-life': {
      if (!canOpenLoveLife) return <CatalogProfile life={life} label="Love Life" title="Love Life" icon="loveLetter"
        detail={`Unlocks at age 18 (${18 - character.age} ${18 - character.age === 1 ? 'year' : 'years'} remaining)`}
        category="Relationships" description="Dating, partnerships, marriage, and relationship milestones become available once you turn 18."
        details={<Rows items={[{ label: 'Current age', value: character.age }, { label: 'Unlock age', value: 18 }]} />} />;
      const { family, partners, prospects } = relationshipGroups(life);
      const spouses = family.filter((person) => person.alive && romanceFor(life, person.id)?.status === 'married');
      const activePartners = [...spouses, ...partners.filter((person) => person.alive)];
      return <>
        {activePartners.length > 0 && <PageGroup title={activePartners.length === 1 ? 'Current Partner' : 'Current Partners'}>
          {activePartners.map((partner) => <PersonRow key={partner.id} life={life} person={partner}
            detail={relationshipOverview(life, partner)?.summary} onClick={() => go('person', partner.id)} />)}
        </PageGroup>}
        {prospects.length > 0 && <PageGroup title="Getting to Know Each Other">
          {prospects.map((person) => <PersonRow key={person.id} life={life} person={person}
            detail={relationshipOverview(life, person)?.summary} onClick={() => go('person', person.id)} />)}
        </PageGroup>}
        <PageGroup title="Connections and History">
          <MenuRow icon="support" title="Ask Someone Out" detail="Invite someone you know on a date." chevron onClick={() => go('dating-profiles', detail)} />
          <MenuRow icon="history" title="Relationship History" detail="Review your current and past relationships." chevron onClick={() => go('relationship-history', detail)} />
        </PageGroup>
      </>;
    }
    case 'dating-profiles': {
      if (!canOpenLoveLife) return <CatalogProfile life={life} label="Dating" title="Dating" icon="rose"
        detail={`Unlocks at age 18 (${18 - character.age} ${18 - character.age === 1 ? 'year' : 'years'} remaining)`}
        category="Relationships" description="Invite people you know on dates once you reach adulthood."
        details={<Rows items={[{ label: 'Current age', value: character.age }, { label: 'Unlock age', value: 18 }]} />} />;
      const people = datingCandidates(life);
      return people.length ? <PageGroup title="People you know">
        {people.map((person) => <PersonRow key={person.id} life={life} person={person} detail={datingSummary(life, person)}
          onClick={() => go('person', person.id)} />)}
      </PageGroup> : <CatalogProfile life={life} label="People you know" title="No Available Matches" icon="rose"
        detail="Meet more adults through Love, Nightlife, or Social Activities."
        category="Relationships" description="People you know who are single and compatible with your interests will appear here."
        details={<Rows items={[{ label: 'Matches available', value: 0 }, { label: 'City', value: character.city }]} />} />;
    }
    case 'relationship-history':
      if (!canOpenLoveLife) return <CatalogProfile life={life} label="Relationship History" title="Relationship History" icon="history"
        detail={`Unlocks at age 18 (${18 - character.age} ${18 - character.age === 1 ? 'year' : 'years'} remaining)`}
        category="Relationships" description="Your romantic history and relationship milestones will be recorded here from age 18."
        details={<Rows items={[{ label: 'Current age', value: character.age }, { label: 'Unlock age', value: 18 }]} />} />;
      return life.social.romances.length ? life.social.romances.map((entry) => {
        const person = findContact(life, entry.person);
        if (!person) return null;
        const period = entry.ended !== null ? `${entry.started}–${entry.ended}` : `Since ${entry.started}`;
        return <PageGroup key={person.id} title={person.name}>
          <PersonRow life={life} person={person} detail={`${contactRole(person, life)} · ${period}`}
            onClick={() => go('person', person.id)} />
          {entry.history.map(({ year, text }, index) => <MenuRow key={index} title={String(year)} detail={text} />)}
        </PageGroup>;
      }) : <CatalogProfile life={life} label="Relationship History" title="No Relationships Yet" icon="history"
        detail="Start dating through Activities → Love to build your relationship history."
        category="Relationships" description="Every dating partner, marriage, separation, and milestone you experience is archived here."
        details={<Rows items={[{ label: 'Recorded romances', value: 0 }]} />} />;
    case 'player-profile':
      return <PlayerProfilePage life={life} go={go} />;
    case 'person':
    case 'person-info':
    case 'tree-person':
    case 'tree-person-info':
    case 'class-person':
    case 'work-person':
    case 'work-person-info':
    case 'class-person-info': {
      if (!person) return <p className="play-empty">This character is unavailable.</p>;
      const contact = person;
      const detained = knownNpcCustody(life, contact.id);
      if (detained) return <PageGroup title={contact.name}>
        <PersonRow life={life} person={contact} headOnly overall detail={`In custody · ${relationshipStatus(life, contact)}`} />
        <NpcLegalPanel life={life} person={contact.id} />
      </PageGroup>;
      const { relationship, remote, interactions } = contactMenus(life, contact);
      const overview = relationshipOverview(life, contact);
      const memories = contactHistory(life, contact);
      const showGift = contact.alive && !communicationEnded(life, contact.id);
      const connections = contactConnectionGroups(life, contact, [...interactions, ...relationship, ...remote].map(({ label }) => label))
        .map(({ title, rows }) => ({ title, rows: rows.filter(({ action }) => !isSpendTimeAction(action)) }))
        .filter(({ rows }) => rows.length > 0);
      const timeOptions = contactSpendTimeOptions(life, contact, interactions);
      const activities = interactions.filter(({ action }) => !isSpendTimeAction(action) && !isRelationshipConflictAction(action));
      const concerns = [...interactions, ...remote].filter(({ action }) => isRelationshipConflictAction(action));
      const communication = remote.filter(({ action }) => !isRelationshipConflictAction(action) &&
        !(action.type === 'relationship-care' && action.action === 'conversation'));
      const household = householdGroups(life, contact);
      const giftUnavailable = giftIssue(life, contact);
      const summary = [en.age(contact.age), contact.occupation, relationshipStatus(life, contact)].filter(Boolean).join(' · ');
      const dialog = relationshipSelection?.person === contact.id ? relationshipDialog(life, contact, relationshipSelection.kind, relationshipSelection.round) : undefined;
      const needsLoveConfirm = (action: Action) =>
        action.type === 'wedding' || (action.type === 'romance' && ['propose', 'breakup', 'divorce', 'future'].includes(action.action));
      const activeLoveConfirm = loveConfirm?.person === contact.id ? loveConfirm.item : undefined;
      const activeCareConfirm = careConfirm?.person === contact.id ? careConfirm.item : undefined;
      const payment = activeCareConfirm && relationshipPayment(life, contact, activeCareConfirm.action);
      const runContactAction = (item: InteractionRow) => {
        if (relationshipPayment(life, contact, item.action) !== undefined) setCareConfirm({ person: contact.id, item });
        else void dispatch(item.action);
      };
      const socialRow = (item: (typeof interactions)[number]) => <MenuRow key={item.label} icon={item.icon} title={item.label}
        detail={item.issue ?? item.detail} disabled={busy || !!item.issue} opensDialog={!!item.dialog || item.action.type === 'intimacy' || needsLoveConfirm(item.action) ||
          relationshipPayment(life, contact, item.action) !== undefined}
        onClick={() => {
          if (item.dialog) setRelationshipSelection({ person: contact.id, kind: item.dialog, round: item.dialog === 'movie' ? partnerCinemaRound.current++ : 0 });
          else if (needsLoveConfirm(item.action)) setLoveConfirm({ person: contact.id, item });
          else runContactAction(item);
        }} />;
      const showingProfile = page.endsWith('-info');
      const base = page === 'work-person' || page === 'work-person-info' ? 'work-person' :
        page === 'class-person' || page === 'class-person-info' ? 'class-person' :
          page === 'tree-person' || page === 'tree-person-info' ? 'tree-person' : 'person';
      const profileDetail = detail ?? contact.id;
      const showPets = knownNpcPets(life, contact.id).length > 0 ||
        petRecords(life).some((pet) => petOwner(pet) === contact.id && petCanMeet(life, pet));
      const openPets = () => go('npc-pets', `${contact.id}~${base}~${profileDetail}`);
      return <>
        <PageGroup title="Character">
          <PersonRow person={contact} life={life} headOnly overall detail={contact.alive ? summary : 'Deceased'}
            opensDialog onClick={() => go(`${base}-info`, profileDetail)} />
          {!character.causeOfDeath && doctorCases(life, contact.id).length > 0 &&
            <MenuRow icon="medical" title="Arrange Medical Care" detail="Review the conditions they have shared with you."
              chevron onClick={() => go('doctor', `${base}~${profileDetail}`)} />}
          {showPets && <MenuRow icon="pet" title="Pets" chevron onClick={openPets} />}
        </PageGroup>
        <ContactActivities key={contact.id} life={life} person={contact} timeOptions={timeOptions}>
          {(activities.length > 0 || showGift) && <>
            {activities.map(socialRow)}
            {showGift && <MenuRow icon="gift" title="Give a Gift" detail={giftUnavailable ?? undefined}
              disabled={busy || !!giftUnavailable} opensDialog onClick={() => setGiftShop({ person: contact.id, round: giftRound.current++ })} />}
          </>}
        </ContactActivities>
        {relationship.length > 0 && (contact.role === 'Child' || canOpenLoveLife) && <PageGroup title={contact.role === 'Child' ? 'Parenting' : 'Love Life'}>
          {relationship.map(socialRow)}
        </PageGroup>}
        <PersonAdultSection life={life} person={contact} />
        {communication.length > 0 && <PageGroup title="Relationship & Communication">{communication.map(socialRow)}</PageGroup>}
        {(!!overview?.concerns.length || concerns.length > 0) && <PageGroup title="Relationship Concerns">
          {overview?.concerns.map(({ label, value }) => <MenuRow key={label} title={label} detail={value} />)}
          {concerns.map(socialRow)}
        </PageGroup>}
        {connections.length > 0 && <details className="relationship-archive more-interactions">
          <summary>More Interactions</summary>
          {connections.map(({ title, rows }) => <PageGroup key={title} title={title}>
            {rows.map((item) => <MenuRow key={item.label} icon={item.icon} title={item.label} detail={item.issue ?? item.detail}
              disabled={busy || !!item.issue} opensDialog={relationshipPayment(life, contact, item.action) !== undefined} onClick={() => runContactAction(item)} />)}
          </PageGroup>)}
        </details>}
        {household.map(({ title, summary, controls }) => {
          const open = expandedHousehold?.person === contact.id && expandedHousehold.title === title;
          return <PageGroup key={title} title={title}>
            <MenuRow icon="files" title={open ? 'Hide Options' : 'Manage Options'} detail={summary}
              onClick={() => setExpandedHousehold(open ? undefined : { person: contact.id, title })} />
            {open && controls.map((item) => <MenuRow key={item.label} icon={item.icon} title={item.label} detail={item.issue ?? item.detail}
              disabled={busy || !!item.issue} opensDialog={relationshipPayment(life, contact, item.action) !== undefined} onClick={() => runContactAction(item)} />)}
          </PageGroup>;
        })}
        {dialog && relationshipSelection && !life.pending && !life.notices.length && (() => {
          const isLoveDialog = relationshipSelection.kind !== 'conversation';
          const dialogIcon: Emoji = relationshipSelection.kind === 'conversation' ? 'talk' :
            relationshipSelection.kind === 'dinner' ? 'restaurant' :
            relationshipSelection.kind === 'movie' ? 'cinema' :
            relationshipSelection.kind === 'commitment' ? 'loveLetter' : 'rose';
          const dialogPrompt = relationshipSelection.kind === 'first-date' ? `Choose a venue for your first date with ${contact.name}.` :
            relationshipSelection.kind === 'date' ? `Choose how you’d like to spend your date with ${contact.name}.` :
            relationshipSelection.kind === 'dinner' ? `Choose where to have dinner with ${contact.name}.` :
            relationshipSelection.kind === 'movie' ? `Choose a film to watch with ${contact.name}. Prices cover two tickets.` :
            relationshipSelection.kind === 'commitment' ? `Talk openly with ${contact.name} about your expectations for this relationship.` :
            `Choose how you’d like to reach out to ${contact.name}.`;
          const showsBalance = relationshipSelection.kind === 'first-date' || relationshipSelection.kind === 'date' ||
            relationshipSelection.kind === 'dinner' || relationshipSelection.kind === 'movie';
          return <DetailDialog title={dialog.title}
            description={dialogPrompt} mode="selection" eventCategory={isLoveDialog ? 'Love' : 'Relationships'}
            titleIcon={<Icon name={dialogIcon} />} onDismiss={() => setRelationshipSelection(undefined)}
            identity={<div className="detail-identity gift-identity">
              <Portrait appearance={contact.appearance} age={contact.age} gender={contact.gender} focusFace label={`Portrait of ${contact.name}`} />
              <div><strong>{contact.name}</strong><p>{contactRole(contact, life)}</p></div>
            </div>}>
            {showsBalance && <div className="dating-dialog-summary">
              <Rows items={[{ label: 'Your Balance', value: money(character.bank) }]} />
            </div>}
            <div className="event-options">
              {dialog.options.map((item) => {
                const priceMatch = showsBalance ? item.detail?.match(/\$[\d,]+(?:\.\d{2})?/)?.[0] : undefined;
                const buttonLabel = priceMatch && !item.label.includes(priceMatch) ? `${item.label} · ${priceMatch}` : item.label;
                return <div key={item.label}>
                  <Button icon={item.icon} kind="primary" disabled={busy || !!item.issue}
                    onClick={() => { setRelationshipSelection(undefined); void dispatch(item.action); }}>{buttonLabel}</Button>
                  {item.issue && <p className="healthcare-hint">{item.issue}</p>}
                </div>;
              })}
            </div>
          </DetailDialog>;
        })()}
        {activeCareConfirm && payment !== undefined && !life.pending && !life.notices.length && <DetailDialog title={activeCareConfirm.label}
          description={relationshipPaymentDescription(life, contact, activeCareConfirm.action)} mode="confirmation"
          eventCategory={activeCareConfirm.action.type === 'relationship-care' ? 'Relationships' : 'Family'}
          titleIcon={<Icon name={activeCareConfirm.icon} />} onDismiss={() => setCareConfirm(undefined)}
          identity={<div className="detail-identity gift-identity">
            <Portrait appearance={contact.appearance} age={contact.age} gender={contact.gender} focusFace label={`Portrait of ${contact.name}`} />
            <div><strong>{contact.name}</strong><p>{contactRole(contact, life)}</p></div>
          </div>}>
          <Rows items={[{ label: 'Cost', value: money(payment) }, { label: 'Your Balance', value: money(character.bank) }]} />
          <div className="event-options">
            <Button icon={activeCareConfirm.icon} kind="primary" disabled={busy || character.bank < payment}
              onClick={() => { setCareConfirm(undefined); void dispatch(activeCareConfirm.action); }}>Confirm</Button>
          </div>
        </DetailDialog>}
        {activeLoveConfirm && !life.pending && !life.notices.length && (() => {
          const { action, label, icon } = activeLoveConfirm;
          const isWedding = action.type === 'wedding';
          const isDivorce = action.type === 'romance' && action.action === 'divorce';
          const isBreakup = action.type === 'romance' && action.action === 'breakup';
          const isPropose = action.type === 'romance' && action.action === 'propose';
          const weddingFee = isWedding ? weddingPlans[action.plan].cost : 0;
          const registrationFee = isWedding ? policies.family.marriageFee : 0;
          const totalWeddingCost = isWedding ? weddingCost(life, action.plan) : 0;
          const divorceFee = isDivorce ? policies.family.divorceFee : 0;
          const prompt = isWedding ? `Confirm your ${weddingPlans[action.plan].label.toLowerCase()} with ${contact.name}.` :
            isPropose ? `Ask ${contact.name} to marry you? They may accept or decide they need more time.` :
            isDivorce ? `File for divorce from ${contact.name}? Joint savings and dependent care arrangements will be finalized.` :
            isBreakup ? `End your relationship with ${contact.name}? Your shared history will remain in Relationship History.` :
            `Sit down with ${contact.name} to talk honestly about what you both want for the future.`;
          const currentRomance = romanceFor(life, contact.id);
          const rows = isWedding ? [
            { label: 'Ceremony', value: money(weddingFee) },
            ...(registrationFee > 0 ? [{ label: 'Marriage registration', value: money(registrationFee) }] : []),
            { label: 'Total Cost', value: money(totalWeddingCost) },
            { label: 'Your Balance', value: money(character.bank) },
          ] : isDivorce ? [
            { label: 'Divorce filing fee', value: divorceFee > 0 ? money(divorceFee) : 'Free' },
            { label: 'Prenup', value: currentRomance?.prenup?.signed ? 'Signed (assets protected)' : 'None (assets at risk)' },
            { label: 'Your Balance', value: money(character.bank) },
          ] : [];
          const confirmLabel = isWedding ? (askPrenup ? 'Get Married (With Prenup)' : 'Get Married') : isPropose ? 'Propose Marriage' :
            isDivorce ? 'Confirm Divorce' : isBreakup ? 'End Relationship' : 'Discuss the Future';
          return <DetailDialog title={isWedding ? label : isDivorce ? 'Divorce' : isBreakup ? 'Break Up' : label}
            description={prompt} mode="confirmation"
            eventCategory="Love" titleIcon={<Icon name={icon} />} onDismiss={() => { setAskPrenup(false); setLoveConfirm(undefined); }}
            identity={<div className="detail-identity gift-identity">
              <Portrait appearance={contact.appearance} age={contact.age} gender={contact.gender} focusFace label={`Portrait of ${contact.name}`} />
              <div><strong>{contact.name}</strong><p>{contactRole(contact, life)}</p></div>
            </div>}>
            {rows.length > 0 && <div className="dating-dialog-summary"><Rows items={rows} /></div>}
            {isWedding && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, margin: '8px 0 4px', cursor: 'pointer' }}>
                <input type="checkbox" checked={askPrenup} onChange={(e) => setAskPrenup(e.target.checked)} />
                <span>Require a Prenuptial Agreement (protects premarital assets)</span>
              </label>
            )}
            <div className="vehicle-confirm-actions">
              <Button icon={icon} kind={isBreakup || isDivorce ? 'danger' : 'primary'} disabled={busy} onClick={() => {
                const dispatchedAction = isWedding && askPrenup ? { ...action, requirePrenup: true } : action;
                setAskPrenup(false);
                setLoveConfirm(undefined);
                void dispatch(dispatchedAction);
              }}>{confirmLabel}</Button>
            </div>
          </DetailDialog>;
        })()}
        {giftShop?.person === contact.id && <GiftPicker life={life} person={contact} round={giftShop.round} busy={busy}
          onCancel={() => setGiftShop(undefined)} onGive={(gift) => {
            setGiftShop(undefined);
            void dispatch({ type: 'give-gift', person: contact.id, gift });
          }} />}
        {showingProfile && <DetailDialog title="More Details"
          description={`See what you know about ${contact.name}, including their background and interests.`} mode="details" eventCategory="Relationships" titleIcon={<Icon name="relationships" />} onDismiss={() => go(base, profileDetail, true)}>
          <div className="detail-identity contact-profile-identity"><Portrait appearance={contact.appearance} age={contact.age} gender={contact.gender}
            headOnly label={`Portrait of ${contact.name}`} />
            <div><strong>{contact.name}</strong><p>{contactRole(contact, life)}</p></div>
          </div>
          <Rows items={contactProfileRows(life, contact)} />
          <Rows items={knownRecreationPreferences(life, contact).map(({ id, topic, label }) => ({ label: topic ?? id, value: label }))} />
          <NpcLegalPanel life={life} person={contact.id} controls={false} />
          {showPets && <MenuRow icon="pet" title="Pets" chevron onClick={openPets} />}
          <section className="detail-bond"><h3>Your bond</h3>
            {contactBondRows(contact).map((row) => <PageMeter key={row.label} {...row} />)}
          </section>
          {!!overview?.concerns.length && <section className="detail-bond"><h3>Relationship Concerns</h3><Rows items={overview.concerns} /></section>}
          {!!overview?.milestones.length && <section className="detail-bond"><h3>Relationship Milestones</h3><Rows items={overview.milestones} /></section>}
          {memories.length > 0 && <section className="detail-bond"><h3>Shared history</h3>
            <Rows items={memories.map(({ year, text }, index) => ({ key: String(index), label: String(year), value: text }))} />
          </section>}
        </DetailDialog>}
      </>;
    }
    case 'assets':
      return <AssetsPage life={life} go={go} />;
    case 'properties':
      return <FlatDirectory label="Properties menu">
        <MenuRow icon="car" title="Vehicles" detail="Manage your owned vehicles." chevron onClick={() => go('vehicles')} />
        <MenuRow icon="home" title="Housing" detail="Manage your homes and residence." chevron onClick={() => go('housing')} />
      </FlatDirectory>;
    case 'housing':
      return <>
        <OwnedInventory life={life} page="housing" hideRecords go={go} />
        <CurrentResidenceGroup life={life} />
        <PageGroup title="Moving Out">{housingControls(life).map((item) => <MenuRow key={item.label} icon={item.icon}
          title={item.label} detail={item.issue ?? item.detail} disabled={busy || !!item.issue}
          onClick={() => void dispatch(item.action)} />)}</PageGroup>
        <PageGroup title="Records">
          <MenuRow icon="history" title="View Ownership History" chevron onClick={() => go('asset-records', 'housing')} />
        </PageGroup>
      </>;
    case 'shopping':
      return <FlatDirectory label="Shopping menu">
        <MenuRow icon="car" title="Cars" detail="Browse cars for sale." chevron onClick={() => go('shop-category', 'cars')} />
        <MenuRow icon="motorcycle" title="Motorcycles" detail="Browse motorcycles for sale." chevron onClick={() => go('shop-category', 'motorcycles')} />
        <MenuRow icon="home" title="Real Estate" detail="Shop for houses and properties." chevron onClick={() => go('shop-category', 'houses')} />
      </FlatDirectory>;
    case 'vehicle-shopping':
      return <FlatDirectory label="Vehicle shopping menu">
        <MenuRow icon="car" title="Car Dealership" detail="Browse cars for sale." chevron onClick={() => go('shop-category', 'cars')} />
        <MenuRow icon="motorcycle" title="Motorcycles" detail="Browse motorcycles for sale." chevron onClick={() => go('shop-category', 'motorcycles')} />
      </FlatDirectory>;
    case 'shop-category': {
      const kind = shoppingCategory(detail);
      if (!kind) return <p className="play-empty">This catalog is unavailable.</p>;
      return <ShopCatalogPage key={kind} life={life} kind={kind} go={go} />;
    }
    case 'shop-item': {
      const listing = assetById.get(detail ?? '');
      if (!listing || listing.legacy) return <p className="play-empty">This listing is unavailable.</p>;
      return <ShopCatalogPage key={`${listing.kind}:${listing.id}`} life={life} kind={listing.kind} initialItemId={listing.id} go={go} />;
    }
    case 'owned-assets': case 'vehicles': case 'asset-records':
      return <OwnedInventory life={life} page={page} origin={detail} go={go} />;
    case 'owned-detail':
      return <OwnedDetail key={detail} life={life} id={detail?.split('~')[0]} />;
    case 'finances':
      return <Finances life={life} go={go} />;
    case 'transactions':
      return <Finances key="transactions" life={life} go={go} historyOnly />;
    case 'banking': case 'loans': case 'retirement': case 'investments': case 'fund':
      return <WealthPage key={`${page}-${detail ?? ''}`} page={page} detail={detail} life={life} go={go} />;
    case 'activities':
      if (incarcerated) return <FlatDirectory label="Activities in custody">
        <MenuRow title="Prison" icon="court" chevron onClick={() => go('prison')} />
        <MenuRow title="Justice" icon="files" chevron onClick={() => go('justice')} />
      </FlatDirectory>;
      return <ActivitiesDirectory life={life} mature={mature} go={go} />;
    case 'vacation': case 'passport': case 'domestic-vacation': case 'international-vacation': case 'vacation-destination': case 'travel-history':
      return <VacationPage key={`${page}:${detail ?? ''}`} life={life} page={page} detail={detail} go={go} />;
    case 'emigrate': case 'move-abroad': case 'immigration-applications': case 'residency': case 'citizenship': case 'migration-history':
      return <MigrationPage key={`${page}:${detail ?? ''}`} life={life} page={page} detail={detail} go={go} />;
    case 'identity':
      return <IdentityPage life={life} />;
    case 'love': {
      if (!canOpenLoveLife) return <CatalogProfile life={life} label="Love" title="Love & Dating" icon="rose"
        detail={`Unlocks at age 18 (${18 - character.age} ${18 - character.age === 1 ? 'year' : 'years'} remaining)`}
        category="Love" description="Dating apps, blind dates, casual encounters, and romantic milestones unlock at age 18."
        details={<Rows items={[{ label: 'Current age', value: character.age }, { label: 'Unlock age', value: 18 }]} />} />;
      const issue = intimacyIssue(life, { encounter: 'threesome' });
      return <>
        <PageGroup title="Discover">{datingControls(life).map(activityRow)}</PageGroup>
        <PageGroup title="Casual Encounters">{activityRow(hookupControl(life))}
          <MenuRow icon="classroom" title="Threesome" detail={issue ?? 'Invite two adults'}
            disabled={busy || !!issue} opensDialog onClick={() => setLovePopup('threesome')} />
          {mature && <MenuRow icon="fire" title="Friends with Benefits (21+)"
            detail={character.age < 21 ? 'Unlocks at age 21' : `${activeFwbList(life).length} active · FWB & boundaries`}
            chevron onClick={() => go('adult-hub')} />}
        </PageGroup>
        <PageGroup title="Your Love Life">
          <MenuRow icon="loveLetter" title="My Love Life" detail="See your matches and partners" chevron onClick={() => go('love-life', 'love')} />
          <MenuRow icon="history" title="Relationship History" detail="Review current and past relationships" chevron onClick={() => go('relationship-history', 'love-direct')} />
          <MenuRow icon="medical" title="Reproductive Care" detail="Review screening, treatment, and prevention"
            chevron onClick={() => go('reproductive-care')} />
        </PageGroup>
        {datingDialog}
        {lovePopup === 'threesome' && !life.pending && !life.notices.length &&
          <ThreesomeDialog life={life} onClose={() => setLovePopup(undefined)} />}
        {(lovePopup === 'date' || lovePopup === 'hookup') && !life.pending && !life.notices.length &&
          <LoveSearchDialog key={lovePopup} kind={lovePopup} life={life} onClose={() => setLovePopup(undefined)} />}
      </>;
    }
    case 'threesome':
      if (!canOpenLoveLife) return <CatalogProfile life={life} label="Casual Encounters" title="Casual Encounters" icon="classroom"
        detail={`Unlocks at age 18`} category="Love" description="Adult casual encounters become available at age 18."
        details={<Rows items={[{ label: 'Current age', value: character.age }, { label: 'Unlock age', value: 18 }]} />} />;
      return <GroupEncounter life={life} />;
    case 'mind-body':
      return <MindAndBodyPage life={life} go={go} fromStatistics={detail === 'statistics'} />;
    case 'nightlife':
      return <NightlifePage life={life} go={go} />;
    case 'salon-spa':
      return <SalonSpaPage life={life} />;
    case 'gym':
      return <GymPage life={life} />;
    case 'diet':
      return <FlatDirectory label="Diet options"><LifestyleRows items={dietControls(life)} life={life} confirm /></FlatDirectory>;
    case 'doctor':
      return <DoctorsPage key={detail} life={life} detail={detail} go={go} />;
    case 'medical-records':
      return <MedicalRecordsPage life={life} />;
    case 'reproductive-care':
      if (!canOpenLoveLife && !life.social.pregnancies?.some(({ mother }) => mother === playerPatient)) {
        return <CatalogProfile life={life} label="Reproductive Care" title="Reproductive Care" icon="medical"
          detail="Unlocks at age 18" category="Health" description="Screening, contraception, and reproductive health services open at age 18."
          details={<Rows items={[{ label: 'Current age', value: character.age }, { label: 'Unlock age', value: 18 }]} />} />;
      }
      return <ReproductiveCarePage life={life} />;
    case 'fertility':
      return <FertilityPage life={life} />;
    case 'accessories':
      if (detail === 'outfit') return <StyleCarePage life={life} screen="wardrobe" go={go} />;
      if (prescriptionAccessoryRoute(detail)) return <AccessoryEditor key={detail} life={life} field={eyewearField} go={go} />;
      return <AccessoriesDirectory life={life} go={go} />;
    case 'style-care':
      return <StyleCarePage key={detail} life={life} screen={styleScreen(detail)} go={go} />;
    case 'adoption':
      return <AdoptionPage life={life} />;
    case 'plastic-surgery':
      return <SurgeryPage life={life} go={go} />;
    case 'appearance':
      return <AppearancePage life={life} back={() => go('activities')} />;
    case 'statistics': {
      const wellbeing = lifestyleFacts(life);
      const healthcare = healthcareFacts(life);
      const visibleAttributes = profileAttributes.filter(({ id }) => typeof character.attributes[id] === 'number');
      return <>
        <CatalogProfile life={life} label="Character statistics" title={characterName(character)} icon="stats"
          detail="Attributes and background" category="Life Event" description="Review your attributes, traits, and family background."
          details={<Rows items={[
            ...stats.map((stat) => ({ label: statLabels[stat], value: `${character.attributes[stat]}%` })),
            { label: 'Personality', value: character.personality },
            { label: 'Natural talent', value: character.talent ? talentLabels[character.talent] : 'None' },
            { label: 'Family background', value: backgroundLabels[character.background] },
          ]} />} />
        {visibleAttributes.length > 0 && <PageGroup title="Attributes">
          <div className="prof-attrs">
            {visibleAttributes.map(({ id, icon }) => {
              const value = Math.max(0, Math.min(100, character.attributes[id]));
              return <div className={`prof-attr-row prof-attr--${id}`} key={id}>
                <span className="prof-attr-icon" aria-hidden="true"><Icon name={icon} /></span>
                <span className="prof-attr-name">{statLabels[id]}</span>
                <progress aria-label={statLabels[id]} max={100} value={value} />
                <span className="prof-attr-val">{value}%</span>
              </div>;
            })}
          </div>
        </PageGroup>}
        <FlatDirectory label="Personal development">
          <MenuRow icon="study" title="My Skills" chevron onClick={() => go('skills')} />
          <MenuRow icon="health" title="Mind & Body" onClick={() => go('mind-body', 'statistics')} />
        </FlatDirectory>
        {!!wellbeing.length && <CatalogProfile life={life} label="Wellbeing statistics" title="Wellbeing" icon="fitness"
          category="Mind & Body" description="Review your conditioning, sleep, and nutrition." details={<Rows items={wellbeing} />} />}
        {!!healthcare.length && <CatalogProfile life={life} label="Healthcare statistics" title="Healthcare" icon="medical"
          category="Healthcare" description="Review your current health and care information." details={<Rows items={healthcare} />} />}
      </>;
    }
    case 'skills': case 'skill-training': {
      const category = page === 'skill-training' ? skillCategory(detail) : undefined;
      return <>
        <PageGroup title="Training this year"><Rows items={[{ label: 'Sessions', value: annualTrainingSummary(life) }]} /></PageGroup>
        {!category && life.skills.hobbies.length > 0 && <PageGroup title="My Hobbies">{life.skills.hobbies.map((id) =>
          <MenuRow key={id} icon={skills[id].icon} title={skills[id].name} onClick={() => go('skill', id)} />)}</PageGroup>}
        {skillGroups(life, category).map(({ label, rows }) => <PageGroup key={label} title={label}>
          {rows.map((row) => {
            const matched = talentMatchesSkill(character.talent, row.id);
            const detailText = matched ? (row.detail ? `${row.detail} · Talent boost` : 'Talent boost (+40% growth)') : row.detail;
            return <MenuRow key={row.id} icon={row.icon} title={row.name} detail={detailText}
              onClick={() => go('skill', category ? `${row.id}~${category}` : row.id)}>
              <PageMeter label="Proficiency" value={row.proficiency} />
            </MenuRow>;
          })}
        </PageGroup>)}
      </>;
    }
    case 'skill': {
      const id = detail?.split('~')[0];
      if (!isSkillId(id)) return <p className="play-empty">This skill is unavailable.</p>;
      const details = skillDetails(life, id);
      const skill = skills[id];
      const [best, ...records] = details.achievements;
      return <>
        <CatalogProfile key={id} life={life} label="Skill profile" title={skill.name} detail={details.tier} icon={skill.icon}
          popupTitle={`${skill.name} Skill Profile`} category="Skills" description={`Review your progress in ${skill.name}.`}
          details={<>
            <PageMeter label="Proficiency" value={details.proficiency} />
            <Rows items={best ? [...details.rows, best] : details.rows} />
          </>}>
          <PageMeter label="Proficiency" value={details.proficiency} />
        </CatalogProfile>
        <FlatDirectory label="Skill activities">{details.controls.map(activityRow)}{activityRow(details.hobby)}</FlatDirectory>
        {records.length > 0 && <details className="catalog-history">
          <summary>Skill Records</summary>
          <Rows items={records} />
        </details>}
      </>;
    }
    case 'world': {
      const overview = worldOverview(life);
      const countriesLivedIn = Object.keys(life.international?.archivedWorlds ?? {}).filter(isCountryId);
      return <>
        <CatalogProfile life={life} label="Current country profile" title={character.country} icon="world"
          detail={character.city} category="World" description="Review your country’s economy and public services."
          details={<>
            <Rows items={overview.countryRows} />
            <section className="detail-bond"><h3>Economic Indicators</h3><Rows items={overview.economyRows} /></section>
            <section className="detail-bond"><h3>Public Services</h3><Rows items={overview.communityRows} /></section>
          </>} />
        <FlatDirectory label="World reports">
          {worldReports.map((item) => <MenuRow key={item.id} icon={item.icon} title={item.label} onClick={() => go(`world-${item.id}`)} />)}
          <MenuRow icon="world" title="National Policies" detail="Rules and public services in your country" chevron onClick={() => go('national-policies')} />
          <MenuRow icon="vacation" title="Vacation" detail="Browse domestic and international destinations" chevron onClick={() => go('vacation', 'world')} />
        </FlatDirectory>
        {countriesLivedIn.length > 0 && <PageGroup title="Previous Countries">
          {countriesLivedIn.map((id) => <MenuRow key={id} icon="world" title={countries[id].name} chevron onClick={() => go('world-country', id)} />)}
        </PageGroup>}
      </>;
    }
    case 'world-country': {
      if (!isCountryId(detail)) return <p className="play-empty">This market has not been archived.</p>;
      const archived = life.international?.archivedWorlds[detail];
      if (!archived) return <p className="play-empty">This market has not been archived.</p>;
      const view = { ...life, world: archived };
      const overview = worldOverview(view);
      return <>
        <CatalogProfile key={detail} life={life} label="Archived country profile" title={countries[detail].name} icon="world"
          category="World" description="Review the last recorded national economy while you lived in this country."
          details={<Rows items={overview.economyRows} />} />
        <PageGroup title="City Markets">{compareCities(view).map(({ city, detail: description }) => <MenuRow key={city} title={city} detail={description} icon="location" />)}</PageGroup>
        <PageGroup title="Recent Headlines">{currentNews(view).slice(0, 5).map(({ key, title, story }) =>
          <MenuRow key={key} title={title} detail={story} icon="news" />)}</PageGroup>
        <PageGroup title="Economic History"><Rows items={worldHistory(view).rows} /></PageGroup>
      </>;
    }
    case 'national-policies':
    case 'policy-tax':
    case 'policy-employment':
    case 'policy-pension':
      return <NationalPoliciesPage life={life} go={go} initialTopic={isCompactPolicyTopic(page) ? page : undefined} />;
    case 'policy-education':
    case 'policy-healthcare':
    case 'policy-family':
    case 'policy-legal':
      return <PageGroup title={character.country}><Rows items={nationalPolicyRows(character.city, page)} /></PageGroup>;
    case 'world-cities':
      return <PageGroup title={character.country}>{compareCities(life).map((item) => <MenuRow key={item.id} icon="location" title={item.city}
        detail={item.detail} onClick={() => go('world-city', item.id)} />)}</PageGroup>;
    case 'world-city': {
      const city = cityFromSlug(detail?.split('~')[0]);
      return city && countryOf(city) === countryOf(character.city) ? <WorldCity key={city} life={life} city={city} /> : <p className="play-empty">This city is unavailable.</p>;
    }
    case 'world-industries': {
      const sectors = industryReport(life);
      const activeSector = selectedIndustry ? sectors.find((item) => item.industry === selectedIndustry) : undefined;
      return <>
        <CatalogProfile
          life={life}
          label="Industry Report"
          title={`Industries · ${character.country}`}
          icon="stats"
          detail={`${sectors.length} active sectors · Tap any sector for details`}
          category="World"
          description={`Live demand, employment, and wage conditions across all ${sectors.length} industries in ${character.country}.`}
          details={<Rows items={[
            { label: 'Country', value: character.country },
            { label: 'Current year', value: life.year },
            { label: 'Industries tracked', value: sectors.length },
          ]} />}
        />
        <PageGroup title="Sector Performance">
          {sectors.map(({ industry, rows }) => {
            const state = life.world.industries[industry];
            return (
              <MenuRow
                key={industry}
                icon="harder"
                title={industry}
                detail={rows.slice(0, 2).map((r) => `${r.label}: ${r.value}`).join(' · ')}
                opensDialog
                onClick={() => setSelectedIndustry(industry)}
              >
                {state && <span className="biz-row-meters">
                  <PageMeter label="Demand" value={state.demand} tone="metric" />
                  <PageMeter label="Confidence" value={state.confidence} tone="metric" />
                </span>}
              </MenuRow>
            );
          })}
        </PageGroup>
        {activeSector && (
          <DetailDialog
            title={activeSector.industry}
            description={`Detailed industry conditions in ${character.country} (${life.year}).`}
            eventCategory="Economy"
            titleIcon={<Icon name="harder" />}
            mode="details"
            showCategory
            variant="activity"
            onDismiss={() => setSelectedIndustry(undefined)}
          >
            <Rows items={activeSector.rows} />
          </DetailDialog>
        )}
      </>;
    }
    case 'world-news': {
      const articles = currentNews(life);
      const selectedArticle = selectedNewsKey ? articles.find((item) => item.key === selectedNewsKey) : undefined;
      const thisYearCount = articles.filter(({ year }) => year === life.year).length;
      return <>
        <CatalogProfile
          life={life}
          label="World News"
          title={`${character.country} News Desk`}
          icon="news"
          detail={thisYearCount ? `${thisYearCount} ${thisYearCount === 1 ? 'headline' : 'headlines'} in ${life.year}` : `Quiet year in ${life.year} · ${articles.length} archived`}
          category="World"
          description={`Economic, social, and city-level headlines simulated across ${character.country}.`}
          details={<Rows items={[
            { label: 'Country', value: character.country },
            { label: 'Current year', value: life.year },
            { label: 'Headlines this year', value: thisYearCount },
            { label: 'Total archived stories', value: articles.length },
          ]} />}
        />
        {([['This Year', true], ['Earlier Headlines', false]] as const).map(([label, current]) => {
          const items = articles.filter(({ year }) => (year === life.year) === current);
          return items.length || current ? <PageGroup key={label} title={label}>
            {items.length ? items.map((article) => (
              <MenuRow
                key={article.key}
                icon="news"
                title={article.title}
                detail={`${article.area} · ${article.year}${article.active && article.year !== life.year ? ' · Ongoing' : ''}`}
                opensDialog
                onClick={() => setSelectedNewsKey(article.key)}
              />
            )) : (
              <MenuRow icon="news" title="Quiet News Cycle" detail={`No major national developments in ${life.year} yet.`} />
            )}
          </PageGroup> : null;
        })}
        {selectedArticle && (
          <DetailDialog
            title={selectedArticle.title}
            description={selectedArticle.story}
            eventCategory="World News"
            titleIcon={<Icon name="news" />}
            mode="details"
            showCategory
            variant="activity"
            onDismiss={() => setSelectedNewsKey(undefined)}
          >
            <Rows items={[
              { label: 'Region', value: selectedArticle.area },
              { label: 'Published', value: selectedArticle.year },
              { label: 'Status', value: selectedArticle.active ? 'Active / Ongoing' : 'Archived' },
            ]} />
          </DetailDialog>
        )}
      </>;
    }
    case 'world-history': {
      const history = worldHistory(life);
      return <>
        <PageGroup title="Consumer prices">
          <figure className="world-chart">
            <div className="world-chart-bars" role="img" aria-label={`Price index from ${history.chart[0]!.value} to ${history.chart.at(-1)!.value}`}>
              {history.chart.map(({ year, value, height }) => <span key={year} title={`${year} · ${value}`} style={{ height: `${height}%` }} />)}
            </div>
            <figcaption>{history.chart[0]!.year}–{history.chart.at(-1)!.year} · {history.chart[0]!.value} → {history.chart.at(-1)!.value}</figcaption>
          </figure>
        </PageGroup>
        <PageGroup title="Annual Records"><Rows items={history.rows} /></PageGroup>
      </>;
    }
    case 'menu':
      return <PageGroup title="This life">
        <MenuRow icon="save" title="Save Life" detail="Progress also saves after every action." onClick={() => void save()} disabled={busy} />
        <MenuRow icon="trophy" title="Achievements" onClick={() => go('achievements')} />
        <MenuRow icon="settings" title="Settings" onClick={() => go('settings')} />
        <MenuRow icon="home" title="Main Menu" onClick={home} />
      </PageGroup>;
    case 'settings':
      return <PageGroup title="Preferences"><div className="play-group-inset"><Settings /></div></PageGroup>;
    case 'achievements':
      return <PageGroup title="Milestones"><div className="play-group-inset"><Achievements /></div></PageGroup>;
    case 'legacy':
      return <LegacyPage life={life} go={go} />;
    case 'will':
      return <WillPage life={life} go={go} />;
    case 'business':
      return <BusinessPage life={life} go={go} />;
    case 'business-found':
      return <FoundBusinessPage life={life} go={go} />;
    case 'business-reports':
      return <BusinessReportsPage life={life} go={go} />;
    case 'business-history':
      return <BusinessHistoryPage life={life} go={go} />;
    case 'fame':
      return <FamePage life={life} />;
    case 'combat-career':
      return <CombatCareerPage life={life} go={go} />;
    case 'social-media':
      return <SocialMediaPage life={life} />;
    case 'politics':
      return <PoliticsPage life={life} />;
    case 'syndicate':
      return <SyndicatePage life={life} />;
    case 'service':
      return <ServicePage life={life} />;
    case 'luxury':
      return <LuxuryPage life={life} />;
    case 'royalty':
      return <RoyaltyPage life={life} />;
    case 'brand-empire':
      return <BrandEmpirePage life={life} />;
    case 'space':
      return <SpacePage life={life} />;
    case 'mogul':
      return <MogulPage life={life} />;
    case 'challenges':
      return <ChallengesPage life={life} />;
    case 'adult-hub':
      return <AdultHubPage life={life} go={go} />;
    case 'summary': {
      if (!character.causeOfDeath) return <CatalogProfile life={life} label="Life Summary" title="Life in Progress" icon="history"
        detail={`${characterName(character)} · Age ${character.age} in ${character.city}`}
        category="Life" description="Your full Life Summary and Generational Legacy succession options unlock after this life concludes."
        details={<Rows items={[{ label: 'Character', value: characterName(character) }, { label: 'Current age', value: character.age }, { label: 'Year', value: life.year }]} />} />;
      const turningPoints = journeyTurningPoints(life, 4);
      const employment = careerSummary(life);
      const assets = finalAssetRows(life);
      const milestones = familyMilestoneRows(life);
      const skills = finalSkillRows(life);
      const legacy = footballLegacy(life);
      return <>
        <RibbonBanner life={life} />
        <PageGroup title="Biography">
          <MenuRow icon="person" title={characterName(character)} detail={`${character.birthYear}–${life.year}`} />
          <Rows items={[
            { label: 'Age at death', value: character.age }, { label: 'Cause of death', value: character.causeOfDeath },
            { label: 'Education', value: educationStatus(life) }, { label: 'Final bank balance', value: money(character.bank) },
            ...familyTreeGroups(life).flatMap(({ people }) => people)
              .map((relative) => ({ key: relative.id, label: contactRole(relative, life), value: relative.name })),
          ]} />
        </PageGroup>
        <PageGroup title="Final Estate"><Rows items={estateRows(life)} /></PageGroup>
        {!!assets.length && <PageGroup title="Assets Owned"><Rows items={assets} /></PageGroup>}
        {employment.length > 0 && <PageGroup title="Career"><Rows items={employment} /></PageGroup>}
        {legacy && <FlatDirectory label="Football legacy">
          <MenuRow icon="trophy" title={legacy.rank} detail="Football legacy" chevron onClick={() => go('football-achievements', 'summary')} />
        </FlatDirectory>}
        {!!milestones.length && <PageGroup title="Family Milestones"><Rows items={milestones} /></PageGroup>}
        {!!skills.length && <PageGroup title="Skill Achievements"><Rows items={skills} /></PageGroup>}
        {!!lifestyleFacts(life).length && <PageGroup title="Lifestyle"><Rows items={lifestyleFacts(life)} /></PageGroup>}
        {!!healthcareFacts(life).length && <PageGroup title="Healthcare"><Rows items={healthcareFacts(life)} /></PageGroup>}
        {turningPoints.length > 0 && <PageGroup title="Turning points">
          {turningPoints.map((entry, index) => <MenuRow key={index} title={en.age(entry.age)} detail={entry.text} />)}
        </PageGroup>}
        <ContinueLegacySection life={life} openSlot={openSlot} />
        <PageGroup title="What next">
          <MenuRow icon="headstone" title="Visit Cemetery" detail="View memorials and collected Life Ribbons." chevron onClick={() => { useGame.getState().clearMessage(); window.location.hash = 'cemetery'; }} />
          <MenuRow icon="crown" title="Family Legacy" detail={`Generation ${legacyInfo(life).generation} · ${legacyInfo(life).familyName} dynasty`} chevron onClick={() => go('legacy')} />
          <MenuRow icon="life" title="Review Life Story" onClick={() => go('journal')} />
          <MenuRow icon="new" title="Start a New Life" onClick={newLife} />
          <MenuRow icon="home" title="Main Menu" onClick={home} />
        </PageGroup>
      </>;
    }
  }
}
