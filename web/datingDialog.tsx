import { useState } from 'react';
import { datingAgeOptions, datingWorthOptions, defaultDatingPreferences } from '../src/engine/dating';
import type { DatingAppSource, DatingPreferences } from '../src/engine/dating';
import type { Life } from '../src/engine/types';
import { estate } from '../src/engine/wealth';
import { loveInterestLabel } from '../src/identityView';
import { money } from '../src/i18n/en';
import { datingApps } from '../src/socialView';
import { DetailDialog } from './detailDialog';
import { Button, Icon, Rows } from './ui';

export function DatingDialog({ source, life, busy, onClose, search }: {
  source: DatingAppSource; life: Life; busy: boolean; onClose: () => void; search: (preferences: DatingPreferences) => void;
}) {
  const [preferences, setPreferences] = useState<DatingPreferences>(defaultDatingPreferences);
  return <DetailDialog title={datingApps[source].label}
    description={`Set your preferences before searching for a match in ${life.character.city}.`} question="What kind of person are you looking for?" eventCategory="Love" variant="activity"
    titleIcon={<Icon name={datingApps[source].icon} />} onDismiss={onClose}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy) search(preferences);
    }}>
      <Rows items={[{ label: 'Dating interest', value: loveInterestLabel(life) },
        { label: 'Your Net Worth', value: money(estate(life).total) }]} />
      <label>Preferred Age
        <select value={preferences.age} onChange={(event) => setPreferences({ ...preferences, age: event.target.value as DatingPreferences['age'] })}>
          {Object.entries(datingAgeOptions).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>Preferred Net Worth
        <select value={preferences.netWorth} onChange={(event) => setPreferences({ ...preferences, netWorth: event.target.value as DatingPreferences['netWorth'] })}>
          {Object.entries(datingWorthOptions).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <Button type="submit" icon="search" kind="primary" disabled={busy}>Find a Date</Button>
    </form>
  </DetailDialog>;
}
