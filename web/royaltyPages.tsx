import { useState } from 'react';
import { countryOf } from '../src/data/geography';
import {
  royalDecreeSpecs,
  royalHouseByCountry,
  royalRankSpecs,
  royalTitleFor,
} from '../src/data/royalty';
import {
  activeRoyalty,
  canAscendThrone,
  royalDisplayTitle,
  royalGalaIssue,
} from '../src/engine/royalty';
import { royalDecrees } from '../src/engine/royaltyTypes';
import type { RoyalDecree } from '../src/engine/royaltyTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, FlatDirectory, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const royaltyPageTitles = {
  royalty: 'Royalty & Aristocracy',
} as const;

export function RoyaltyPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [decreeOpen, setDecreeOpen] = useState(false);
  const [selectedDecree, setSelectedDecree] = useState<RoyalDecree>('national-holiday');
  const [abdicateOpen, setAbdicateOpen] = useState(false);

  const roy = activeRoyalty(life);
  const title = royalDisplayTitle(life);
  const country = countryOf(life.character.city);
  const localHouse = royalHouseByCountry[country] ?? royalHouseByCountry.veyra;

  if (roy && title) {
    const rankSpec = royalRankSpecs[roy.rank];
    const didService = roy.lastServiceYear === life.year;
    const didDecree = roy.lastDecreeYear === life.year;
    const didBanquet = roy.lastBanquetYear === life.year;
    const ascendReady = canAscendThrone(life);
    const decreeSpec = royalDecreeSpecs[selectedDecree];

    return <>
      <CatalogProfile
        life={life}
        label="Active Royal Title"
        title={`${title} · ${roy.houseName}`}
        icon="crown"
        detail={`${rankSpec.label} · ${money(roy.stipendAnnual)}/yr stipend`}
        category="Royalty"
        description={`Representing ${roy.houseName}. Maintain Public Respect, issue decrees, and uphold royal prestige.`}
        details={<Rows items={[
          { label: 'Title', value: title },
          { label: 'Royal house', value: roy.houseName },
          { label: 'Origin', value: roy.origin === 'birth' ? 'Royal Birthright' : 'Royal Marriage' },
          { label: 'Annual stipend', value: life.character.age >= 18 ? `${money(roy.stipendAnnual)}/yr (tax-free)` : `Starts at age 18 (${money(roy.stipendAnnual)}/yr)` },
          { label: 'Years in court', value: `${roy.yearsReigned} yr${roy.yearsReigned === 1 ? '' : 's'}` },
          { label: 'Public Respect', value: `${roy.respect}%` },
          { label: 'Public services', value: roy.publicServices },
          { label: 'Decrees issued', value: roy.decreesIssued },
        ]} />}
      />

      <PageGroup title="Public Standing">
        <MenuRow icon="crown" title="Public Respect" detail={roy.respect < 25 ? 'Risk of losing title!' : 'Nationwide approval.'}>
          <PageMeter label="Respect" value={roy.respect} tone="metric" />
        </MenuRow>
      </PageGroup>

      <PageGroup title="Royal Duties">
        <MenuRow
          icon="support"
          title="Perform Public Service"
          detail={didService ? 'Completed this year.' : 'Charity visits and royal patronage (+Public Respect).'}
          disabled={busy || didService}
          onClick={() => void dispatch({ type: 'royalty-service' })}
        />
        <MenuRow
          icon="bonds"
          title="Issue Royal Decree"
          detail={didDecree ? 'Issued a decree this year.' : 'Declare a holiday, fund arts, or adjust palace budget.'}
          opensDialog
          disabled={busy || didDecree || life.character.age < 18}
          onClick={() => { clearMessage(); setDecreeOpen(true); }}
        />
        <MenuRow
          icon="party"
          title="Host Royal Banquet"
          detail={didBanquet ? 'Hosted a banquet this year.' : 'Entertain diplomats & nobility (+Respect & Fame).'}
          disabled={busy || didBanquet || life.character.age < 18}
          onClick={() => void dispatch({ type: 'royalty-banquet' })}
        />
        {roy.rank === 'prince' && (
          <MenuRow
            icon="crown"
            title="Ascend to the Throne"
            detail={ascendReady ? 'Claim the crown as reigning Monarch!' : 'Requires Age 30+ and 60%+ Public Respect.'}
            disabled={busy || !ascendReady}
            onClick={() => void dispatch({ type: 'royalty-ascend' })}
          />
        )}
        <MenuRow
          icon="exit"
          title="Abdicate Title"
          detail="Step down from royalty and return to private life."
          opensDialog
          disabled={busy || life.character.age < 18}
          onClick={() => { clearMessage(); setAbdicateOpen(true); }}
        />
      </PageGroup>

      <Feedback error={problem} />

      {decreeOpen && (
        <DetailDialog
          title="Issue Royal Decree"
          description="Select a proclamation to enact across the realm."
          eventCategory="Royalty"
          titleIcon={<Icon name="crown" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={() => setDecreeOpen(false)}
        >
          <form
            className="activity-form field-grid"
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy) {
                void dispatch({ type: 'royalty-decree', decree: selectedDecree }).then((ok) => {
                  if (ok) setDecreeOpen(false);
                });
              }
            }}
          >
            <label>
              Decree
              <select value={selectedDecree} onChange={(e) => setSelectedDecree(e.target.value as RoyalDecree)}>
                {royalDecrees.map((id) => (
                  <option key={id} value={id}>{royalDecreeSpecs[id].title}</option>
                ))}
              </select>
            </label>
            <Rows items={[
              { label: 'Effect', value: decreeSpec.shortDesc },
              { label: 'Public Respect', value: `${decreeSpec.respectDelta >= 0 ? '+' : ''}${decreeSpec.respectDelta}%` },
            ]} />
            <Button type="submit" kind="primary" disabled={busy}>
              Issue Decree
            </Button>
          </form>
        </DetailDialog>
      )}

      {abdicateOpen && (
        <DetailDialog
          title="Abdicate Royal Title"
          description={`Give up your title as ${title} of ${roy.houseName} and forfeit future royal stipends?`}
          eventCategory="Royalty"
          titleIcon={<Icon name="crown" />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={() => setAbdicateOpen(false)}
        >
          <Button
            kind="primary"
            disabled={busy}
            onClick={() => void dispatch({ type: 'royalty-abdicate' }).then((ok) => { if (ok) setAbdicateOpen(false); })}
          >
            Confirm Abdication
          </Button>
        </DetailDialog>
      )}
    </>;
  }

  // Not active royalty: Royal Courtship / High Society entry
  const galaIssue = royalGalaIssue(life);
  const former = life.royalty;
  const formerTitle = former ? royalTitleFor(former.country, former.rank, life.character.gender) : null;

  return <>
    <CatalogProfile
      life={life}
      label="Royalty and High Society"
      title={localHouse.houseName}
      icon="crown"
      detail={formerTitle ? `Former ${formerTitle} (${former?.endReason ?? 'ended'})` : 'High Society & Royal Courtship'}
      category="Royalty"
      description={`Rub shoulders with nobility of ${localHouse.houseName} at exclusive galas for a chance to marry into Royalty.`}
      details={<Rows items={[
        { label: 'Royal house', value: localHouse.houseName },
        { label: 'Invite requirements', value: 'Looks 70%+, Fame 40%+, or $500,000+ Net Worth' },
        { label: 'Tip', value: 'You can also start a New Life born directly into Royalty.' },
      ]} />}
    />

    <FlatDirectory label="Royal courtship">
      <MenuRow
        icon="crown"
        title="Attend Royal Gala"
        detail={galaIssue ?? `Meet an eligible noble of ${localHouse.houseName} and marry into Royalty.`}
        disabled={busy || !!galaIssue}
        onClick={() => void dispatch({ type: 'royalty-gala' })}
      />
    </FlatDirectory>

    <Feedback error={problem} />
  </>;
}
