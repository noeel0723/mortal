import { useState } from 'react';
import {
  platformTopicLabels,
  socialMaxPostsPerYear,
  socialMaxPromosPerYear,
  socialMediaMinimumAge,
  socialPlatformSpecs,
  socialPromoMinFollowers,
  socialVerifyMinFollowers,
} from '../src/data/socialMedia';
import { formatFollowers } from '../src/engine/fame';
import {
  socialAnnualAdEstimate,
  socialBuyFollowersQuote,
  socialMediaActionIssue,
  socialPromoQuote,
  totalSocialFollowers,
} from '../src/engine/socialMedia';
import { socialPostTopics } from '../src/engine/socialMediaTypes';
import type { SocialPlatform, SocialPostTopic } from '../src/engine/socialMediaTypes';
import type { Life } from '../src/engine/types';
import { money } from '../src/i18n/en';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, MenuRow, PageGroup } from './playDirectory';
import { SocialPlatformLogo } from './socialPlatformLogo';
import { Button, Feedback, Rows } from './ui';

const orderedPlatforms: readonly SocialPlatform[] = ['tok', 'gram', 'tube', 'chirp'];

export const socialMediaPageTitles = {
  'social-media': 'Social Media',
} as const;

export function SocialMediaPage({ life }: { life: Life }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [selected, setSelected] = useState<SocialPlatform | null>(null);
  const [handleInput, setHandleInput] = useState(() => `${life.character.firstName.toLowerCase()}${life.character.lastName.toLowerCase()}`);
  const [topic, setTopic] = useState<SocialPostTopic>('lifestyle');

  const canInteract = canOpenCatalogDetails(life) && !life.character.causeOfDeath;
  const openPlatform = (platform: SocialPlatform) => {
    clearMessage();
    setSelected(platform);
  };
  const close = () => setSelected(null);

  if (life.character.age < socialMediaMinimumAge) {
    return (
      <CatalogProfile
        life={life}
        label="Social Media"
        title="Social Media"
        icon="smartphone"
        detail={`Unlocks at age ${socialMediaMinimumAge}`}
        category="Activities"
        description="Build accounts on TikTok, Instagram, YouTube, and Facebook starting at age 13."
        details={<Rows items={[{ label: 'Current age', value: life.character.age }, { label: 'Unlock age', value: socialMediaMinimumAge }]} />}
      />
    );
  }

  const accounts = life.socialMedia?.accounts ?? {};
  const activeCount = Object.values(accounts).filter(Boolean).length;
  const totalFollowers = totalSocialFollowers(life);
  const adEstimate = socialAnnualAdEstimate(life);
  const activeAccount = selected ? accounts[selected] : undefined;
  const selectedSpec = selected ? socialPlatformSpecs[selected] : undefined;
  const buyCost = socialBuyFollowersQuote(life);

  return (
    <>
      <CatalogProfile
        life={life}
        label="Social Media overview"
        title="Social Media"
        icon="smartphone"
        detail={activeCount ? `${activeCount} account${activeCount > 1 ? 's' : ''} · ${formatFollowers(totalFollowers)} followers` : 'Join TikTok, Instagram, YouTube & Facebook'}
        value={adEstimate > 0 ? `${money(adEstimate)}/yr` : undefined}
        category="Activities"
        description="Grow followers, go viral, land sponsors, and become officially famous."
        details={
          <Rows
            items={[
              { label: 'Active accounts', value: `${activeCount} / ${orderedPlatforms.length}` },
              { label: 'Total followers', value: formatFollowers(totalFollowers) },
              { label: 'Est. annual ad pay', value: adEstimate > 0 ? money(adEstimate) : 'Unlock at 5K followers' },
            ]}
          />
        }
      />

      <PageGroup title="Platforms">
        {orderedPlatforms.map((id) => {
          const spec = socialPlatformSpecs[id];
          const acc = accounts[id];
          const suspended = acc?.suspendedUntil && acc.suspendedUntil > life.year;
          return (
            <MenuRow
              key={id}
              avatar={<SocialPlatformLogo platform={id} />}
              title={acc ? `${spec.name}${acc.verified ? ' ✓' : ''}` : spec.name}
              detail={acc
                ? (suspended ? `${acc.handle} · Suspended until ${acc.suspendedUntil}` : `${acc.handle} · ${acc.posts} posts`)
                : spec.tagline}
              value={acc ? formatFollowers(acc.followers) : 'Join'}
              opensDialog
              disabled={!canInteract || busy}
              onClick={() => openPlatform(id)}
            />
          );
        })}
      </PageGroup>

      {/* Join Platform Dialog */}
      {canInteract && selected && selectedSpec && !activeAccount && (
        <DetailDialog
          title={`Join ${selectedSpec.name}`}
          description={selectedSpec.tagline}
          eventCategory="Activities"
          titleIcon={<SocialPlatformLogo platform={selected} small />}
          variant="activity"
          mode="selection"
          dismissDisabled={busy}
          onDismiss={close}
        >
          <label className="gift-picker">
            Username
            <input
              type="text"
              maxLength={24}
              value={handleInput}
              disabled={busy}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="yourhandle"
            />
          </label>
          <Feedback error={problem ?? socialMediaActionIssue(life, { type: 'social-media-join', platform: selected, handle: handleInput })} />
          <Button
            kind="primary"
            disabled={busy || !!socialMediaActionIssue(life, { type: 'social-media-join', platform: selected, handle: handleInput })}
            onClick={() => void dispatch({ type: 'social-media-join', platform: selected, handle: handleInput }).then((ok) => { if (ok) close(); })}
          >
            Create Account
          </Button>
        </DetailDialog>
      )}

      {/* Manage Account Dialog */}
      {canInteract && selected && selectedSpec && activeAccount && (() => {
        const postsUsed = activeAccount.annualYear === life.year ? (activeAccount.annualPosts ?? 0) : 0;
        const promosUsed = activeAccount.annualYear === life.year ? (activeAccount.annualPromos ?? 0) : 0;
        const promoPay = socialPromoQuote(life, selected);
        const postIssue = socialMediaActionIssue(life, { type: 'social-media-post', platform: selected, topic });
        const promoIssue = socialMediaActionIssue(life, { type: 'social-media-promote', platform: selected });
        const verifyIssue = socialMediaActionIssue(life, { type: 'social-media-verify', platform: selected });
        const trollIssue = socialMediaActionIssue(life, { type: 'social-media-troll', platform: selected });
        const buyIssue = socialMediaActionIssue(life, { type: 'social-media-buy-followers', platform: selected });
        return (
          <DetailDialog
            title={`${selectedSpec.name}${activeAccount.verified ? ' ✓' : ''}`}
            description={`${activeAccount.handle} · ${formatFollowers(activeAccount.followers)} ${selectedSpec.followerLabel}`}
            eventCategory="Activities"
            titleIcon={<SocialPlatformLogo platform={selected} small />}
            variant="activity"
            mode="selection"
            dismissDisabled={busy}
            onDismiss={close}
          >
            <Rows
              items={[
                { label: 'Posts this year', value: `${postsUsed} / ${socialMaxPostsPerYear}` },
                { label: 'Viral hits', value: activeAccount.viralHits },
                ...(activeAccount.lifetimeEarnings > 0 ? [{ label: 'Total earned', value: money(activeAccount.lifetimeEarnings) }] : []),
              ]}
            />
            <label className="gift-picker">
              Content type
              <select value={topic} disabled={busy} onChange={(e) => setTopic(e.target.value as SocialPostTopic)}>
                {socialPostTopics.map((id) => (
                  <option key={id} value={id}>{platformTopicLabels[selected][id]}</option>
                ))}
              </select>
            </label>
            <Feedback error={problem} />
            <div className="popup-actions">
              <Button
                kind="primary"
                disabled={busy || !!postIssue}
                onClick={() => void dispatch({ type: 'social-media-post', platform: selected, topic }).then((ok) => { if (ok) close(); })}
              >
                {postIssue ?? selectedSpec.actionVerb}
              </Button>
              <Button
                kind="plain"
                disabled={busy || !!promoIssue}
                onClick={() => void dispatch({ type: 'social-media-promote', platform: selected }).then((ok) => { if (ok) close(); })}
              >
                {promoPay > 0
                  ? `Promote Brand (${money(promoPay)} · ${promosUsed}/${socialMaxPromosPerYear})`
                  : `Promote Brand (${formatFollowers(socialPromoMinFollowers)}+ subs)`}
              </Button>
              {!activeAccount.verified && (
                <Button
                  kind="plain"
                  disabled={busy || !!verifyIssue}
                  onClick={() => void dispatch({ type: 'social-media-verify', platform: selected }).then((ok) => { if (ok) close(); })}
                >
                  {verifyIssue ? `Verify (${formatFollowers(socialVerifyMinFollowers)}+ subs)` : 'Apply for Verification ✓'}
                </Button>
              )}
              <Button
                kind="plain"
                disabled={busy || !!trollIssue}
                onClick={() => void dispatch({ type: 'social-media-troll', platform: selected }).then((ok) => { if (ok) close(); })}
              >
                Troll a Celebrity
              </Button>
              <Button
                kind="plain"
                disabled={busy || !!buyIssue}
                onClick={() => void dispatch({ type: 'social-media-buy-followers', platform: selected }).then((ok) => { if (ok) close(); })}
              >
                Buy 5K Followers ({money(buyCost)})
              </Button>
              <Button
                kind="danger"
                disabled={busy}
                onClick={() => void dispatch({ type: 'social-media-delete', platform: selected }).then((ok) => { if (ok) close(); })}
              >
                Delete Account
              </Button>
            </div>
          </DetailDialog>
        );
      })()}
    </>
  );
}
