import type { CountryId } from './geography.ts';
import type { homeEntertainment } from './entertainment.ts';

export type SportGenre = typeof homeEntertainment.sports[number][0];

export type SportReferenceKind = 'team' | 'matchup' | 'competition' | 'athlete' | 'national-team';

export type SportReference = {
  id: string;
  sport: SportGenre;
  kind: SportReferenceKind;
  name: string;
  since: number;
  activeTo?: number;
  detail?: string;
  countries?: readonly CountryId[];
};

export const sportsCatalog: readonly SportReference[] = [
  // FOOTBALL — Competitions (6)
  { id: 'ucl', sport: 'football', kind: 'competition', name: 'UEFA Champions League', since: 1955 },
  { id: 'premier-league', sport: 'football', kind: 'competition', name: 'Premier League', since: 1992 },
  { id: 'la-liga', sport: 'football', kind: 'competition', name: 'La Liga', since: 1929 },
  { id: 'serie-a', sport: 'football', kind: 'competition', name: 'Serie A', since: 1929 },
  { id: 'bundesliga', sport: 'football', kind: 'competition', name: 'Bundesliga', since: 1963 },
  { id: 'fifa-world-cup', sport: 'football', kind: 'competition', name: 'FIFA World Cup', since: 1930 },

  // FOOTBALL — Clubs (16)
  { id: 'real-madrid', sport: 'football', kind: 'team', name: 'Real Madrid', since: 1902, detail: 'the Santiago Bernabéu' },
  { id: 'fc-barcelona', sport: 'football', kind: 'team', name: 'FC Barcelona', since: 1899, detail: 'Camp Nou' },
  { id: 'manchester-united', sport: 'football', kind: 'team', name: 'Manchester United', since: 1878, detail: 'Old Trafford' },
  { id: 'liverpool', sport: 'football', kind: 'team', name: 'Liverpool', since: 1892, detail: 'Anfield' },
  { id: 'arsenal', sport: 'football', kind: 'team', name: 'Arsenal', since: 1886 },
  { id: 'manchester-city', sport: 'football', kind: 'team', name: 'Manchester City', since: 1880 },
  { id: 'chelsea', sport: 'football', kind: 'team', name: 'Chelsea', since: 1905 },
  { id: 'ac-milan', sport: 'football', kind: 'team', name: 'AC Milan', since: 1899, detail: 'San Siro' },
  { id: 'inter-milan', sport: 'football', kind: 'team', name: 'Inter Milan', since: 1908, detail: 'San Siro' },
  { id: 'bayern-munich', sport: 'football', kind: 'team', name: 'Bayern Munich', since: 1900 },
  { id: 'borussia-dortmund', sport: 'football', kind: 'team', name: 'Borussia Dortmund', since: 1909 },
  { id: 'juventus', sport: 'football', kind: 'team', name: 'Juventus', since: 1897 },
  { id: 'psg', sport: 'football', kind: 'team', name: 'Paris Saint-Germain', since: 1970 },
  { id: 'ajax', sport: 'football', kind: 'team', name: 'Ajax', since: 1900 },
  { id: 'benfica', sport: 'football', kind: 'team', name: 'Benfica', since: 1904 },
  { id: 'atletico-madrid', sport: 'football', kind: 'team', name: 'Atlético Madrid', since: 1903 },

  // FOOTBALL — Iconic Matchups (6)
  { id: 'el-clasico', sport: 'football', kind: 'matchup', name: 'Real Madrid and FC Barcelona in El Clásico', since: 1929 },
  { id: 'north-west-derby', sport: 'football', kind: 'matchup', name: 'Liverpool and Manchester United', since: 1894 },
  { id: 'derby-della-madonnina', sport: 'football', kind: 'matchup', name: 'AC Milan and Inter Milan', since: 1909 },
  { id: 'der-klassiker', sport: 'football', kind: 'matchup', name: 'Bayern Munich and Borussia Dortmund', since: 1965 },
  { id: 'north-london-derby', sport: 'football', kind: 'matchup', name: 'Arsenal and Manchester City', since: 1992 },
  { id: 'derby-ditalia', sport: 'football', kind: 'matchup', name: 'Juventus and Inter Milan', since: 1929 },

  // FOOTBALL — National Teams (11)
  { id: 'nt-id', sport: 'football', kind: 'national-team', name: 'the Indonesian national team', since: 1938, countries: ['id'] },
  { id: 'nt-jp', sport: 'football', kind: 'national-team', name: 'the Japanese national team', since: 1936, countries: ['jp'] },
  { id: 'nt-kr', sport: 'football', kind: 'national-team', name: 'the South Korean national team', since: 1948, countries: ['kr'] },
  { id: 'nt-cn', sport: 'football', kind: 'national-team', name: 'the Chinese national team', since: 1952, countries: ['cn'] },
  { id: 'nt-us', sport: 'football', kind: 'national-team', name: 'the United States national team', since: 1930, countries: ['us'] },
  { id: 'nt-gb', sport: 'football', kind: 'national-team', name: 'England’s national team', since: 1930, countries: ['gb'] },
  { id: 'nt-fr', sport: 'football', kind: 'national-team', name: 'the French national team', since: 1930, countries: ['fr'] },
  { id: 'nt-de', sport: 'football', kind: 'national-team', name: 'the German national team', since: 1930, countries: ['de'] },
  { id: 'nt-it', sport: 'football', kind: 'national-team', name: 'the Italian national team', since: 1930, countries: ['it'] },
  { id: 'nt-au', sport: 'football', kind: 'national-team', name: 'the Australian national team', since: 1956, countries: ['au'] },
  { id: 'nt-veyra', sport: 'football', kind: 'national-team', name: 'Veyra’s national team', since: 1930, countries: ['veyra'] },

  // BASKETBALL — Competitions (2)
  { id: 'nba-playoffs', sport: 'basketball', kind: 'competition', name: 'NBA playoff', since: 1947 },
  { id: 'nba-season', sport: 'basketball', kind: 'competition', name: 'NBA', since: 1946 },

  // BASKETBALL — Teams (14)
  { id: 'lakers', sport: 'basketball', kind: 'team', name: 'the Los Angeles Lakers', since: 1960 },
  { id: 'celtics', sport: 'basketball', kind: 'team', name: 'the Boston Celtics', since: 1946 },
  { id: 'warriors', sport: 'basketball', kind: 'team', name: 'the Golden State Warriors', since: 1971 },
  { id: 'bulls', sport: 'basketball', kind: 'team', name: 'the Chicago Bulls', since: 1966 },
  { id: 'heat', sport: 'basketball', kind: 'team', name: 'the Miami Heat', since: 1988 },
  { id: 'spurs', sport: 'basketball', kind: 'team', name: 'the San Antonio Spurs', since: 1976 },
  { id: 'knicks', sport: 'basketball', kind: 'team', name: 'the New York Knicks', since: 1946 },
  { id: 'mavericks', sport: 'basketball', kind: 'team', name: 'the Dallas Mavericks', since: 1980 },
  { id: 'nuggets', sport: 'basketball', kind: 'team', name: 'the Denver Nuggets', since: 1976 },
  { id: 'bucks', sport: 'basketball', kind: 'team', name: 'the Milwaukee Bucks', since: 1968 },
  { id: 'sixers', sport: 'basketball', kind: 'team', name: 'the Philadelphia 76ers', since: 1963 },
  { id: 'suns', sport: 'basketball', kind: 'team', name: 'the Phoenix Suns', since: 1968 },
  { id: 'raptors', sport: 'basketball', kind: 'team', name: 'the Toronto Raptors', since: 1995 },
  { id: 'thunder', sport: 'basketball', kind: 'team', name: 'the Oklahoma City Thunder', since: 2008 },

  // BASKETBALL — Players (13, with accurate active periods!)
  { id: 'michael-jordan', sport: 'basketball', kind: 'athlete', name: 'Michael Jordan', since: 1984, activeTo: 2003, detail: 'Chicago Bulls' },
  { id: 'magic-johnson', sport: 'basketball', kind: 'athlete', name: 'Magic Johnson', since: 1979, activeTo: 1996, detail: 'Los Angeles Lakers' },
  { id: 'larry-bird', sport: 'basketball', kind: 'athlete', name: 'Larry Bird', since: 1979, activeTo: 1992, detail: 'Boston Celtics' },
  { id: 'kobe-bryant', sport: 'basketball', kind: 'athlete', name: 'Kobe Bryant', since: 1996, activeTo: 2016, detail: 'Los Angeles Lakers' },
  { id: 'tim-duncan', sport: 'basketball', kind: 'athlete', name: 'Tim Duncan', since: 1997, activeTo: 2016, detail: 'San Antonio Spurs' },
  { id: 'shaquille-oneal', sport: 'basketball', kind: 'athlete', name: 'Shaquille O’Neal', since: 1992, activeTo: 2011 },
  { id: 'dirk-nowitzki', sport: 'basketball', kind: 'athlete', name: 'Dirk Nowitzki', since: 1998, activeTo: 2019, detail: 'Dallas Mavericks' },
  { id: 'lebron-james', sport: 'basketball', kind: 'athlete', name: 'LeBron James', since: 2003 },
  { id: 'stephen-curry', sport: 'basketball', kind: 'athlete', name: 'Stephen Curry', since: 2009, detail: 'Golden State Warriors' },
  { id: 'kevin-durant', sport: 'basketball', kind: 'athlete', name: 'Kevin Durant', since: 2007 },
  { id: 'giannis-antetokounmpo', sport: 'basketball', kind: 'athlete', name: 'Giannis Antetokounmpo', since: 2013, detail: 'Milwaukee Bucks' },
  { id: 'nikola-jokic', sport: 'basketball', kind: 'athlete', name: 'Nikola Jokić', since: 2015, detail: 'Denver Nuggets' },
  { id: 'luka-doncic', sport: 'basketball', kind: 'athlete', name: 'Luka Dončić', since: 2018 },

  // TENNIS — Tournaments (6)
  { id: 'wimbledon', sport: 'tennis', kind: 'competition', name: 'Wimbledon', since: 1877, detail: 'grass' },
  { id: 'australian-open', sport: 'tennis', kind: 'competition', name: 'the Australian Open', since: 1905, detail: 'hard court' },
  { id: 'roland-garros', sport: 'tennis', kind: 'competition', name: 'Roland-Garros', since: 1891, detail: 'clay' },
  { id: 'us-open-tennis', sport: 'tennis', kind: 'competition', name: 'the US Open', since: 1881, detail: 'hard court' },
  { id: 'atp-finals', sport: 'tennis', kind: 'competition', name: 'the ATP Finals', since: 1970 },
  { id: 'wta-finals', sport: 'tennis', kind: 'competition', name: 'the WTA Finals', since: 1972 },

  // TENNIS — Matchups & Athletes (17, with accurate active periods!)
  { id: 'federer-nadal', sport: 'tennis', kind: 'matchup', name: 'Roger Federer and Rafael Nadal', since: 2004, activeTo: 2019 },
  { id: 'roger-federer', sport: 'tennis', kind: 'athlete', name: 'Roger Federer', since: 1998, activeTo: 2022 },
  { id: 'rafael-nadal', sport: 'tennis', kind: 'athlete', name: 'Rafael Nadal', since: 2001, activeTo: 2024 },
  { id: 'novak-djokovic', sport: 'tennis', kind: 'athlete', name: 'Novak Djokovic', since: 2003 },
  { id: 'serena-williams', sport: 'tennis', kind: 'athlete', name: 'Serena Williams', since: 1995, activeTo: 2022 },
  { id: 'venus-williams', sport: 'tennis', kind: 'athlete', name: 'Venus Williams', since: 1994, activeTo: 2024 },
  { id: 'andy-murray', sport: 'tennis', kind: 'athlete', name: 'Andy Murray', since: 2005, activeTo: 2024 },
  { id: 'steffi-graf', sport: 'tennis', kind: 'athlete', name: 'Steffi Graf', since: 1982, activeTo: 1999 },
  { id: 'pete-sampras', sport: 'tennis', kind: 'athlete', name: 'Pete Sampras', since: 1988, activeTo: 2002 },
  { id: 'andre-agassi', sport: 'tennis', kind: 'athlete', name: 'Andre Agassi', since: 1986, activeTo: 2006 },
  { id: 'bjorn-borg', sport: 'tennis', kind: 'athlete', name: 'Björn Borg', since: 1973, activeTo: 1983 },
  { id: 'martina-navratilova', sport: 'tennis', kind: 'athlete', name: 'Martina Navratilova', since: 1975, activeTo: 2006 },
  { id: 'carlos-alcaraz', sport: 'tennis', kind: 'athlete', name: 'Carlos Alcaraz', since: 2018 },
  { id: 'jannik-sinner', sport: 'tennis', kind: 'athlete', name: 'Jannik Sinner', since: 2018 },
  { id: 'iga-swiatek', sport: 'tennis', kind: 'athlete', name: 'Iga Świątek', since: 2016 },
  { id: 'naomi-osaka', sport: 'tennis', kind: 'athlete', name: 'Naomi Osaka', since: 2013 },
  { id: 'coco-gauff', sport: 'tennis', kind: 'athlete', name: 'Coco Gauff', since: 2018 },

  // MOTORSPORT — Series & Iconic Races (10)
  { id: 'formula-1', sport: 'motorsport', kind: 'competition', name: 'Formula 1', since: 1950 },
  { id: 'motogp', sport: 'motorsport', kind: 'competition', name: 'MotoGP', since: 1949 },
  { id: 'wrc', sport: 'motorsport', kind: 'competition', name: 'World Rally Championship', since: 1973 },
  { id: 'nascar', sport: 'motorsport', kind: 'competition', name: 'NASCAR', since: 1948 },
  { id: 'le-mans', sport: 'motorsport', kind: 'competition', name: '24 Hours of Le Mans', since: 1923 },
  { id: 'monaco-gp', sport: 'motorsport', kind: 'competition', name: 'Monaco Grand Prix', since: 1950 },
  { id: 'monza-gp', sport: 'motorsport', kind: 'competition', name: 'Italian Grand Prix at Monza', since: 1950 },
  { id: 'silverstone-gp', sport: 'motorsport', kind: 'competition', name: 'British Grand Prix at Silverstone', since: 1950 },
  { id: 'suzuka-gp', sport: 'motorsport', kind: 'competition', name: 'Japanese Grand Prix at Suzuka', since: 1987 },
  { id: 'indy-500', sport: 'motorsport', kind: 'competition', name: 'Indianapolis 500', since: 1911 },

  // MOTORSPORT — Teams & Constructors (6)
  { id: 'ferrari-f1', sport: 'motorsport', kind: 'team', name: 'Scuderia Ferrari', since: 1950, detail: 'Formula 1' },
  { id: 'mclaren-f1', sport: 'motorsport', kind: 'team', name: 'McLaren', since: 1966, detail: 'Formula 1' },
  { id: 'mercedes-f1', sport: 'motorsport', kind: 'team', name: 'Mercedes', since: 2010, detail: 'Formula 1' },
  { id: 'red-bull-f1', sport: 'motorsport', kind: 'team', name: 'Red Bull Racing', since: 2005, detail: 'Formula 1' },
  { id: 'ducati-motogp', sport: 'motorsport', kind: 'team', name: 'Ducati', since: 2003, detail: 'MotoGP' },
  { id: 'yamaha-motogp', sport: 'motorsport', kind: 'team', name: 'Yamaha', since: 1961, detail: 'MotoGP' },

  // MOTORSPORT — Drivers & Riders (9, with accurate active periods!)
  { id: 'ayrton-senna', sport: 'motorsport', kind: 'athlete', name: 'Ayrton Senna', since: 1984, activeTo: 1994, detail: 'Formula 1' },
  { id: 'michael-schumacher', sport: 'motorsport', kind: 'athlete', name: 'Michael Schumacher', since: 1991, activeTo: 2012, detail: 'Formula 1' },
  { id: 'lewis-hamilton', sport: 'motorsport', kind: 'athlete', name: 'Lewis Hamilton', since: 2007, detail: 'Formula 1' },
  { id: 'max-verstappen', sport: 'motorsport', kind: 'athlete', name: 'Max Verstappen', since: 2015, detail: 'Formula 1' },
  { id: 'fernando-alonso', sport: 'motorsport', kind: 'athlete', name: 'Fernando Alonso', since: 2001, detail: 'Formula 1' },
  { id: 'charles-leclerc', sport: 'motorsport', kind: 'athlete', name: 'Charles Leclerc', since: 2018, detail: 'Formula 1' },
  { id: 'valentino-rossi', sport: 'motorsport', kind: 'athlete', name: 'Valentino Rossi', since: 1996, activeTo: 2021, detail: 'MotoGP' },
  { id: 'marc-marquez', sport: 'motorsport', kind: 'athlete', name: 'Marc Márquez', since: 2008, detail: 'MotoGP' },
  { id: 'sebastien-loeb', sport: 'motorsport', kind: 'athlete', name: 'Sébastien Loeb', since: 1999, activeTo: 2022, detail: 'World Rally Championship' },
];
