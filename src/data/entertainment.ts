export const homeEntertainment = {
  movie: [
    ['animation', 'Animation', 4], ['adventure', 'Adventure', 6], ['comedy', 'Comedy', 6],
    ['action', 'Action', 12], ['drama', 'Drama', 10], ['mystery', 'Mystery', 10],
    ['romance', 'Romance', 12], ['science-fiction', 'Science Fiction', 8], ['horror', 'Horror', 17],
  ],
  series: [
    ['animation', 'Animated Series', 4], ['comedy', 'Comedy Series', 6], ['drama', 'Drama Series', 10],
    ['mystery', 'Mystery Series', 12], ['reality', 'Reality TV', 10],
  ],
  documentary: [['nature', 'Nature', 5], ['science', 'Science', 7], ['history', 'History', 8]],
  sports: [['football', 'Football', 5], ['basketball', 'Basketball', 5], ['tennis', 'Tennis', 5], ['motorsport', 'Motorsport', 7]],
  games: [
    ['puzzle', 'Puzzle', 6], ['adventure', 'Adventure', 6], ['racing', 'Racing', 6], ['sports', 'Sports', 6],
    ['simulation', 'Simulation', 8], ['sandbox', 'Sandbox', 8], ['role-playing', 'Role-Playing', 10],
    ['strategy', 'Strategy', 10], ['action', 'Action', 13], ['horror', 'Horror', 18],
  ],
  music: [
    ['pop', 'Pop', 4], ['rock', 'Rock', 4], ['hip-hop', 'Hip-Hop', 4], ['classical', 'Classical', 4],
    ['jazz', 'Jazz', 4], ['electronic', 'Electronic', 4], ['r-and-b', 'R&B', 4], ['indie', 'Indie', 4],
    ['country', 'Country', 4], ['traditional', 'Traditional Music', 4],
  ],
} as const;

export const venueEntertainment = {
  concert: [
    ['acoustic', 'Acoustic Folk', 10, 850], ['pop', 'Pop', 12, 1350], ['jazz', 'Jazz', 10, 1050],
    ['chamber', 'Classical', 8, 1000], ['indie', 'Indie Rock', 13, 1600], ['electronic', 'Late Electronic Set', 18, 1900],
  ],
  museum: [
    ['art', 'Art', 6, 0], ['history', 'Local History', 6, 420], ['science', 'Science', 6, 520],
    ['natural-history', 'Natural History', 6, 450], ['photography', 'Photography', 6, 480],
    ['heritage', 'Cultural Heritage', 6, 0],
  ],
  'local-event': [
    ['culture', 'Cultural Festival', 6, 650], ['food', 'Food Festival', 6, 720], ['art', 'Art Fair', 6, 0],
    ['market', 'Community Market', 6, 0], ['performance', 'Local Performance', 8, 540],
    ['sports', 'Community Sports Match', 6, 480],
  ],
} as const;

export type HomeEntertainment = keyof typeof homeEntertainment;
export type VenueEntertainment = keyof typeof venueEntertainment;
export type EntertainmentActivity = HomeEntertainment | VenueEntertainment;
export type EntertainmentCategory = EntertainmentActivity | 'cinema' | 'books' | 'shared-hobby';
export const entertainmentTitles = {
  movie: 'Watch a Movie', series: 'Watch a TV Series', documentary: 'Watch a Documentary', sports: 'Watch a Sports Match',
  games: 'Video Games', music: 'Music', concert: 'Concerts', museum: 'Museum', 'local-event': 'Local Events', cinema: 'Cinema',
  books: 'Discuss a Book', 'shared-hobby': 'Shared Hobby',
} as const satisfies Record<EntertainmentCategory, string>;
