import { useState } from 'react';
import {
  actingRoleSpecs,
  agentTierSpecs,
  certificationLabels,
  contentTierSpecs,
  fameTierLabel,
  fameTrackCatalog,
  labelTiers,
  musicTitleSuggestions,
  releaseFormatSpecs,
  tourSpecs,
} from '../src/data/fame';
import {
  actingPayQuote,
  actingSkillScore,
  activeAgentTier,
  charityGalaCost,
  contentCostQuote,
  creatorSkillScore,
  endorsementQuote,
  fameActionIssue,
  fameMinimumAge,
  fameReadiness,
  fameWeeklyHours,
  formatFollowers,
  labelAdvanceQuote,
  memoirAdvanceQuote,
  merchCostQuote,
  merchRevenueQuote,
  musicSkillScore,
  projectedFameRoyalties,
  releaseCostQuote,
  sponsorshipQuote,
  totalCareerWeeklyHours,
  tourGrossQuote,
} from '../src/engine/fame';
import {
  actingRoleTiers,
  agentTiers,
  contentTiers,
  creatorNiches,
  fameTracks,
  musicGenres,
  releaseFormats,
  tourTiers,
} from '../src/engine/fameTypes';
import type {
  CreatorNiche,
  FameTrack,
  MusicGenre,
  ReleaseFormat,
} from '../src/engine/fameTypes';
import { characterName } from '../src/engine/personNames';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { CatalogProfile, MenuRow, PageGroup, PageMeter } from './playDirectory';
import { Button, Feedback, Icon, Rows } from './ui';

export const famePageTitles = {
  fame: 'Fame & Entertainment',
} as const;

export function FamePage({ life }: { life: Life }) {
  const { busy, dispatch, problem } = useGame();
  const state = life.fame;
  const [launchTrack, setLaunchTrack] = useState<FameTrack | null>(null);
  const [stageName, setStageName] = useState(() => characterName(life.character));
  const [genre, setGenre] = useState<MusicGenre>('Pop');
  const [niche, setNiche] = useState<CreatorNiche>('Lifestyle & Vlog');

  const [dialog, setDialog] = useState<
    | 'release'
    | 'label'
    | 'tour'
    | 'discography'
    | 'audition'
    | 'agent'
    | 'filmography'
    | 'post'
    | 'sponsor'
    | 'merch'
    | 'pr'
    | 'switch'
    | 'awards'
    | null
  >(null);
  const [releaseFormat, setReleaseFormat] = useState<ReleaseFormat>('single');
  const [releaseTitle, setReleaseTitle] = useState<string>(musicTitleSuggestions[0]);
  const [releaseGenre, setReleaseGenre] = useState<MusicGenre>(state?.music?.genre ?? 'Pop');

  if (life.character.age < fameMinimumAge) {
    return (
      <CatalogProfile
        life={life}
        label="Fame & Entertainment"
        title="Fame & Entertainment"
        icon="star"
        detail={`Unlocks at age ${fameMinimumAge} (${fameMinimumAge - life.character.age} ${fameMinimumAge - life.character.age === 1 ? 'year' : 'years'} remaining)`}
        category="Entertainment"
        description="Music, Acting, and Digital Creator careers unlock at age 16."
        details={<Rows items={[
          { label: 'Current age', value: life.character.age },
          { label: 'Unlock age', value: fameMinimumAge },
          { label: 'Music readiness', value: `${musicSkillScore(life)}%` },
          { label: 'Acting readiness', value: `${actingSkillScore(life)}%` },
          { label: 'Creator readiness', value: `${creatorSkillScore(life)}%` },
        ]} />}
      />
    );
  }

  if (!state) {
    const mediaDemand = life.world.industries['Creative & Media']?.demand ?? 56;
    const starAppeal = Math.round((life.character.attributes.looks + life.character.attributes.charisma) / 2);
    const launchReadiness = launchTrack ? fameReadiness(life, launchTrack) : null;
    const launchAction = launchTrack
      ? {
        type: 'fame-start' as const,
        track: launchTrack,
        stageName,
        ...(launchTrack === 'musician' ? { genre } : {}),
        ...(launchTrack === 'creator' ? { niche } : {}),
      }
      : undefined;
    const launchErr = launchAction ? fameActionIssue(life, launchAction) : null;

    return <>
      <CatalogProfile
        life={life}
        label="Fame & Entertainment"
        title="Fame & Entertainment"
        icon="star"
        detail={`3 Career Paths · Media Demand ${mediaDemand}%`}
        category="Entertainment"
        description="Choose Music, Film & TV, or Digital Creator and rise to stardom."
        details={<Rows items={[
          { label: 'Creative & Media demand', value: `${mediaDemand}%` },
          { label: 'Star appeal', value: `${starAppeal}%` },
          { label: 'Music readiness', value: `${musicSkillScore(life)}%` },
          { label: 'Acting readiness', value: `${actingSkillScore(life)}%` },
          { label: 'Creator readiness', value: `${creatorSkillScore(life)}%` },
          { label: 'Charisma / Looks', value: `${life.character.attributes.charisma}% / ${life.character.attributes.looks}%` },
        ]} />}
      />

      <PageGroup title="Choose Your Entertainment Track">
        {fameTracks.map((track) => {
          const meta = fameTrackCatalog[track];
          const ready = fameReadiness(life, track);
          return (
            <MenuRow
              key={track}
              icon={meta.icon}
              title={meta.name}
              detail={`Talent ${ready.talent}% · Breakout ${ready.breakout}%`}
              opensDialog
              disabled={busy}
              onClick={() => {
                setStageName(characterName(life.character));
                setLaunchTrack(track);
              }}
            />
          );
        })}
      </PageGroup>

      {launchTrack && launchReadiness && launchAction && (
        <DetailDialog
          title={`Debut as ${fameTrackCatalog[launchTrack].name}`}
          description={fameTrackCatalog[launchTrack].description}
          eventCategory="Entertainment"
          titleIcon={<Icon name={fameTrackCatalog[launchTrack].icon} />}
          mode="selection"
          variant="activity"
          dismissDisabled={busy}
          onDismiss={() => setLaunchTrack(null)}
          actions={
            <div className="event-options">
              <Button icon="star" kind="primary" disabled={busy || !!launchErr}
                onClick={() => void dispatch(launchAction).then((ok) => { if (ok) setLaunchTrack(null); })}>
                Launch Career
              </Button>
              <Button icon="close" kind="quiet" disabled={busy} onClick={() => setLaunchTrack(null)}>Cancel</Button>
            </div>
          }
        >
          <div className="biz-dialog-meters">
            <PageMeter label="Talent Readiness" value={launchReadiness.talent} tone="metric" />
            <PageMeter label="Star Appeal" value={launchReadiness.appeal} tone="metric" />
            <PageMeter label="Market Trend" value={launchReadiness.trend} tone="metric" />
            <PageMeter label="Breakout Odds" value={launchReadiness.breakout} tone="metric" />
          </div>
          <div className="biz-form">
            <label htmlFor="fame-stage-name">{launchTrack === 'creator' ? 'Creator brand / handle' : 'Stage name'}</label>
            <input
              id="fame-stage-name"
              type="text"
              maxLength={36}
              value={stageName}
              onChange={(event) => setStageName(event.target.value)}
              placeholder="Enter stage name"
            />
            {launchTrack === 'musician' && (
              <>
                <label htmlFor="fame-genre">Primary music genre</label>
                <select id="fame-genre" value={genre} onChange={(e) => setGenre(e.target.value as MusicGenre)}>
                  {musicGenres.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </>
            )}
            {launchTrack === 'creator' && (
              <>
                <label htmlFor="fame-niche">Content niche</label>
                <select id="fame-niche" value={niche} onChange={(e) => setNiche(e.target.value as CreatorNiche)}>
                  {creatorNiches.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </>
            )}
          </div>
          {launchErr && <p className="healthcare-hint">{launchErr}</p>}
          <Feedback error={problem} />
        </DetailDialog>
      )}
    </>;
  }

  const track = state.activeTrack;
  const trackMeta = track ? fameTrackCatalog[track] : null;
  const tierLabel = fameTierLabel(state.fame);
  const royalties = projectedFameRoyalties(life);
  const agentTier = activeAgentTier(life);
  const totalHours = totalCareerWeeklyHours(life);
  const releaseAction = { type: 'fame-release' as const, format: releaseFormat, title: releaseTitle, genre: releaseGenre };
  const releaseErr = fameActionIssue(life, releaseAction);

  return <>
    <CatalogProfile
      life={life}
      label={`${state.stageName} celebrity profile`}
      title={state.stageName}
      icon={trackMeta?.icon ?? 'star'}
      detail={`${tierLabel} · ${trackMeta ? trackMeta.name : 'On Hiatus'} · ${formatFollowers(state.followers)} followers`}
      value={`Fame ${state.fame}%`}
      category="Entertainment"
      description={`${state.stageName}’s career metrics and public standing.`}
      details={<Rows items={[
        { label: 'Fame tier', value: `${tierLabel} (${state.fame}%)` },
        { label: 'Active track', value: trackMeta?.name ?? 'Stepped back' },
        { label: 'Followers', value: formatFollowers(state.followers) },
        { label: 'Public image', value: `${state.publicImage}%` },
        { label: 'Scandal heat', value: `${state.scandalHeat}%` },
        { label: 'Audience hype', value: `${state.hype}%` },
        { label: 'Weekly schedule', value: totalHours >= 72 ? `${fameWeeklyHours(life)} hr/wk (${totalHours} total · Overworked)` : `${fameWeeklyHours(life)} hr/wk` },
        { label: 'Est. royalties', value: money(royalties) },
        { label: 'Career earnings', value: money(state.careerEarnings) },
        { label: 'Major awards', value: state.awards.length },
      ]} />}
    >
      <span className="biz-row-meters">
        <PageMeter label="Fame" value={state.fame} tone="metric" />
      </span>
    </CatalogProfile>

    {track === 'musician' && state.music && (
      <PageGroup title="Music Career">
        <MenuRow icon="singing" title="Drop Single or Album"
          detail={`${state.music.genre} · Single ${money(releaseCostQuote(life, 'single'))} · Album ${money(releaseCostQuote(life, 'album'))}`}
          opensDialog onClick={() => { setReleaseGenre(state.music!.genre); setDialog('release'); }} />
        <MenuRow icon="files" title="Record Label"
          detail={state.music.label
            ? `${state.music.label.name} · until ${state.music.label.endsYear}`
            : 'Independent (82% split)'}
          opensDialog onClick={() => setDialog('label')} />
        <MenuRow icon="vacation" title="Headline a Tour"
          detail={`${state.music.toursCompleted} tours · Club, Arena & Stadium`}
          opensDialog onClick={() => setDialog('tour')} />
        <MenuRow icon="music" title="Discography & Charts"
          detail={state.music.releases.length
            ? `${state.music.releases.length} releases · Peak #${Math.min(...state.music.releases.map((r) => r.chartPeak))}`
            : 'No releases yet'}
          opensDialog onClick={() => setDialog('discography')} />
      </PageGroup>
    )}

    {track === 'actor' && state.acting && (
      <PageGroup title="Acting Career">
        <MenuRow icon="acting" title="Audition for Roles"
          detail={`Readiness ${actingSkillScore(life)}% · Indie to Blockbuster`}
          opensDialog onClick={() => setDialog('audition')} />
        <MenuRow icon="career" title="Talent Agency"
          detail={agentTier ? agentTierSpecs[agentTier].name : 'Unrepresented · Sign an agent'}
          opensDialog onClick={() => setDialog('agent')} />
        <MenuRow icon="cinema" title="Filmography"
          detail={state.acting.credits.length ? `${state.acting.credits.length} credits` : 'No credits yet'}
          opensDialog onClick={() => setDialog('filmography')} />
      </PageGroup>
    )}

    {track === 'creator' && state.creator && (
      <PageGroup title="Creator Channel">
        <MenuRow icon="camera" title="Publish Content Drop"
          detail={`${state.creator.handle} · ${state.creator.viralHits} viral hits`}
          opensDialog onClick={() => setDialog('post')} />
        <MenuRow icon="bank" title="Brand Sponsorships"
          detail={state.followers >= 5_000 || state.fame >= 12
            ? `Est. ${money(sponsorshipQuote(life))} · ${state.creator.sponsorships} deals`
            : 'Needs 5K followers or 12% Fame'}
          opensDialog onClick={() => setDialog('sponsor')} />
        <MenuRow icon="gift" title="Drop Merch Line"
          detail={state.followers >= 2_500 || state.fame >= 10
            ? `Est. ${money(merchRevenueQuote(life))} · ${state.creator.merchDrops ?? 0} drops`
            : 'Needs 2.5K followers or 10% Fame'}
          opensDialog onClick={() => setDialog('merch')} />
      </PageGroup>
    )}

    <PageGroup title="Celebrity & Public Image">
      <MenuRow icon="megaphone" title="Press, Charity & Endorsements"
        detail={state.fame >= 15
          ? `Endorsement ~${money(endorsementQuote(life))}`
          : state.fame >= 10
            ? 'Interviews & Charity unlocked'
            : 'Unlocks at 10% Fame'}
        opensDialog onClick={() => setDialog('pr')} />
      <MenuRow icon="trophy" title="Awards & Honors"
        detail={state.awards.length ? `${state.awards.length} awards won` : 'No awards yet'}
        opensDialog onClick={() => setDialog('awards')} />
      <MenuRow icon="star" title="Switch Track"
        detail={trackMeta?.name ?? 'On Hiatus'}
        opensDialog onClick={() => setDialog('switch')} />
    </PageGroup>

    {dialog === 'release' && (
      <DetailDialog
        title="Release Music"
        description="Drop a Single or Full Album to chart and earn royalties."
        eventCategory="Music"
        titleIcon={<Icon name="singing" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <div className="event-options">
            <Button icon="singing" kind="primary" disabled={busy || !!releaseErr}
              onClick={() => void dispatch(releaseAction).then((ok) => { if (ok) setDialog(null); })}>
              Drop {releaseFormatSpecs[releaseFormat].label} ({money(releaseCostQuote(life, releaseFormat))})
            </Button>
            <Button icon="close" kind="quiet" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button>
          </div>
        }
      >
        <div className="will-mode-list">
          {releaseFormats.map((fmt) => (
            <MenuRow
              key={fmt}
              icon="music"
              title={releaseFormatSpecs[fmt].label}
              detail={releaseFormatSpecs[fmt].detail}
              value={money(releaseCostQuote(life, fmt))}
              pressed={releaseFormat === fmt}
              onClick={() => setReleaseFormat(fmt)}
            />
          ))}
        </div>
        <div className="biz-form">
          <label htmlFor="fame-rel-title">Release title</label>
          <input id="fame-rel-title" type="text" maxLength={44} value={releaseTitle} onChange={(e) => setReleaseTitle(e.target.value)} />
          <div className="biz-presets">
            {musicTitleSuggestions.slice(0, 4).map((title) => (
              <button key={title} type="button" className="biz-chip" onClick={() => setReleaseTitle(title)}>{title}</button>
            ))}
          </div>
          <label htmlFor="fame-rel-genre">Genre</label>
          <select id="fame-rel-genre" value={releaseGenre} onChange={(e) => setReleaseGenre(e.target.value as MusicGenre)}>
            {musicGenres.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </div>
        {releaseErr && <p className="healthcare-hint">{releaseErr}</p>}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'label' && state.music && (
      <DetailDialog
        title="Record Label Deals"
        description="Sign for advances and promo, or stay independent (82% split)."
        eventCategory="Music"
        titleIcon={<Icon name="files" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {(['indie', 'major', 'global'] as const).map((tier) => {
            const spec = labelTiers[tier];
            const err = fameActionIssue(life, { type: 'fame-label', tier });
            return (
              <MenuRow
                key={tier}
                icon="files"
                title={spec.name}
                detail={err ?? `${spec.detail} · ${spec.years} yr`}
                value={`+${money(labelAdvanceQuote(life, tier))}`}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'fame-label', tier }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'tour' && (
      <DetailDialog
        title="Headline a Concert Tour"
        description="Perform live to earn ticket revenue and boost Fame."
        eventCategory="Music"
        titleIcon={<Icon name="vacation" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {tourTiers.map((tier) => {
            const spec = tourSpecs[tier];
            const err = fameActionIssue(life, { type: 'fame-tour', tier });
            return (
              <MenuRow
                key={tier}
                icon="vacation"
                title={spec.label}
                detail={err ?? `${spec.detail} (+${spec.fameGain}% Fame)`}
                value={`~${money(tourGrossQuote(life, tier))}`}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'fame-tour', tier }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'discography' && state.music && (
      <DetailDialog
        title="Discography & Charts"
        description={state.music.releases.length ? `${state.stageName}’s released singles and albums.` : 'Drop your first single or album to start building a discography.'}
        eventCategory="Music"
        titleIcon={<Icon name="music" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={() => setDialog(null)}
      >
        {state.music.releases.length > 0 && (
          <div className="travel-history-list">
            {[...state.music.releases].reverse().map((rel) => (
              <section className="travel-history-entry" key={rel.id}>
                <h3 className="travel-history-entry-title">
                  <Icon name="music" />
                  <span>“{rel.title}” ({rel.year}) · #{rel.chartPeak}</span>
                </h3>
                <Rows items={[
                  { label: 'Format & genre', value: `${releaseFormatSpecs[rel.format].label} · ${rel.genre}` },
                  { label: 'Quality & sales', value: `${rel.quality}% · ${formatFollowers(rel.sales)} units` },
                  { label: 'Certification', value: certificationLabels[rel.certification] },
                  { label: 'Launch net earnings', value: money(rel.earnings) },
                ]} />
              </section>
            ))}
          </div>
        )}
      </DetailDialog>
    )}

    {dialog === 'audition' && (
      <DetailDialog
        title="Audition for Roles"
        description="Pick a role tier to audition for."
        eventCategory="Acting"
        titleIcon={<Icon name="acting" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {actingRoleTiers.map((tier) => {
            const spec = actingRoleSpecs[tier];
            const err = fameActionIssue(life, { type: 'fame-audition', tier });
            return (
              <MenuRow
                key={tier}
                icon="acting"
                title={spec.label}
                detail={err ?? spec.detail}
                value={`~${money(actingPayQuote(life, tier))}`}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'fame-audition', tier }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'agent' && state.acting && (
      <DetailDialog
        title="Talent Agency"
        description="Agents boost audition odds, role pay, and unlock Blockbusters."
        eventCategory="Acting"
        titleIcon={<Icon name="career" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {agentTiers.map((tier) => {
            const spec = agentTierSpecs[tier];
            const err = fameActionIssue(life, { type: 'fame-agent', tier });
            return (
              <MenuRow
                key={tier}
                icon="career"
                title={spec.name}
                detail={agentTier === tier ? 'Current agency' : err ?? spec.detail}
                pressed={agentTier === tier}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'fame-agent', tier }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
          {agentTier && (
            <MenuRow
              icon="exit"
              title="Drop Talent Agent"
              detail="Go independent"
              disabled={busy}
              onClick={() => void dispatch({ type: 'fame-agent', tier: 'drop' }).then((ok) => { if (ok) setDialog(null); })}
            />
          )}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'filmography' && state.acting && (
      <DetailDialog
        title="Filmography"
        description={state.acting.credits.length ? `Film and television credits for ${state.stageName}.` : 'Audition and land your first role to build a filmography.'}
        eventCategory="Acting"
        titleIcon={<Icon name="cinema" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={() => setDialog(null)}
      >
        {state.acting.credits.length > 0 && (
          <div className="travel-history-list">
            {[...state.acting.credits].reverse().map((credit) => (
              <section className="travel-history-entry" key={credit.id}>
                <h3 className="travel-history-entry-title">
                  <Icon name="cinema" />
                  <span>“{credit.title}” ({credit.year})</span>
                </h3>
                <Rows items={[
                  { label: 'Production', value: `${actingRoleSpecs[credit.tier].label} · ${credit.genre}` },
                  { label: 'Performance', value: `${credit.performance}%` },
                  { label: 'Reception / Box office', value: `${credit.boxOffice}%` },
                  { label: 'Net pay', value: money(credit.pay) },
                ]} />
              </section>
            ))}
          </div>
        )}
      </DetailDialog>
    )}

    {dialog === 'post' && state.creator && (
      <DetailDialog
        title={`Publish on ${state.creator.handle}`}
        description="Drop content to grow followers and trigger viral hits."
        eventCategory="Creator"
        titleIcon={<Icon name="camera" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {contentTiers.map((tier) => {
            const spec = contentTierSpecs[tier];
            const cost = contentCostQuote(life, tier);
            const err = fameActionIssue(life, { type: 'fame-post', tier });
            return (
              <MenuRow
                key={tier}
                icon="camera"
                title={spec.label}
                detail={err ?? spec.detail}
                value={cost > 0 ? money(cost) : 'Free'}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'fame-post', tier }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'sponsor' && state.creator && (
      <DetailDialog
        title="Brand Sponsorships"
        description="Sign a sponsored campaign based on your audience."
        eventCategory="Creator"
        titleIcon={<Icon name="bank" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <Button icon="bank" kind="primary" disabled={busy || !!fameActionIssue(life, { type: 'fame-sponsor' })}
            onClick={() => void dispatch({ type: 'fame-sponsor' }).then((ok) => { if (ok) setDialog(null); })}>
            Sign Deal ({money(sponsorshipQuote(life))})
          </Button>
        }
      >
        <Rows items={[
          { label: 'Followers', value: formatFollowers(state.followers) },
          { label: 'Gross payout', value: money(sponsorshipQuote(life)) },
          { label: 'Deals closed', value: state.creator.sponsorships },
        ]} />
        {fameActionIssue(life, { type: 'fame-sponsor' }) && (
          <p className="healthcare-hint">{fameActionIssue(life, { type: 'fame-sponsor' })}</p>
        )}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'merch' && state.creator && (
      <DetailDialog
        title="Drop Merch Line"
        description="Launch limited fan merch once per year."
        eventCategory="Creator"
        titleIcon={<Icon name="gift" />}
        mode="confirmation"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
        actions={
          <Button icon="gift" kind="primary" disabled={busy || !!fameActionIssue(life, { type: 'fame-merch' })}
            onClick={() => void dispatch({ type: 'fame-merch' }).then((ok) => { if (ok) setDialog(null); })}>
            Launch Merch ({money(merchCostQuote(life))})
          </Button>
        }
      >
        <Rows items={[
          { label: 'Production cost', value: money(merchCostQuote(life)) },
          { label: 'Est. gross sales', value: money(merchRevenueQuote(life)) },
          { label: 'Past merch drops', value: state.creator.merchDrops ?? 0 },
        ]} />
        {fameActionIssue(life, { type: 'fame-merch' }) && (
          <p className="healthcare-hint">{fameActionIssue(life, { type: 'fame-merch' })}</p>
        )}
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'pr' && (
      <DetailDialog
        title="Celebrity PR"
        description="Grow hype, repair public image, or cash in on fame."
        eventCategory="Celebrity"
        titleIcon={<Icon name="megaphone" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {([
            { kind: 'interview', title: 'Talk Show Interview', icon: 'talk', detail: 'Boost Fame & Hype.', value: 'Free' },
            { kind: 'charity', title: 'Charity Gala', icon: 'support', detail: '+11% Image · −16% Scandal.', value: money(charityGalaCost(life)) },
            { kind: 'endorsement', title: 'Brand Endorsement', icon: 'bank', detail: 'Commercial campaign payout.', value: state.fame >= 15 ? `+${money(endorsementQuote(life))}` : '15% Fame' },
            { kind: 'book', title: 'Publish Memoir', icon: 'library', detail: 'One-time bestseller deal.', value: state.bookPublished ? 'Published' : state.fame >= 50 ? `+${money(memoirAdvanceQuote(life))}` : '50% Fame' },
          ] as const).map(({ kind, title, icon, detail, value }) => {
            const err = fameActionIssue(life, { type: 'fame-pr', kind });
            return (
              <MenuRow
                key={kind}
                icon={icon}
                title={title}
                detail={err ?? detail}
                value={value}
                disabled={busy || !!err}
                onClick={() => void dispatch({ type: 'fame-pr', kind }).then((ok) => { if (ok) setDialog(null); })}
              />
            );
          })}
        </div>
        <Feedback error={problem} />
      </DetailDialog>
    )}

    {dialog === 'awards' && (
      <DetailDialog
        title="Awards & Honors"
        description={state.awards.length
          ? `Major entertainment awards won by ${state.stageName}.`
          : 'Deliver high-scoring releases or standout performances (78%+ quality) for a chance to win annual awards.'}
        eventCategory="Awards"
        titleIcon={<Icon name="trophy" />}
        mode="details"
        showCategory
        variant="activity"
        onDismiss={() => setDialog(null)}
      >
        {state.awards.length > 0 && (
          <div className="travel-history-list">
            {[...state.awards].reverse().map((award, idx) => (
              <section className="travel-history-entry" key={`${award.year}-${idx}`}>
                <h3 className="travel-history-entry-title">
                  <Icon name="trophy" />
                  <span>{award.title} ({award.year})</span>
                </h3>
                <Rows items={[
                  { label: 'Work honored', value: `“${award.workTitle}”` },
                  { label: 'Category', value: fameTrackCatalog[award.track].name },
                ]} />
              </section>
            ))}
          </div>
        )}
      </DetailDialog>
    )}

    {dialog === 'switch' && (
      <DetailDialog
        title="Switch Track"
        description="Pivot tracks while keeping your Fame, followers, and awards."
        eventCategory="Entertainment"
        titleIcon={<Icon name="star" />}
        mode="selection"
        variant="activity"
        dismissDisabled={busy}
        onDismiss={() => setDialog(null)}
      >
        <div className="will-mode-list">
          {fameTracks.map((item) => (
            <MenuRow
              key={item}
              icon={fameTrackCatalog[item].icon}
              title={fameTrackCatalog[item].name}
              detail={fameTrackCatalog[item].description}
              pressed={track === item}
              disabled={busy}
              onClick={() => void dispatch({ type: 'fame-switch', track: item }).then((ok) => { if (ok) setDialog(null); })}
            />
          ))}
          <MenuRow
            icon="retire"
            title="Step Back / Hiatus"
            detail="Pause active entertainment work while keeping existing royalties."
            pressed={track === null}
            disabled={busy}
            onClick={() => void dispatch({ type: 'fame-switch', track: null }).then((ok) => { if (ok) setDialog(null); })}
          />
        </div>
      </DetailDialog>
    )}
  </>;
}
