import { appearanceLinks, personalStyleLinks, styleScreens } from '../../src/styleView';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Portrait } from '../../src/components/portrait';
import { DatingOptions, DatingProfileEditor } from '../../src/components/datingOptions';
import { DetailMeter, DetailModal } from '../../src/components/detailModal';
import { ActionButton, DataRow, Heading, Page, Section } from '../../src/components/ui';
import { cinemaOptions, opensCinema, travelActivities, type ActivityControl } from '../../src/activityView';
import { lifestyleDetails, lifestylePages, mindAndBodyGroups } from '../../src/lifestyleView';
import type { LifestyleGroup, LifestylePage } from '../../src/lifestyleView';
import { socialActivityLinks } from '../../src/localSocialView';
import { canEditFace } from '../../src/engine/appearance';
import { intimacyGuests, intimacyIssue } from '../../src/engine/intimacy';
import { activitySkillCategories } from '../../src/skillView';
import { datingControls, hookupControl, socialRole } from '../../src/socialView';
import { useGame } from '../../src/stores/game';

export default function Activities() {
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  const { slot, busy, dispatch } = useGame();
  const [selected, select] = useState<string>();
  const [cinemaRound, setCinemaRound] = useState<number>();
  const nextCinemaRound = useRef(0);
  if (!slot) return null;
  const life = slot.life;

  function action(item: ActivityControl) {
    return (
      <ActionButton key={item.label} icon={item.icon} label={item.label} compactDetail detail={item.issue ?? item.detail}
        disabled={busy || !!item.issue} onPress={() => {
          if (opensCinema(item)) setCinemaRound(nextCinemaRound.current++);
          else void dispatch(item.action);
        }} />
    );
  }

  const wellbeingGroup = ({ title, rows, links, values }: LifestyleGroup) => <Section key={title} title={title}>
    {values?.map((row) => <DataRow key={row.label} {...row} />)}
    {rows?.map(action)}
    {links?.map((item) => <ActionButton key={item.page} icon={item.icon} label={item.label} detail={item.detail} onPress={() =>
      item.page === 'doctor' ? router.push('/game/doctor') : router.push({ pathname: '/game/activities', params: { screen: item.page } })} />)}
  </Section>;
  const cinema = cinemaRound !== undefined && <DetailModal title="Cinema Tickets" open onDismiss={() => setCinemaRound(undefined)}>
    {cinemaOptions(life, cinemaRound).map((item) => <ActionButton key={item.label} icon={item.icon} label={item.label}
      detail={[item.detail, item.issue].filter(Boolean).join(' · ')} disabled={busy || !!item.issue}
      onPress={() => { setCinemaRound(undefined); void dispatch(item.action); }} />)}
  </DetailModal>;

  if (screen && Object.hasOwn(lifestylePages, screen)) {
    const page = screen as LifestylePage;
    const history = life.lifestyle?.history.slice(-8) ?? [];
    return <Page inGame>
      <Heading title={lifestylePages[page]} back={() => router.canGoBack() ? router.back() :
        router.replace({ pathname: '/game/activities', params: { screen: 'mind-body' } })} />
      {page === 'wellbeing-history' && history.length > 0 && <Section title="Recent Physical Conditioning">
        {history.map((entry) => <DetailMeter key={entry.year} label={String(entry.year)} value={entry.conditioning} />)}
      </Section>}
      {lifestyleDetails(life, page).map(wellbeingGroup)}
      {cinema}
    </Page>;
  }

  if (screen === 'dating-profile') return <Page inGame>
    <Heading title="Dating Profile" back={() => router.canGoBack() ? router.back() :
      router.replace({ pathname: '/game/activities', params: { screen: 'love' } })} />
    <DatingProfileEditor life={life} />
  </Page>;

  if (screen === 'threesome') {
    const candidates = intimacyGuests(life);
    const first = candidates.find(({ id }) => id === selected);
    const issue = intimacyIssue(life, { encounter: 'threesome' });
    return <Page inGame>
      <Heading title="Threesome" back={() => router.canGoBack() ? router.back() :
        router.replace({ pathname: '/game/activities', params: { screen: 'love' } })} />
      <Section title={first ? 'Choose Second Guest' : 'Choose First Guest'} detail={life.pending ? undefined : issue ?? undefined}>
        {first && <ActionButton icon="person" label="Change First Guest" detail={first.name} disabled={busy} onPress={() => select(undefined)} />}
        {(first ? intimacyGuests(life, first) : candidates).map((person) =>
          <ActionButton key={person.id} icon="person" label={person.name} detail={socialRole(life, person)}
            leading={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} size={36} />}
            disabled={busy || !!issue} onPress={() => {
              if (!first) select(person.id);
              else void dispatch({ type: 'intimacy', encounter: 'threesome', first: first.id, second: person.id })
                .then((success) => { if (success) select(undefined); });
            }} />)}
      </Section>
    </Page>;
  }

  if (screen === 'love' || screen === 'mind-body') {
    const love = screen === 'love';
    const groupIssue = love ? intimacyIssue(life, { encounter: 'threesome' }) : null;
    return (
      <Page inGame>
        <Heading title={love ? 'Love' : 'Mind & Body'}
          back={() => router.canGoBack() ? router.back() : router.replace('/game/activities')} />
        {love ? <Section title="Discover"><DatingOptions life={life} controls={datingControls(life)} /></Section> : mindAndBodyGroups(life).map(wellbeingGroup)}
        {!love && cinema}
        {love && <Section title="Casual Encounters">
          {action(hookupControl(life))}
          <ActionButton icon="classroom" label="Threesome" compactDetail detail={groupIssue ?? 'Invite two adults'}
            disabled={busy || !!groupIssue}
            onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'threesome' } })} />
        </Section>}
        {love && <Section title="Your Love Life">
          <ActionButton icon="person" label="Dating Profile" detail="Edit your dating preferences"
            onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'dating-profile' } })} />
          <ActionButton icon="loveLetter" label="My Love Life" detail="See your matches and partners"
            onPress={() => router.push({ pathname: '/game/love-life', params: { source: 'activities' } })} />
        </Section>}
      </Page>
    );
  }

  return (
    <Page inGame>
      <Heading title="Activities" back={() => router.dismissTo('/game')} />
      <Section title="Love">
        <ActionButton icon="health" label="Love" compactDetail detail="Meet someone new"
          onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'love' } })} />
      </Section>
      <Section title="Healthcare">
        <ActionButton icon="medical" label="Doctors" compactDetail detail="Get medical care" onPress={() => router.push('/game/doctor')} />
      </Section>
      {!life.character.causeOfDeath && <Section title="Appearance">
        {appearanceLinks.slice(0, 1).map(({ screen, icon, detail }) => <ActionButton key={screen} icon={icon} label={styleScreens[screen]} compactDetail detail={detail}
          onPress={() => router.push({ pathname: '/game/style-care', params: { screen } })} />)}
        <ActionButton icon="hair" label={canEditFace(life.character.age) ? 'Customize Appearance' : 'Change Hairstyle'}
          onPress={() => router.push('/game/appearance')} />
        <ActionButton icon="hat" label="Accessories" compactDetail detail="Try hats and glasses"
          onPress={() => router.push({ pathname: '/game/personal-care', params: { screen: 'accessories' } })} />
        {appearanceLinks.slice(1).map(({ screen, icon, detail }) => <ActionButton key={screen} icon={icon} label={styleScreens[screen]} compactDetail detail={detail}
          onPress={() => router.push({ pathname: '/game/style-care', params: { screen } })} />)}
      </Section>}
      <Section title="Wellbeing">
        <ActionButton icon="meditation" label="Mind & Body" compactDetail detail="Rest, exercise, and unwind"
          onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'mind-body' } })} />
      </Section>
      {!life.character.causeOfDeath && <Section title="Personal Care">
        {personalStyleLinks.map(({ screen, icon, detail }) => <ActionButton key={screen} icon={icon} label={styleScreens[screen]} compactDetail detail={detail}
          onPress={() => router.push({ pathname: '/game/style-care', params: { screen } })} />)}
        <ActionButton icon="surgery" label="Plastic Surgery" compactDetail detail="Consult about an elective procedure"
          onPress={() => router.push({ pathname: '/game/personal-care', params: { screen: 'plastic-surgery' } })} />
      </Section>}
      <Section title="Family Services">
        <ActionButton icon="adoption" label="Adoption" compactDetail detail="Meet children available for adoption"
          onPress={() => router.push({ pathname: '/game/personal-care', params: { screen: 'adoption' } })} />
      </Section>
      <Section title="Social Activities">
        {socialActivityLinks(life).map(({ label, icon, detail, issue, route }) =>
          <ActionButton key={label} label={label} icon={icon ?? 'person'} compactDetail detail={issue ?? detail} disabled={!!issue}
            onPress={() => router.push({ pathname: '/game/social', params: { screen: route.page } })} />)}
      </Section>
      <Section title="Skill Training">
        {activitySkillCategories.map(({ category, label, icon }) => <ActionButton key={category} icon={icon} label={label}
          onPress={() => router.push({ pathname: '/game/skills', params: { category } })} />)}
      </Section>
      <Section title="Finance">
        <ActionButton icon="work" label="Loans & Debts" compactDetail detail="Review loans and repayments"
          onPress={() => router.push({ pathname: '/game/wealth', params: { screen: 'loans' } })} />
      </Section>
      <Section title="Travel">{travelActivities(life).map(action)}</Section>
    </Page>
  );
}
