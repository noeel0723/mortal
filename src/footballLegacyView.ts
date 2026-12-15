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
  return [...career.seasons.flatMap((season) => {
    const contract = career.contracts.find((item) => item.start === season.contractStart);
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
  const debut = career?.contracts[0];
  if (!career || !debut) return;
  const honors = footballCareerHonors(life);
  const club = career.seasons.flatMap((season) => [...(season.football ? [season.football] : []), ...(season.competitions?.entries ?? [])]);
  const national = career.national?.seasons.flatMap(({ records }) => records) ?? [];
  const caps = national.reduce((sum, record) => sum + record.appearances, 0);
  const games = club.reduce((sum, record) => sum + record.appearances, 0);
  const trophyCount = (category: FootballAchievement['category'], international: boolean) =>
    honors.filter(({ entry }) => entry.category === category && entry.organization.startsWith('national:') === international).length;
  const trophies = trophyCount('trophy', false);
  const nationalTrophies = trophyCount('trophy', true);
  const awards = trophyCount('award', false) + trophyCount('award', true);
  const rank = (nationalTrophies >= 1 && caps >= 32 && awards >= 3) || (trophies >= 5 && awards >= 5) ? 'Football Legend' :
    caps >= 16 && (nationalTrophies > 0 || awards > 0) ? 'International Star' :
      trophies >= 2 && games >= 120 ? 'Club Icon' : trophies + awards > 0 || games >= 80 ? 'Accomplished Professional' : 'Former Professional';
  const recorded = career.seasons.flatMap((season) => season.football ? [season.football.overall] : []);
  const firstNational = career.national?.seasons[0]?.year;
  return { rank, rows: [
    { label: 'Professional debut', value: `${debut.start} · Age ${debut.start - life.character.birthYear}` },
    { label: 'Professional seasons', value: career.seasons.length },
    { label: 'Peak recorded Overall', value: recorded.length ? Math.max(...recorded) : 'Unavailable' },
    { label: 'League stats coverage', value: `${recorded.length} of ${career.seasons.length} seasons` },
    { label: 'Recorded club appearances', value: games },
    { label: 'Recorded club goals', value: club.reduce((sum, entry) => sum + (entry.goals ?? 0), 0) },
    { label: 'Recorded club assists', value: club.reduce((sum, entry) => sum + (entry.assists ?? 0), 0) },
    { label: 'Recorded club clean sheets', value: club.reduce((sum, entry) => sum + entry.cleanSheets, 0) },
    ...(club.some((entry) => entry.saves !== undefined) ? [{ label: 'Recorded club saves', value: club.reduce((sum, entry) => sum + (entry.saves ?? 0), 0) }] : []),
    { label: 'Club trophies', value: trophies },
    { label: 'Senior international caps', value: caps },
    ...(firstNational === undefined ? [] : [{ label: 'International debut', value: `${firstNational} · Age ${firstNational - life.character.birthYear}` }]),
    { label: 'International trophies', value: nationalTrophies },
    { label: 'Individual awards', value: awards },
    { label: 'Football Reputation', value: career.professional?.reputation ?? 'Unavailable' },
    { label: 'Gross career earnings', value: money(career.seasons.reduce((total, season) => total + season.earnings, 0)) },
    ...(career.retired ? [{ label: 'Football retirement', value: career.retired.year }] : []),
  ] };
}
