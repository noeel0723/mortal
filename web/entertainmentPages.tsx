import { useState } from 'react';
import { cinemaOptions } from '../src/activityView';
import { entertainmentTitles } from '../src/data/entertainment';
import type { EntertainmentActivity, HomeEntertainment } from '../src/data/entertainment';
import { books } from '../src/data/localSocial';
import { isSkillId, skills } from '../src/data/skills';
import { cinemaCatalog, cinemaListing, cinemaReleaseLabel } from '../src/engine/cinema';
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
import type { SharedContent } from '../src/engine/socialRecreationTypes';
import { Button, Icon } from './ui';
import { RecreationInvitationDialog, RecreationInvitationView, RecreationTogetherDialog, sharedContentFor } from './socialRecreation';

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

type Selection = {
  id: string;
  title: string;
  icon: Emoji;
  detail?: string;
  subtitle?: string;
  description: string;
  meta: { label: string; value: string }[];
  soloLabel: string;
  priceLabel: string;
  price: number;
  issue: string | null;
  action: Action;
};

function soloActionLabel(cinema: boolean, activity?: EntertainmentActivity) {
  if (cinema) return 'Watch Alone';
  if (activity === 'museum') return 'Visit Alone';
  return 'Attend Alone';
}

function entertainmentDescription(title: string, cinema: boolean, activity?: EntertainmentActivity, city?: string) {
  if (cinema) return `Enjoy a screening of ${title} at your local cinema.`;
  if (activity === 'museum') return `Explore ${title} at your local museum.`;
  if (activity === 'concert') return city ? `Experience ${title} live in ${city}.` : `Experience ${title} live.`;
  return city ? `Take part in ${title} in ${city}.` : `Take part in ${title}.`;
}

export function EntertainmentPageView({ life, page, detail, go }: { life: Life; page: EntertainmentPage; detail?: string; go: Navigate }) {
  const { busy, dispatch, clearMessage, problem } = useGame();
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<Selection>();
  const [outingModal, setOutingModal] = useState<{ activity?: SharedContent; ref?: string } | null>(null);
  const [invitationOpen, setInvitationOpen] = useState(false);
  const pendingInvitation = life.socialRecreation?.invitation?.status === 'pending' ? life.socialRecreation.invitation : undefined;

  const entertainmentDirectory = <FlatDirectory label="Entertainment categories">
    {pendingInvitation && <MenuRow title="Recreation Invitation" icon="loveLetter" opensDialog
      detail={`From ${pendingInvitation.initiator.name}`}
      onClick={() => { clearMessage(); setInvitationOpen(true); }} />}
    <MenuRow title="Recreation Together" detail="Organize a family outing, group activity, or invite someone"
      icon="together" opensDialog onClick={() => { clearMessage(); setOutingModal({}); }} />
    {screens.map(([route, description, icon]) => <MenuRow key={route} icon={icon} title={entertainmentPages[route]} detail={description}
      chevron onClick={() => go(route)} />)}
    <MenuRow title="Reading" detail="Browse books or visit your public library" icon="library" chevron onClick={() => go('local-library', 'entertainment')} />
    <MenuRow title="Entertainment History" detail="Review recent experiences" icon="history" chevron onClick={() => go('entertainment-history')} />
  </FlatDirectory>;

  if (page === 'shared-recreation') {
    const divider = detail?.indexOf('~') ?? -1;
    const kind = divider >= 0 ? detail?.slice(0, divider) : detail;
    return <>
      {entertainmentDirectory}
      <RecreationTogetherDialog
        life={life}
        initialActivity={sharedContentFor(kind)}
        initialRef={divider >= 0 ? detail?.slice(divider + 1) : undefined}
        onDismiss={() => go('entertainment', undefined, true)}
      />
    </>;
  }
  if (page === 'recreation-invitation') {
    if (pendingInvitation) {
      return <>
        {entertainmentDirectory}
        <RecreationInvitationDialog life={life} onDismiss={() => go('entertainment', undefined, true)} />
      </>;
    }
    return <RecreationInvitationView life={life} />;
  }

  if (page === 'entertainment') return <>
    {entertainmentDirectory}
    {invitationOpen && pendingInvitation && <RecreationInvitationDialog life={life} onDismiss={() => setInvitationOpen(false)} />}
    {outingModal && <RecreationTogetherDialog
      life={life}
      initialActivity={outingModal.activity}
      initialRef={outingModal.ref}
      onDismiss={() => setOutingModal(null)}
    />}
  </>;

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
  const options: Selection[] = cinema ? cinemaOptions(life, round).map(({ label, ...item }) => {
    const film = cinemaListing(item.id);
    const subtitle = film ? `${film.year} · ${cinemaReleaseLabel(life.year, film.year)}` : undefined;
    const meta = [
      ...(film?.showing ? [{ label: 'Screening', value: film.showing }] : []),
      { label: 'Cinema', value: cinemaVenue(life.character.city) },
    ];
    return {
      ...item,
      title: label,
      subtitle,
      description: entertainmentDescription(label, true),
      meta,
      soloLabel: soloActionLabel(true),
      priceLabel: 'Ticket price',
    };
  }) : activity ?
    entertainmentOptions(life, activity).map((option) => {
      const subtitle = activity === 'museum' ? 'Museum Exhibition'
        : activity === 'concert' ? (option.late ? 'Evening Concert' : 'Live Concert')
        : activity === 'local-event' ? (option.late ? 'Evening Event' : 'Local Event')
        : undefined;
      const meta = [
        ...(option.venue ? [{ label: 'Venue', value: option.venue }] : []),
      ];
      return {
        id: option.ref, title: option.title, icon: categoryIcon[activity], price: option.price,
        detail: option.venue ? `${option.venue} · ${option.city} · ${option.price ? money(option.price) : 'Free admission'}` : undefined,
        subtitle,
        description: entertainmentDescription(option.title, false, activity, option.city),
        meta,
        soloLabel: soloActionLabel(false, activity),
        priceLabel: activity === 'museum' ? 'Admission' : 'Ticket price',
        issue: entertainmentIssue(life, activity, option),
        action: { type: 'entertainment', activity, ref: option.ref, expectedPrice: option.price, sequence: recreationSequence(life) },
      };
    }) : [];
  const currentSelection = selected && options.find(({ id }) => id === selected.id);
  const changedQuote = !!selected && currentSelection?.price !== selected.price;
  const confirmRestriction = problem ?? (changedQuote ? 'The listing changed. Open it again to review the new quote.' : currentSelection?.issue ?? null);
  const canAfford = !selected || life.character.bank >= selected.price;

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
      {cinema && cinemaCatalog.filter(({ year }) => year <= life.year).length > 6 &&
        <MenuRow title="More Screenings" icon="cinema" disabled={busy} onClick={() => setRound((value) => value + 1)} />}
    </FlatDirectory>
    {cinema && options.length > 0 && <p className="play-empty">{cinemaVenue(life.character.city)} · {life.character.city}</p>}
    {selected && !outingModal && !life.pending && !life.notices.length && <DetailDialog
      title={selected.title}
      description={selected.description} mode="confirmation"
      eventCategory={cinema ? 'Cinema' : 'Entertainment'}
      variant="recreation"
      heroIcon={<Icon name={selected.icon} />}
      dismissDisabled={busy} onDismiss={() => { if (!busy) setSelected(undefined); }}>
      <div className="ent-confirm">
        {selected.subtitle && <p className="ent-confirm-subtitle">{selected.subtitle}</p>}
        <div className="recreation-cost-box">
          <p className="recreation-cost-main">
            <span className="recreation-cost-label">{selected.priceLabel}: </span>
            <strong className="recreation-cost-value">{money(selected.price)}</strong>
          </p>
          <p className={`recreation-cost-meta${!canAfford ? ' ent-confirm-short' : ''}`}>
            Your balance: {money(life.character.bank)}
          </p>
        </div>
        {selected.meta.length > 0 && <dl className="ent-confirm-meta">
          {selected.meta.map((entry) => (
            <div className="ent-confirm-meta-row" key={entry.label}>
              <dt>{entry.label}</dt>
              <dd>{entry.value}</dd>
            </div>
          ))}
        </dl>}
        {confirmRestriction && <p className={`recreation-notice${problem || !canAfford ? ' recreation-notice--error' : ''}`} role={problem ? 'alert' : 'status'}>
          {confirmRestriction}
        </p>}
        <div className="ent-confirm-actions">
          <Button kind="primary" className="recreation-submit" disabled={busy || changedQuote || !!currentSelection?.issue}
            onClick={() => void dispatch(selected.action).then((saved) => { if (saved) setSelected(undefined); })}>
            {selected.soloLabel}
          </Button>
          <Button icon="together" className="ent-confirm-secondary" disabled={busy} onClick={() => {
            clearMessage();
            const nextActivity: SharedContent | undefined = cinema ? 'cinema' : activity;
            const nextRef = selected.id;
            setSelected(undefined);
            setOutingModal({ activity: nextActivity, ref: nextRef });
          }}>Invite Someone</Button>
        </div>
      </div>
    </DetailDialog>}
    {outingModal && <RecreationTogetherDialog
      life={life}
      initialActivity={outingModal.activity}
      initialRef={outingModal.ref}
      onDismiss={() => setOutingModal(null)}
    />}
  </>;
}
