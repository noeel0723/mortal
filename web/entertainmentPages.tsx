import { useState } from 'react';
import { cinemaOptions } from '../src/activityView';
import { entertainmentTitles } from '../src/data/entertainment';
import type { EntertainmentActivity, HomeEntertainment } from '../src/data/entertainment';
import { books } from '../src/data/localSocial';
import { isSkillId, skills } from '../src/data/skills';
import { cinemaCatalog, cinemaListing } from '../src/engine/cinema';
import { cinemaVenue, entertainmentIssue, entertainmentItem, entertainmentOptions } from '../src/engine/entertainment';
import { cinemaFilms } from '../src/engine/wellbeing';
import { leisureBudgetIssue, recreationBenefit, recreationSequence } from '../src/engine/lifestyleProgress';
import type { Action, Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import type { Emoji } from '../src/theme/tokens';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { FlatDirectory, MenuRow } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Rows } from './ui';
import { RecreationInvitationView, SharedOutingForm, sharedContentFor } from './socialRecreation';

export const entertainmentPages = {
  entertainment: 'Entertainment',
  'entertainment-cinema': 'Cinema',
  'entertainment-tv': 'Movies & TV',
  'entertainment-games': 'Video Games',
  'entertainment-music': 'Music',
  'entertainment-concerts': 'Concerts',
  'entertainment-museum': 'Museum',
  'entertainment-local': 'Local Events',
  'entertainment-history': 'Entertainment History',
  'shared-recreation': 'Recreation Together',
  'recreation-invitation': 'Recreation Invitation',
} as const;
type EntertainmentPage = keyof typeof entertainmentPages;
export const isEntertainmentPage = (page: string): page is EntertainmentPage => Object.hasOwn(entertainmentPages, page);

const screens = [
  ['entertainment-cinema', 'Choose a film and book a ticket', 'cinema'],
  ['entertainment-tv', 'Watch a movie, series, documentary, or match', 'camera'],
  ['entertainment-games', 'Play a game in a genre you enjoy', 'chess'],
  ['entertainment-music', 'Find something to listen to', 'music'],
  ['entertainment-concerts', 'See who’s performing nearby', 'acting'],
  ['entertainment-museum', 'Explore local exhibitions', 'art'],
  ['entertainment-local', 'Find festivals, markets, and performances', 'party'],
] as const satisfies readonly [EntertainmentPage, string, Emoji][];

const tv = ['movie', 'series', 'documentary', 'sports'] as const satisfies readonly HomeEntertainment[];
const categoryForPage: Partial<Record<EntertainmentPage, EntertainmentActivity>> = {
  'entertainment-games': 'games',
  'entertainment-music': 'music',
  'entertainment-concerts': 'concert',
  'entertainment-museum': 'museum',
  'entertainment-local': 'local-event',
};

const categoryIcon = {
  movie: 'cinema', series: 'camera', documentary: 'study', sports: 'football', games: 'chess', music: 'music',
  concert: 'acting', museum: 'art', 'local-event': 'party',
} as const satisfies Record<EntertainmentActivity, Emoji>;
const resultLabels = { favorite: 'Memorable', enjoyed: 'Enjoyable', quiet: 'Quiet', disappointed: 'Disappointing' } as const;

type Selection = { id: string; title: string; icon: Emoji; detail?: string; price: number; issue: string | null; action: Action };

export function EntertainmentPageView({ life, page, detail, go }: { life: Life; page: EntertainmentPage; detail?: string; go: Navigate }) {
  const { busy, dispatch, clearMessage, problem } = useGame();
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<Selection>();

  if (page === 'shared-recreation') {
    const divider = detail?.indexOf('~') ?? -1;
    const kind = divider >= 0 ? detail?.slice(0, divider) : detail;
    return <div className="hobby-details"><SharedOutingForm life={life} initialActivity={sharedContentFor(kind)}
      initialRef={divider >= 0 ? detail?.slice(divider + 1) : undefined} onSaved={() => go('entertainment')} /></div>;
  }
  if (page === 'recreation-invitation') return <RecreationInvitationView life={life} />;

  if (page === 'entertainment') return <FlatDirectory label="Entertainment categories">
    <MenuRow title="Recreation Together" detail="Invite a contact, organize a family outing, or spend time with a small group"
      icon="together" chevron onClick={() => go('shared-recreation')} />
    {life.socialRecreation?.invitation && <MenuRow title="Recreation Invitation" icon="loveLetter" chevron
      detail={life.socialRecreation.invitation.status === 'pending' ? `From ${life.socialRecreation.invitation.initiator.name}` : undefined}
      onClick={() => go('recreation-invitation')} />}
    {screens.map(([route, description, icon]) => <MenuRow key={route} icon={icon} title={entertainmentPages[route]} detail={description}
      chevron onClick={() => go(route)} />)}
    <MenuRow title="Reading" detail="Browse books or visit your public library" icon="library" chevron onClick={() => go('local-library', 'entertainment')} />
    <MenuRow title="Entertainment History" detail="Review recent experiences" icon="history" chevron onClick={() => go('entertainment-history')} />
  </FlatDirectory>;

  if (page === 'entertainment-history') return <FlatDirectory label="Recent entertainment experiences">
    {!life.entertainment?.length && <p className="play-empty">You haven’t recorded an entertainment experience yet.</p>}
    {life.entertainment?.slice().reverse().map((entry) => {
      const { activity, ref, city, year, receipt, sequence, outcome } = entry;
      const title = activity === 'cinema' ? (cinemaListing(ref) ?? cinemaFilms[ref as keyof typeof cinemaFilms])?.title :
        activity === 'books' ? books[ref]?.title : activity === 'shared-hobby' ? isSkillId(ref) ? skills[ref].name : undefined :
          entertainmentItem(life.seed, year, city, activity, ref)?.title;
      const paid = receipt === undefined ? undefined : life.transactions[receipt];
      const party = entry.party?.guests.map(({ name }) => name).join(', ');
      return <MenuRow key={`${year}:${sequence}`} title={title ?? entertainmentTitles[activity]}
        icon={activity === 'cinema' ? 'cinema' : activity === 'books' ? 'library' : activity === 'shared-hobby' ? 'art' : categoryIcon[activity]}
        detail={[`${year} · ${city}`, resultLabels[outcome], paid && money(-paid.amount), party ? `With ${party}` : 'Solo'].filter(Boolean).join(' · ')} />;
    })}
  </FlatDirectory>;

  const watch = tv.find((activity) => activity === detail);
  if (page === 'entertainment-tv' && !watch) return <FlatDirectory label="Home entertainment">
    {tv.map((activity) => <MenuRow key={activity} title={entertainmentTitles[activity]} icon={categoryIcon[activity]} chevron
      onClick={() => go(page, activity)} />)}
  </FlatDirectory>;

  const cinema = page === 'entertainment-cinema';
  const activity = page === 'entertainment-tv' ? watch : cinema ? undefined : categoryForPage[page];
  const options: Selection[] = cinema ? cinemaOptions(life, round).map(({ label, ...item }) => ({ ...item, title: label })) : activity ?
    entertainmentOptions(life, activity).map((option) => ({
      id: option.ref, title: option.title, icon: categoryIcon[activity], price: option.price,
      detail: option.venue ? `${option.venue} · ${option.city} · ${option.price ? money(option.price) : 'Free admission'}` : undefined,
      issue: entertainmentIssue(life, activity, option),
      action: { type: 'entertainment', activity, ref: option.ref, expectedPrice: option.price, sequence: recreationSequence(life) },
    })) : [];
  const currentSelection = selected && options.find(({ id }) => id === selected.id);
  const changedQuote = !!selected && currentSelection?.price !== selected.price;

  return <>
    {options.length > 0 && !leisureBudgetIssue(life) && recreationBenefit(life) === 0 &&
      <p className="play-empty">You can still take part. This year’s positive stat benefits are used up.</p>}
    <FlatDirectory label={cinema ? cinemaVenue(life.character.city) : entertainmentPages[page]}>
      {!options.length && <p className="play-empty">{cinema ? 'No films are screening this year.' : 'There are no listings available.'}</p>}
      {options.map((item) => <MenuRow key={item.id} title={item.title} icon={item.icon} opensDialog={item.price > 0}
        detail={[item.detail, item.issue].filter(Boolean).join(' · ') || undefined} disabled={busy || !!item.issue} onClick={() => {
          clearMessage();
          if (item.price > 0) setSelected(item);
          else void dispatch(item.action);
        }} />)}
      {!!options.length && <MenuRow title="Invite Someone" icon="together" chevron
        onClick={() => go('shared-recreation', cinema ? 'cinema' : activity)} />}
      {cinema && cinemaCatalog.filter(({ year }) => year <= life.year).length > 6 &&
        <MenuRow title="More Screenings" icon="cinema" disabled={busy} onClick={() => setRound((value) => value + 1)} />}
    </FlatDirectory>
    {cinema && options.length > 0 && <p className="play-empty">{cinemaVenue(life.character.city)} · {life.character.city}</p>}
    {selected && <DetailDialog title={selected.title} variant="activity" onDismiss={() => { if (!busy) setSelected(undefined); }}>
      {selected.detail && <p>{selected.detail}</p>}
      <Rows items={[{ label: 'Ticket price', value: money(selected.price) }, { label: 'Balance', value: money(life.character.bank) }]} />
      <Feedback notice={changedQuote ? 'The listing changed. Open it again to review the new quote.' : currentSelection?.issue} error={problem} />
      <Button kind="primary" disabled={busy || changedQuote || !!currentSelection?.issue}
        onClick={() => void dispatch(selected.action).then((saved) => { if (saved) setSelected(undefined); })}>Confirm Ticket</Button>
      <Button icon="together" disabled={busy} onClick={() => go('shared-recreation', `${cinema ? 'cinema' : activity}~${selected.id}`)}>Invite Someone</Button>
    </DetailDialog>}
  </>;
}
