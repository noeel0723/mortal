import { router } from 'expo-router';
import { ActionButton, DataRow, Heading, Page, Section } from '../../src/components/ui';
import { backgroundLabels, talentLabels } from '../../src/data/veyra';
import { stats } from '../../src/engine/types';
import { statLabels } from '../../src/i18n/en';
import { useGame } from '../../src/stores/game';
import { lifestyleFacts } from '../../src/lifestyleView';
import { healthcareFacts } from '../../src/medicalView';

export default function Statistics() {
  const life = useGame((state) => state.slot?.life);
  if (!life) return null;
  const { character } = life;
  return (
    <Page inGame>
      <Heading title="Life Statistics" subtitle={`${character.firstName} ${character.lastName}`} back={() => router.dismissTo('/game')} />
      <Section title="Personal Growth"><ActionButton icon="study" label="My Skills" onPress={() => router.push('/game/skills')} /></Section>
      <Section title="Lifestyle"><ActionButton icon="history" label="Wellbeing History" onPress={() =>
        router.push({ pathname: '/game/activities', params: { screen: 'wellbeing-history' } })} />
        {lifestyleFacts(life).map((row) => <DataRow key={row.label} {...row} />)}</Section>
      {!!healthcareFacts(life).length && <Section title="Healthcare">{healthcareFacts(life).map((row) => <DataRow key={row.label} {...row} />)}</Section>}
      <Section title="Attributes">
        {stats.map((stat) => <DataRow label={statLabels[stat]} value={`${character.attributes[stat]}%`} key={stat} />)}
      </Section>
      <Section title="Background">
        <DataRow label="Personality" value={character.personality} />
        <DataRow label="Natural talent" value={character.talent ? talentLabels[character.talent] : 'None'} />
        <DataRow label="Family background" value={backgroundLabels[character.background]} />
      </Section>
    </Page>
  );
}
