import { footballClub } from './data/footballWorld.ts';
import { nationalFootballTeam } from './data/footballCompetitions.ts';
import { footballTitleCredit } from './engine/footballCompetitions.ts';
import { footballAchievementId } from './engine/footballEnrichmentTypes.ts';
import type { FootballAchievement } from './engine/footballEnrichmentTypes.ts';
import type { Life } from './engine/types.ts';
import { money } from './i18n/en.ts';

export function footballCareerHonors(life: Life) {
  const career = life.sports;
  if (!career) return [];
  return [...career.seasons.filter((season) => !season.basketball).flatMap((season) => {
    const contract = career.contracts.find((item) => item.sport === 'football' && item.start === season.contractStart);
    const club = contract && footballClub(contract.organization);
    if (!club) return [];
    let achievements = season.competitions?.achievements;
    if (!achievements && footballTitleCredit(season.football?.finish === 1, season.football?.appearances ?? 0)) {
      achievements = [{ id: footballAchievementId(season.year, club.id, 'league', 'champion'), competition: 'league', title: 'champion',
        organization: club.id, category: 'trophy', year: season.year, appearances: season.football!.appearances }];
    }
    return (achievements ?? []).map((entry) => ({ entry, country: club.country, name: club.name }));
  }), ...(career.national?.seasons ?? []).flatMap((season) => season.achievements
    .map((entry) => ({ entry, country: season.country, name: nationalFootballTeam(season.country).name })))].sort((a, b) => b.entry.year - a.entry.year);
}

export function footballLegacy(life: Life) {
  const career = life.sports;
  const footballContracts = career?.contracts.filter((c) => c.sport === 'football') ?? [];
  const debut = footballContracts[0];
  if (!career || !debut) return;
  const footballSeasons = career.seasons.filter((season) => !season.basketball);
  const honors = footballCareerHonors(life);
  const league = footballSeasons.flatMap((season) => season.football ? [season.football] : []);
  const club = footballSeasons.flatMap((season) => [...(season.football ? [season.football] : []), ...(season.competitions?.entries ?? [])]);
  const national = career.national?.seasons.flatMap(({ records }) => records) ?? [];
  const caps = national.reduce((sum, record) => sum + record.appearances, 0);
  const leagueGames = league.reduce((sum, record) => sum + record.appearances, 0);
  const games = club.reduce((sum, record) => sum + record.appearances, 0);
  const trophyCount = (category: FootballAchievement['category'], international: boolean) =>
    honors.filter(({ entry }) => entry.category === category && entry.organization.startsWith('national:') === international).length;
  const trophies = trophyCount('trophy', false);
  const nationalTrophies = trophyCount('trophy', true);
  const awards = trophyCount('award', false) + trophyCount('award', true);
  const rank = (nationalTrophies >= 1 && caps >= 35 && awards >= 3 && games >= 180) || (trophies >= 6 && awards >= 5 && games >= 220)
    ? 'Football Legend'
    : caps >= 20 && (nationalTrophies >= 1 || awards >= 2) ? 'International Star'
      : trophies >= 3 && games >= 150 ? 'Club Icon'
        : trophies + awards >= 1 || games >= 90 ? 'Accomplished Professional' : 'Former Professional';
  const recorded = league.map((stats) => stats.overall);
  const firstNational = career.national?.seasons[0]?.year;
  const active = footballContracts.at(-1);
  const retiredYear = career.retiredSports?.football ?? (career.retired?.sport === 'football' ? career.retired.year : undefined);
  const status = retiredYear !== undefined ? `Retired (${retiredYear})` : active && !active.ended ? 'Active' : 'Free agent';
  const hasLeagueGk = league.some((entry) => entry.saves !== undefined);
  const hasClubGk = club.some((entry) => entry.saves !== undefined);
  const hasNationalGk = national.some((entry) => entry.saves !== undefined);
  return { rank, rows: [
    { label: 'Career status', value: status },
    { label: 'Professional debut', value: `${debut.start} · Age ${debut.start - life.character.birthYear}` },
    { label: 'Professional seasons', value: footballSeasons.length },
    { label: 'Peak recorded Overall', value: recorded.length ? Math.max(...recorded) : 'Unavailable' },
    ...(recorded.length < footballSeasons.length ? [{ label: 'League stats coverage', value: `${recorded.length} of ${footballSeasons.length} seasons` }] : []),
    ...(league.length ? [
      { label: 'Domestic league appearances', value: leagueGames },
      ...(hasLeagueGk ? [
        { label: 'Domestic league saves', value: league.reduce((sum, entry) => sum + (entry.saves ?? 0), 0) },
      ] : [
        { label: 'Domestic league goals / assists', value: `${league.reduce((sum, entry) => sum + (entry.goals ?? 0), 0)} / ${league.reduce((sum, entry) => sum + (entry.assists ?? 0), 0)}` },
      ]),
    ] : []),
    ...(club.length ? [
      { label: 'All club appearances', value: games },
      ...(hasClubGk ? [
        { label: 'All club saves', value: club.reduce((sum, entry) => sum + (entry.saves ?? 0), 0) },
      ] : [
        { label: 'All club goals / assists', value: `${club.reduce((sum, entry) => sum + (entry.goals ?? 0), 0)} / ${club.reduce((sum, entry) => sum + (entry.assists ?? 0), 0)}` },
      ]),
      { label: 'All club clean sheets', value: club.reduce((sum, entry) => sum + entry.cleanSheets, 0) },
    ] : []),
    { label: 'Club trophies', value: trophies },
    { label: 'Senior international caps', value: caps },
    ...(firstNational === undefined ? [] : [
      { label: 'International debut', value: `${firstNational} · Age ${firstNational - life.character.birthYear}` },
      ...(hasNationalGk ? [
        { label: 'International saves', value: national.reduce((sum, entry) => sum + (entry.saves ?? 0), 0) },
      ] : [
        { label: 'International goals / assists', value: `${national.reduce((sum, entry) => sum + (entry.goals ?? 0), 0)} / ${national.reduce((sum, entry) => sum + (entry.assists ?? 0), 0)}` },
      ]),
    ]),
    { label: 'International trophies', value: nationalTrophies },
    { label: 'Individual awards', value: awards },
    { label: 'Football Reputation', value: career.professional?.reputation ?? 'Unavailable' },
    { label: 'Gross career earnings', value: money(footballSeasons.reduce((total, season) => total + season.earnings, 0)) },
  ] };
}
