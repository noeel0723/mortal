import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DetailMeter, DetailModal } from '../../src/components/detailModal';
import { GiftPicker } from '../../src/components/giftPicker';
import { Portrait } from '../../src/components/portrait';
import { ActionButton, DataRow, Heading, Page, Section, shared } from '../../src/components/ui';
import { contactBondRows, contactConnectionGroups, contactHistory, contactMenus, contactProfileRows, contactRole, contactSpendTimeOptions,
  isRelationshipConflictAction, isSpendTimeAction, relationshipPayment } from '../../src/contactView';
import type { InteractionRow } from '../../src/contactView';
import { householdGroups } from '../../src/householdView';
import { communicationEnded, relationshipSatisfaction, relationshipStatus } from '../../src/engine/relationships';
import { genderLabels } from '../../src/data/veyra';
import { educationStatus } from '../../src/engine/academics';
import { giftIssue } from '../../src/engine/gifts';
import { playerGender } from '../../src/engine/identity';
import { findContact } from '../../src/engine/school';
import { profileHealthRows } from '../../src/healthView';
import { relationshipDialog, relationshipOverview } from '../../src/socialView';
import { money } from '../../src/i18n/en';
import type { RelationshipDialogKind } from '../../src/socialView';
import { useGame } from '../../src/stores/game';
import { space } from '../../src/theme/tokens';

export default function Person() {
  const { id, source } = useLocalSearchParams<{ id?: string; source?: string }>();
  const { slot, busy, dispatch } = useGame();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [spendTimeId, setSpendTimeId] = useState<string>();
  const [extraId, setExtraId] = useState<string>();
  const [selection, setSelection] = useState<{ person: string; kind: RelationshipDialogKind; round: number }>();
  const cinemaRound = useRef(0);
  const giftRound = useRef(0);
  const [giftShop, setGiftShop] = useState<{ person: string; round: number }>();
  const [expanded, setExpanded] = useState<{ person: string; title: string }>();
  const [confirmation, setConfirmation] = useState<{ person: string; item: InteractionRow }>();
  if (!slot) return null;
  const life = slot.life;
  const { character } = life;
  if (id === 'self') return <Page inGame>
    <Heading title="My Profile" subtitle={`${character.firstName} ${character.lastName}`}
      back={() => router.canGoBack() ? router.back() : router.dismissTo('/game')} />
    <View style={{ alignItems: 'center' }}>
      <Portrait appearance={character.appearance} age={character.age} gender={character.gender} size={144} label="Your portrait" />
    </View>
    <Section title="About">
      <DataRow label={character.causeOfDeath ? 'Age at death' : 'Age'} value={character.age} />
      <DataRow label="Gender identity" value={genderLabels[playerGender(character)]} />
      <DataRow label="Birth city" value={character.birthCity} />
      <DataRow label="Current city" value={character.city} />
      <DataRow label="Year" value={life.year} />
      <DataRow label="Education" value={educationStatus(life)} />
      {profileHealthRows(life).map((row) => <DataRow key={row.label} {...row} />)}
    </Section>
    <ActionButton icon="tree" label="Family Tree" onPress={() => router.push('/game/family-tree')} />
    <ActionButton icon="world" label="World" detail="News, cities, and relocation" onPress={() => router.push('/game/world')} />
  </Page>;
  const person = findContact(life, id);
  const { relationship, remote, interactions } = person ? contactMenus(life, person) : { relationship: [], remote: [], interactions: [] };
  const overview = person ? relationshipOverview(life, person) : null;
  const memories = person ? contactHistory(life, person) : [];
  const showGift = person?.alive && !communicationEnded(life, person.id);
  const connections = person ? contactConnectionGroups(life, person, [...interactions, ...relationship, ...remote].map(({ label }) => label)) : [];
  const extras = connections.map(({ title, rows }) => ({ title, rows: rows.filter(({ action }) => !isSpendTimeAction(action)) }))
    .filter(({ rows }) => rows.length > 0);
  const time = person ? contactSpendTimeOptions(life, person, interactions) : [];
  const activities = interactions.filter(({ action }) => !isSpendTimeAction(action) && !isRelationshipConflictAction(action));
  const concerns = [...interactions, ...remote].filter(({ action }) => isRelationshipConflictAction(action));
  const communication = remote.filter(({ action }) => !isRelationshipConflictAction(action) &&
    !(action.type === 'relationship-care' && action.action === 'conversation'));
  const household = person ? householdGroups(life, person) : [];
  const giftUnavailable = person ? giftIssue(life, person) : null;
  const dialog = person && selection?.person === person.id ? relationshipDialog(life, person, selection.kind, selection.round) : undefined;
  const confirm = person && confirmation?.person === person.id ? confirmation.item : undefined;
  const payment = confirm && person ? relationshipPayment(life, person, confirm.action) : undefined;
  const runContactAction = (item: InteractionRow) => {
    if (person && relationshipPayment(life, person, item.action) !== undefined) setConfirmation({ person: person.id, item });
    else void dispatch(item.action);
  };
  const actionRow = (item: (typeof interactions)[number]) => <ActionButton key={item.label} icon={item.icon} label={item.label}
    detail={item.issue ?? item.detail} disabled={busy || !!item.issue} onPress={() => {
      if (item.dialog && person) setSelection({ person: person.id, kind: item.dialog, round: item.dialog === 'movie' ? cinemaRound.current++ : 0 });
      else runContactAction(item);
    }} />;
  return (
    <Page inGame>
      <Heading title={person ? contactRole(person, life) : 'Character'}
        back={() => source && router.canGoBack() ? router.back() : router.dismissTo('/game/relationships')} />
      {person ? <>
        <ActionButton icon="person" label={person.name} onPress={() => setProfileId(person.id)}
          leading={<Portrait appearance={person.appearance} age={person.age} gender={person.gender} />}
          detail={person.alive ? [`Age ${person.age}`, person.occupation, relationshipStatus(life, person)].filter(Boolean).join(' · ') : 'Deceased'} />
        {person.alive && <DetailMeter label="Relationship" value={relationshipSatisfaction(life, person)} />}
        {(time.length > 0 || activities.length > 0 || showGift) && <Section title="Activities">
          {time.length > 0 && <ActionButton icon="together" label="Spend Time Together" onPress={() => setSpendTimeId(person.id)} />}
          {activities.map(actionRow)}
          {showGift && <ActionButton icon="gift" label="Give a Gift" detail={giftUnavailable ?? undefined}
            disabled={busy || !!giftUnavailable} onPress={() => setGiftShop({ person: person.id, round: giftRound.current++ })} />}
        </Section>}
        {relationship.length > 0 && <Section title={person.role === 'Child' ? 'Parenting' : 'Love Life'}>
          {relationship.map(actionRow)}
        </Section>}
        {communication.length > 0 && <Section title="Relationship & Communication">{communication.map(actionRow)}</Section>}
        {(!!overview?.concerns.length || concerns.length > 0) && <Section title="Relationship Concerns">
          {overview?.concerns.map((row) => <DataRow key={row.label} {...row} />)}
          {concerns.map(actionRow)}
        </Section>}
        {extras.length > 0 && <ActionButton icon="options" label={extraId === person.id ? 'Hide Other Interactions' : 'More Interactions'}
          onPress={() => setExtraId(extraId === person.id ? undefined : person.id)} />}
        {extraId === person.id && extras.map(({ title, rows }) => <Section key={title} title={title}>
          {rows.map((item) => <ActionButton key={item.label} icon={item.icon} label={item.label} detail={item.issue ?? undefined}
            disabled={busy || !!item.issue} onPress={() => runContactAction(item)} />)}
        </Section>)}
        {household.map(({ title, summary, controls }) => {
          const open = expanded?.person === person.id && expanded.title === title;
          return <Section key={title} title={title}>
            <ActionButton icon="files" label={open ? 'Hide Options' : 'Manage Options'} detail={summary}
              onPress={() => setExpanded(open ? undefined : { person: person.id, title })} />
            {open && controls.map((item) => <ActionButton key={item.label} icon={item.icon} label={item.label}
              detail={item.issue ?? item.detail} disabled={busy || !!item.issue} onPress={() => runContactAction(item)} />)}
          </Section>;
        })}
        {dialog && <DetailModal title={dialog.title} open onDismiss={() => setSelection(undefined)}>
          {dialog.options.map((item) => <ActionButton key={item.label} icon={item.icon} label={item.label}
            detail={[item.detail, item.issue].filter(Boolean).join(' · ')} disabled={busy || !!item.issue}
            onPress={() => { setSelection(undefined); void dispatch(item.action); }} />)}
        </DetailModal>}
        {spendTimeId === person.id && <DetailModal title="Spend Time Together" open onDismiss={() => setSpendTimeId(undefined)}>
          {time.map(({ label, icon, detail, action }) => <ActionButton key={label} label={label} icon={icon} detail={detail} disabled={busy}
            onPress={() => void dispatch(action).then((saved) => { if (saved) setSpendTimeId(undefined); })} />)}
        </DetailModal>}
        {confirm && payment !== undefined && !life.pending && !life.notices.length && <DetailModal title={confirm.label} open onDismiss={() => setConfirmation(undefined)}>
          <Text style={shared.strong}>{person.name}</Text>
          <DataRow label="Cost" value={money(payment)} />
          <DataRow label="Your Balance" value={money(character.bank)} />
          <ActionButton icon={confirm.icon} label="Confirm" variant="primary" disabled={busy || character.bank < payment}
            onPress={() => { setConfirmation(undefined); void dispatch(confirm.action); }} />
        </DetailModal>}
        {giftShop?.person === person.id && <GiftPicker life={life} person={person} round={giftShop.round} busy={busy}
          onCancel={() => setGiftShop(undefined)} onGive={(gift) => {
            setGiftShop(undefined);
            void dispatch({ type: 'give-gift', person: person.id, gift });
          }} />}
        <DetailModal title="More Details" open={profileId === person.id} onDismiss={() => setProfileId(null)}>
          <View style={styles.identity}>
            <Portrait appearance={person.appearance} age={person.age} gender={person.gender} size={52} label={`Portrait of ${person.name}`} />
            <View style={styles.name}><Text style={shared.strong}>{person.name}</Text><Text style={shared.small}>{contactRole(person, life)}</Text></View>
          </View>
          {contactProfileRows(life, person).map((row) => <DataRow key={row.label} {...row} />)}
          <Section title="Your bond">{contactBondRows(person).map((row) => <DetailMeter key={row.label} {...row} />)}</Section>
          {!!overview?.concerns.length && <Section title="Relationship Concerns">
            {overview.concerns.map((row) => <DataRow key={row.label} {...row} />)}
          </Section>}
          {!!overview?.milestones.length && <Section title="Relationship Milestones">
            {overview.milestones.map((row) => <DataRow key={row.label} {...row} />)}
          </Section>}
          {memories.length > 0 && <Section title="Shared history">
            {memories.map(({ year, text }, index) => <DataRow key={index} label={String(year)} value={text} />)}
          </Section>}
        </DetailModal>
      </> : <Text style={shared.body}>This person couldn’t be found.</Text>}
    </Page>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  name: { flex: 1 },
});
