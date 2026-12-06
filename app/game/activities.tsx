import { appearanceLinks, personalStyleLinks, styleScreens } from '../../src/styleView';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Portrait } from '../../src/components/portrait';
import { DatingOptions } from '../../src/components/datingOptions';
import { IdentityOptions } from '../../src/components/identityOptions';
import { ActionButton, DataRow, Heading, Page, Section } from '../../src/components/ui';
import { mindAndBodyActivities, travelActivities, type ActivityControl } from '../../src/activityView';
import { dietControls, gymControls, legacyLifestylePage, lifestylePages, mindAndBodyQuickActions } from '../../src/lifestyleView';
import { socialActivityLinks } from '../../src/localSocialView';
import { canEditFace } from '../../src/engine/appearance';
import { intimacyGuests, intimacyIssue } from '../../src/engine/intimacy';
import { activitySkillCategories } from '../../src/skillView';
import { datingControls, hookupControl, socialRole } from '../../src/socialView';
import { useGame } from '../../src/stores/game';

export default function Activities() {
  const { screen: requestedPage } = useLocalSearchParams<{ screen?: string }>();
  const screen = legacyLifestylePage(requestedPage) ?? requestedPage;
  const { slot, busy, dispatch } = useGame();
  const [selected, select] = useState<string>();
  if (!slot) return null;
  const life = slot.life;

  function action(item: ActivityControl) {
    const detail = screen === 'diet' || screen === 'gym' ? [item.detail, item.issue].filter(Boolean).join(' · ') : item.issue ?? item.detail;
    return (
      <ActionButton key={item.label} icon={item.icon} label={item.label} compactDetail detail={detail}
        disabled={busy || !!item.issue} onPress={() => void dispatch(item.action)} />
    );
  }

  const backToMindAndBody = () => router.canGoBack() ? router.back() :
    router.replace({ pathname: '/game/activities', params: { screen: 'mind-body' } });
  if (screen === 'diet') return <Page inGame>
    <Heading title={lifestylePages.diet} back={backToMindAndBody} />
    <Section>{dietControls(life).map(action)}</Section>
  </Page>;
  if (screen === 'gym') {
    const { workouts, plans, management, membership } = gymControls(life);
    return <Page inGame>
      <Heading title={lifestylePages.gym} back={backToMindAndBody} />
      <Section title="Workouts">{workouts.map(action)}</Section>
      <Section title="Membership">
        {membership && <DataRow {...membership} />}
        {[...management, ...plans].map(action)}
      </Section>
    </Page>;
  }

  if (screen === 'mind-body') {
    const { rest, yoga } = mindAndBodyQuickActions(life);
    return <Page inGame>
      <Heading title="Mind & Body" back={() => router.canGoBack() ? router.back() : router.replace('/game/activities')} />
      <Section>
        {mindAndBodyActivities(life).filter(({ label }) => label === 'Take a Walk' || label === 'Meditate')
          .map((item) => action(item.label === 'Take a Walk' ? { ...item, label: 'Walk' } : item))}
        <ActionButton label="Library" icon="library" detail="Visit the public library"
          onPress={() => router.push({ pathname: '/game/social', params: { screen: 'local-library' } })} />
        <ActionButton label="Gym" icon="fitness" detail="Work out or manage your membership"
          onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'gym' } })} />
        <ActionButton label="Diet" icon="food" detail="Choose how you eat"
          onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'diet' } })} />
        {action(rest)}{action(yoga)}
        <ActionButton label="Therapy" icon="thoughts" detail="View mental health appointments"
          onPress={() => router.push({ pathname: '/game/doctor', params: { service: 'psychiatrist' } })} />
      </Section>
    </Page>;
  }

  if (screen === 'identity') return <Page inGame>
    <Heading title="Identity" back={() => router.canGoBack() ? router.back() : router.replace('/game/activities')} />
    <IdentityOptions life={life} />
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

  if (screen === 'love' || screen === 'dating-profile') {
    const groupIssue = intimacyIssue(life, { encounter: 'threesome' });
    return (
      <Page inGame>
        <Heading title="Love"
          back={() => router.canGoBack() ? router.back() : router.replace('/game/activities')} />
        <Section title="Discover"><DatingOptions life={life} controls={datingControls(life)} /></Section>
        <Section title="Casual Encounters">
          {action(hookupControl(life))}
          <ActionButton icon="classroom" label="Threesome" compactDetail detail={groupIssue ?? 'Invite two adults'}
            disabled={busy || !!groupIssue}
            onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'threesome' } })} />
        </Section>
        <Section title="Your Love Life">
          <ActionButton icon="loveLetter" label="My Love Life" detail="See your matches and partners"
            onPress={() => router.push({ pathname: '/game/love-life', params: { source: 'activities' } })} />
        </Section>
      </Page>
    );
  }

  return (
    <Page inGame>
      <Heading title="Activities" back={() => router.dismissTo('/game')} />
      <ActionButton icon="hat" label="Accessories" detail="Change what you wear"
        onPress={() => router.push({ pathname: '/game/personal-care', params: { screen: 'accessories' } })} />
      <ActionButton icon="person" label="Identity" detail="Define your identity"
        onPress={() => router.push({ pathname: '/game/activities', params: { screen: 'identity' } })} />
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
