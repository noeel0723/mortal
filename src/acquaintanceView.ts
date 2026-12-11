import { institutionById, programById, schoolCampusById, schoolCohortId } from './data/academics.ts';
import { employerById } from './data/employers.ts';
import { clubs } from './data/localSocial.ts';
import { schoolClub, schoolClubIds } from './data/schoolClubs.ts';
import { educationLabels } from './data/veyra.ts';
import { allCities, cityIdFor, countries } from './data/geography.ts';
import type { CountryId } from './data/geography.ts';
import { venueById, venueFor } from './data/localVenues.ts';
import { hasMetPlayer, neighborhoodSite } from './engine/introductions.ts';
import { nightlife } from './engine/nightlife.ts';
import { allContacts, npcProfile } from './engine/npcs.ts';
import { isSchoolStage } from './engine/school.ts';
import type { City, Contact, Life, SchoolContact, SchoolStage } from './engine/types.ts';
import { isWorkContact } from './engine/workplace.ts';

export const acquaintanceSources = {
  school: { title: 'School', icon: 'school' },
  university: { title: 'University', icon: 'university' },
  work: { title: 'Work', icon: 'career' },
  neighborhood: { title: 'Neighborhood', icon: 'home' },
  community: { title: 'Community / Clubs', icon: 'art' },
  nightlife: { title: 'Nightlife', icon: 'nightlife' },
  travel: { title: 'Travel', icon: 'vacation' },
  former: { title: 'Former Relationships', icon: 'brokenHeart' },
  other: { title: 'Other', icon: 'person' },
} as const;
export type AcquaintanceSource = keyof typeof acquaintanceSources;
export const acquaintanceSource = (id?: string): AcquaintanceSource | undefined =>
  id && Object.hasOwn(acquaintanceSources, id) ? id as AcquaintanceSource : undefined;

type Period = { startedYear: number; endedYear?: number };
type Origin = { source: AcquaintanceSource; id: string; title: string; detail?: string; country?: CountryId };
export type AcquaintanceGroup = Origin & { people: Contact[] };

const citySlug = cityIdFor;
const savedCity = (value?: string) => allCities.find((city) => city === value || citySlug(city) === value);
const groupId = (...parts: string[]) => parts.map(encodeURIComponent).join(':');
const displayPeriod = ({ startedYear, endedYear }: Period) =>
  endedYear === startedYear ? String(startedYear) : `${startedYear}–${endedYear ?? 'present'}`;
function periodList(periods: Period[]) {
  return [...new Set(periods.sort((a, b) => a.startedYear - b.startedYear).map(displayPeriod))].join(', ');
}

function schoolOrigin(life: Life, person: SchoolContact, level: SchoolStage): Origin {
  const meeting = npcProfile(life, person).firstMeeting;
  const place = meeting?.place;
  const cohort = person.cohortId ?? (place?.kind === 'academic' ? place.enrollmentId : `school-${level}`);
  const active = life.academic.enrollment;
  const visits = life.academic.history.filter((entry) => entry.level === level);
  const recorded = [...visits, ...(active?.level === level ? [active] : [])];
  const campus = [...schoolCampusById.values()].find(({ code, name }) =>
    cohort === schoolCohortId(level, code) || meeting?.source === `At ${name}`);
  // The original class IDs identify a stage. Only the public-school records can identify its campus.
  const publicVisits = recorded.filter((entry) => entry.institutionId.startsWith('public-') &&
    ('id' in entry ? entry.id === cohort : !entry.enrollmentId || entry.enrollmentId === cohort));
  const matchingVisits = meeting ? publicVisits.filter((entry) => entry.startedYear <= meeting.year &&
    (!('endedYear' in entry) || entry.endedYear >= meeting.year)) : publicVisits;
  const possible = [...new Set(matchingVisits.map((entry) => entry.institutionId))];
  const institutionId = (place?.kind === 'academic' ? place.institutionId : undefined) ?? campus?.id ??
    (cohort === `school-${level}` && possible.length === 1 ? possible[0] : undefined);
  const institution = institutionId ? schoolCampusById.get(institutionId) : undefined;
  const current = !!institution && active?.level === level && active.institutionId === institution.id && active.id === cohort;
  const periods = institution ? visits.filter((entry) => entry.institutionId === institution.id &&
    (!entry.enrollmentId || entry.enrollmentId === cohort)) : [];
  const dates = periodList([...periods, ...(current && active ? [active] : [])]);
  const stage = level === 'high' ? 'High School' : educationLabels[level];
  return { source: 'school', id: groupId(level, institution?.id ?? 'unknown', cohort),
    title: `${stage} — ${institution?.name ?? 'Campus not recorded'}`,
    detail: institution ? `${current ? 'Current' : 'Former'} · ${dates || 'Enrollment dates unavailable'}` : 'Enrollment dates unavailable' };
}

function higherOrigin(life: Life, person: SchoolContact): Origin {
  const meeting = npcProfile(life, person).firstMeeting;
  const place = meeting?.place;
  const cohort = person.cohortId ?? (place?.kind === 'academic' ? place.enrollmentId : undefined);
  const active = life.academic.enrollment;
  const current = active && active.id === cohort && active.level === person.stage ? active : undefined;
  const completed = cohort ? life.academic.history.findLast(({ enrollmentId, level }) => enrollmentId === cohort && level === person.stage) : undefined;
  const application = cohort ? life.academic.applications.find(({ id }) => id === cohort) : undefined;
  const [, encodedProgram, encodedYear] = /^(.*)-(\d{4})$/.exec(cohort ?? '') ?? [];
  const legacyProgram = encodedProgram ? programById.get(encodedProgram) : undefined;
  const programId = current?.programId ?? completed?.programId ?? application?.programId ?? legacyProgram?.id;
  const program = programId ? programById.get(programId) : undefined;
  const namedInstitution = [...institutionById.values()].find(({ name }) => meeting?.source === `At ${name}`);
  const institutionId = program?.institutionId ?? (place?.kind === 'academic' ? place.institutionId : undefined) ?? namedInstitution?.id;
  const institution = institutionId ? institutionById.get(institutionId) : undefined;
  const applied = application?.year ?? (legacyProgram && encodedYear ? Number(encodedYear) : undefined);
  const history = life.academic.history.filter((entry) => !entry.enrollmentId && entry.level === person.stage &&
    entry.programId === program?.id && entry.institutionId === institutionId);
  const nextApplication = applied === undefined ? undefined : life.academic.applications
    .filter((entry) => entry.programId === programId && entry.result === 'enrolled' && entry.year > applied)
    .sort((a, b) => a.year - b.year)[0];
  const candidates = history.filter(({ startedYear }) => meeting ? startedYear === meeting.year :
    applied !== undefined && startedYear >= applied && (!nextApplication || startedYear < nextApplication.year));
  const period = current ?? completed ?? (candidates.length === 1 ? candidates[0] : undefined);
  const track = person.stage === 'undergraduate' ? 'Undergraduate' : person.stage === 'vocational' ? 'Vocational' :
    person.stage === 'equivalency' ? 'Equivalency' : program?.track === 'professional' ? 'Professional School' : 'Graduate';
  return { source: 'university', id: groupId(person.stage, institutionId ?? 'unknown', cohort ?? 'unknown'),
    title: `${institution?.name ?? 'Institution not recorded'} — ${program?.title ?? 'Program not recorded'}`,
    detail: [track, current ? 'Current' : period ? 'Former' : '', period ? displayPeriod(period) : 'Enrollment dates unavailable'].filter(Boolean).join(' · ') };
}

function neighborhoodOrigin(life: Life, person: Contact) {
  const meeting = npcProfile(life, person).firstMeeting;
  if (meeting?.place?.kind === 'neighborhood') return meeting.place;
  const site = /^npc-venue-neighborhood-(.+)-\d+-\d+$/.exec(person.id)?.[1];
  const city = site ? allCities.find((entry) => site.startsWith(`${citySlug(entry)}-`)) :
    savedCity(/^In my neighborhood in (.+)$/i.exec(meeting?.source ?? '')?.[1]);
  if (site || /^npc-meet-neighborhood-\d+$/.test(person.id) ||
    /^(?:in my neighborhood|at our neighborhood gathering)$/i.test(meeting?.source ?? '') || city) return { city, site };
  return undefined;
}

function schoolClubOrigin(life: Life, person: Contact, source: string): Origin | undefined {
  const generated = /^npc-school-(club|adviser)-/.test(person.id);
  const activity = schoolClubIds.find((id) => {
    const name = schoolClub(id).name.toLowerCase();
    return source === `at school in ${name}` || source === `at university in ${name}` || source === `as my adviser for ${name}`;
  });
  if (!generated && !activity) return undefined;
  // Classmates who joined a club later keep their original classroom introduction.
  const history = life.academic.clubHistory ?? [];
  const references = history.filter((entry) =>
    (!activity || entry.club === activity) && (entry.adviser === person.id || entry.members.includes(person.id)));
  const identity = ({ club, enrollmentId, institutionId }: typeof references[number]) => groupId(club, institutionId, enrollmentId);
  const encoded = references.filter(({ club, institutionId, enrollmentId }) => {
    const key = `${enrollmentId}-${institutionId}-${club}`.toLowerCase().replaceAll(/[^a-z0-9-]/g, '-');
    const adviser = `npc-school-adviser-${key}`;
    const peer = `npc-school-club-${key}-`;
    return person.id === adviser || (person.id.startsWith(`${adviser}-`) && /^\d+$/.test(person.id.slice(adviser.length + 1))) ||
      (person.id.startsWith(peer) && /^\d+$/.test(person.id.slice(peer.length)));
  });
  const candidates = encoded.length ? encoded : references;
  const link = new Set(candidates.map(identity)).size === 1 ? candidates[0] : undefined;
  const club = link?.club ?? activity ?? ('stage' in person ? person.clubAdviser : undefined);
  const name = club ? schoolClub(club).name : 'Extracurricular Activities';
  if (!link) return { source: 'community', id: groupId('school-club', club ?? 'unknown', 'unknown'),
    title: name, detail: 'Extracurricular · Institution not recorded' };
  const school = schoolCampusById.get(link.institutionId);
  const university = institutionById.get(link.institutionId);
  const dates = periodList(history.filter((entry) => identity(entry) === identity(link)).flatMap(({ startedYear, ended }) =>
    startedYear === undefined ? [] : [{ startedYear, endedYear: ended?.year }]));
  const setting = school ? 'School extracurricular' : university ? 'University activity' : 'Extracurricular';
  const level = school ? /^school-(primary|secondary|high)(?:-|$)/.exec(link.enrollmentId)?.[1] : undefined;
  const program = university ? programById.get(link.enrollmentId.replace(/-\d{4}$/, '')) : undefined;
  return { source: 'community', id: groupId('school-club', link.club, link.institutionId, link.enrollmentId),
    title: `${name} — ${school?.name ?? university?.name ?? 'Institution not recorded'}`,
    detail: [setting, isSchoolStage(level) ? educationLabels[level] : program?.title, dates].filter(Boolean).join(' · ') };
}

function communityOrigin(life: Life, person: Contact, source: string): Origin | undefined {
  const meeting = npcProfile(life, person).firstMeeting;
  for (const [id, club] of Object.entries(clubs)) {
    const city = allCities.find((entry) => person.id.startsWith(`npc-venue-club-${citySlug(entry)}-${id}-`));
    if (!city && source !== `at the ${club.name.toLowerCase()}`) continue;
    const memberships = Object.values(life.social.local?.memberships ?? {}).filter(({ city: location, club: key, members, joined }) =>
      key === id && (!city || city === location) && (!meeting || joined <= meeting.year) && members.includes(person.id));
    const origins = [...new Set(memberships.map(({ city }) => city))];
    const location = city ?? (origins.length === 1 ? origins[0] : undefined);
    return { source: 'community', id: groupId('public-club', id, location ?? 'unknown'),
      title: location ? `${club.name} — ${location}` : club.name,
      detail: location ? venueFor(location, 'community').name : 'Public community club · City not recorded' };
  }
  const readingCity = allCities.find((city) => person.id.startsWith(`npc-venue-reading-${citySlug(city)}-`));
  if (readingCity || /^(?:npc-meet-)?library-\d{4}$/.test(person.id) || source === 'at the library' || meeting?.place?.kind === 'library') {
    const city = readingCity ?? (meeting?.place?.kind === 'library' ? meeting.place.city : undefined);
    return { source: 'community', id: groupId('library', city ?? 'unknown'), title: city ? `Library — ${city}` : 'Library',
      detail: city ? venueFor(city, 'library').name : 'City not recorded' };
  }
  if (meeting?.place?.kind === 'community') {
    const { city, venueId } = meeting.place;
    return { source: 'community', id: groupId('community-meeting', venueId ?? city), title: `Community & Hobby Groups — ${city}`,
      detail: venueId ? venueById.get(venueId)?.name : undefined };
  }
  return /^npc-meet-hobbies-\d{4}$/.test(person.id) || /^(?:at|through) (?:a |the )?(?:hobby group|community (?:club|group|event))$/.test(source) ?
    { source: 'community', id: 'community-meeting', title: 'Community & Hobby Groups', detail: 'Specific venue not recorded' } : undefined;
}

export function nightlifeOutingLabel(life: Life, person: Contact) {
  const meeting = npcProfile(life, person).firstMeeting;
  const source = meeting?.source;
  if (source === 'At an afterparty') return nightlife.afterparty.title;
  const id = /^npc-nightlife-\d+-(bar|club|house-party)-[12]$/.exec(person.id)?.[1];
  const label = id === 'bar' ? 'Bar' : id === 'club' ? nightlife.club.title : id === 'house-party' ? nightlife['house-party'].title : undefined;
  const place = meeting?.place;
  const venue = place?.kind === 'nightlife' && place.venueId ? venueById.get(place.venueId) : undefined;
  return venue ? [label, venue.name].filter(Boolean).join(' · ') : label;
}

export function acquaintanceOrigins(life: Life) {
  const sites = new Map<string, number>();
  const cityCounts = new Map<City, number>();
  for (const person of allContacts(life)) {
    if (!hasMetPlayer(life, person.id)) continue;
    const origin = neighborhoodOrigin(life, person);
    if (!origin?.city || !origin.site || sites.has(origin.site)) continue;
    const number = (cityCounts.get(origin.city) ?? 0) + 1;
    cityCounts.set(origin.city, number);
    sites.set(origin.site, number);
  }
  const home = neighborhoodSite(life);
  return (person: Contact): Origin => {
    const meeting = npcProfile(life, person).firstMeeting;
    if (meeting?.place?.kind === 'travel') {
      const { city, cityId, countryId } = meeting.place;
      return { source: 'travel', id: `${countryId}:${cityId}`, title: city, country: countryId, detail: countries[countryId].name };
    }
    const source = meeting?.source.toLowerCase() ?? '';
    const club = schoolClubOrigin(life, person, source);
    if (club) return club;
    if ('stage' in person) return isSchoolStage(person.stage) ? schoolOrigin(life, person, person.stage) : higherOrigin(life, person);
    if (isWorkContact(person)) {
      const current = life.career.current?.employerId === person.employerId ? life.career.current : undefined;
      const periods = life.career.history.filter(({ employerId }) => employerId === person.employerId);
      return { source: 'work', id: groupId(person.employerId), title: employerById.get(person.employerId)?.name ?? 'Employer not recorded',
        detail: `${current ? 'Current' : 'Former'} · ${periodList([...periods, ...(current ? [current] : [])]) || 'Employment dates unavailable'}` };
    }
    const cityFromSource = savedCity(/^At a nightlife outing in (.+)$/i.exec(meeting?.source ?? '')?.[1]);
    if (cityFromSource || source === 'at an afterparty' || source.startsWith('at a nightlife outing in ') ||
      meeting?.place?.kind === 'nightlife' || nightlifeOutingLabel(life, person)) {
      const city = meeting?.place?.kind === 'nightlife' ? meeting.place.city : cityFromSource;
      return { source: 'nightlife', id: groupId(city ?? 'unknown'), title: city ?? 'City not recorded' };
    }
    const neighborhood = neighborhoodOrigin(life, person);
    if (neighborhood) {
      const { city, site } = neighborhood;
      const number = site && sites.get(site);
      const location = city ?? 'City not recorded';
      return { source: 'neighborhood', id: groupId(city ?? 'unknown', site ?? 'unknown'),
        title: number ? `${location} — Neighborhood ${number}` : location,
        detail: site ? site === home ? 'Current neighborhood' : 'Former neighborhood' : 'Neighborhood not recorded' };
    }
    return communityOrigin(life, person, source) ?? { source: 'other', id: 'other', title: 'Other' };
  };
}
