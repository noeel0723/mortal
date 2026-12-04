import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { DetailModal } from '../../src/components/detailModal';
import { Portrait } from '../../src/components/portrait';
import { ActionButton, DataRow, Feedback, Heading, Page, Section, shared } from '../../src/components/ui';
import { stylePreview, styleQuote } from '../../src/engine/personalStyle';
import { money } from '../../src/i18n/en';
import { useGame } from '../../src/stores/game';
import { careClinicalLink, defaultChoice, styleGroups, styleScreen, styleScreens } from '../../src/styleView';
import type { StyleRow } from '../../src/styleView';

export default function StyleCare() {
  const { screen, source } = useLocalSearchParams<{ screen?: string; source?: string }>();
  const { slot, dispatch, busy, problem, clearMessage } = useGame();
  const [selection, select] = useState<{ row: StyleRow; index: number }>();
  const [choosing, setChoosing] = useState(false);
  if (!slot) return null;
  const { life } = slot;
  const page = styleScreen(screen);
  const choice = selection?.row.choices[selection.index];
  const quote = choice && styleQuote(life, choice.action);
  const clinical = careClinicalLink(page);
  const fromAccessories = page === 'wardrobe' && source === 'accessories';
  return <Page inGame>
    <Heading title={fromAccessories ? 'Outfit' : styleScreens[page]} back={() => {
      if (router.canGoBack()) router.back();
      else if (fromAccessories) router.replace({ pathname: '/game/personal-care', params: { screen: 'accessories' } });
      else router.replace('/game/activities');
    }} />
    {page === 'my-appearance' && <View style={{ alignItems: 'center' }}>
      <Portrait appearance={life.character.appearance} age={life.character.age} gender={life.character.gender} size={132} label="Current portrait" />
    </View>}
    {styleGroups(life, page).map(({ title, rows, values }) => <Section key={title} title={title}>
      {values?.map((value, index) => <DataRow key={`${index}-${value.label}`} {...value} />)}
      {rows?.map((row) => <ActionButton key={row.title} icon={row.icon} label={row.title} detail={row.detail} compactDetail
        onPress={() => { clearMessage(); setChoosing(false); select({ row, index: defaultChoice(life, row) }); }} />)}
    </Section>)}
    {clinical && <ActionButton label={clinical === 'Dental Care' ? 'Dental Care in Doctors' : clinical} icon="medical"
      onPress={() => router.push('/game/doctor')} />}
    {!!selection && !!choice && !!quote && !life.notices.length && !life.pending &&
      <DetailModal title={selection.row.title} open onDismiss={() => { if (!busy) select(undefined); }}>
        {selection.row.visual && <View style={{ alignItems: 'center' }}>
          <Portrait appearance={stylePreview(life, choice.action)} age={life.character.age} gender={life.character.gender} size={120} label="Style preview" />
        </View>}
        <Text style={shared.body}>{selection.row.detail}</Text>
        {selection.row.choices.length > 1 && <>
          <ActionButton icon="options" label={choice.label} detail="Change selection" onPress={() => setChoosing(!choosing)} />
          {choosing && selection.row.choices.map((item, index) => <ActionButton key={item.label}
            icon={index === selection.index ? 'accept' : selection.row.icon} label={item.label} selected={index === selection.index}
            onPress={() => { select({ ...selection, index }); setChoosing(false); }} />)}
        </>}
        {quote.fee > 0 && <DataRow label="Total" value={money(quote.fee)} />}
        {quote.issue && <Text style={shared.small}>{quote.issue}</Text>}
        <Feedback error={problem} />
        <ActionButton icon="accept" variant="primary" label={selection.row.choices.length > 1 ? 'Confirm' : choice.label}
          disabled={busy || !!quote.issue} onPress={() => void dispatch(choice.action).then((ok) => { if (ok) select(undefined); })} />
      </DetailModal>}
  </Page>;
}
