import { useEffect, useMemo, useState } from 'react';
import { challengeCatalog } from '../src/data/challenges';
import type { ChallengeId } from '../src/data/challenges';
import { evaluateAllChallenges } from '../src/engine/challenges';
import { characterName } from '../src/engine/personNames';
import type { Life } from '../src/engine/types';
import { CatalogProfile, MenuRow, PageGroup } from './playDirectory';
import { DetailDialog } from './detailDialog';
import { Icon, Rows } from './ui';

export const challengesPageTitles = {
  challenges: 'Life Challenges',
} as const;

export type CompletedChallengeRecord = {
  id: ChallengeId;
  completedBy: string;
  year: number;
};

const STORAGE_KEY = 'mortal.challenges.v1';

export function readCompletedChallenges(): Record<string, CompletedChallengeRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CompletedChallengeRecord>) : {};
  } catch {
    return {};
  }
}

export function syncCompletedChallenges(life: Life): Record<string, CompletedChallengeRecord> {
  const existing = readCompletedChallenges();
  let changed = false;
  for (const item of evaluateAllChallenges(life)) {
    if (item.completed && !existing[item.spec.id]) {
      existing[item.spec.id] = {
        id: item.spec.id,
        completedBy: characterName(life.character),
        year: life.year,
      };
      changed = true;
    }
  }
  if (changed && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore storage quota errors
    }
  }
  return existing;
}

export function ChallengesPage({ life }: { life: Life }) {
  const [selectedId, setSelectedId] = useState<ChallengeId | null>(null);
  const progressList = useMemo(() => evaluateAllChallenges(life), [life]);

  const stored = useMemo(() => {
    const existing = readCompletedChallenges();
    for (const item of progressList) {
      if (item.completed && !existing[item.spec.id]) {
        existing[item.spec.id] = {
          id: item.spec.id,
          completedBy: characterName(life.character),
          year: life.year,
        };
      }
    }
    return existing;
  }, [life, progressList]);

  useEffect(() => {
    syncCompletedChallenges(life);
  }, [life]);
  const completedCount = challengeCatalog.filter((c) => Boolean(stored[c.id]) || progressList.find((p) => p.spec.id === c.id)?.completed).length;
  const activeItem = selectedId ? progressList.find((p) => p.spec.id === selectedId) : undefined;

  return (
    <>
      <CatalogProfile
        life={life}
        label="Trophy Cabinet"
        title="Life Challenges"
        icon="trophy"
        detail={`${completedCount}/${challengeCatalog.length} Completed Across All Lives`}
        category="Challenges"
        description="Complete iconic BitLife-style life goals to unlock permanent trophies across all your lives."
        details={<Rows items={[
          { label: 'Completed Trophies', value: `${completedCount} / ${challengeCatalog.length}` },
          { label: 'Current Life', value: characterName(life.character) },
        ]} />}
      />

      <PageGroup title="All Challenges">
        {progressList.map(({ spec, checks, completed }) => {
          const earned = completed || Boolean(stored[spec.id]);
          const doneSteps = checks.filter(Boolean).length;
          return (
            <MenuRow
              key={spec.id}
              icon={earned ? 'trophy' : spec.icon}
              title={spec.title}
              detail={`${spec.difficulty} · ${spec.tagline}`}
              value={earned ? '✓ Done' : `${doneSteps}/${checks.length}`}
              opensDialog
              onClick={() => setSelectedId(spec.id)}
            />
          );
        })}
      </PageGroup>

      {activeItem && (() => {
        const record = stored[activeItem.spec.id];
        return (
          <DetailDialog
            title={activeItem.spec.title}
            description={activeItem.spec.tagline}
            eventCategory={`${activeItem.spec.difficulty} Challenge`}
            titleIcon={<Icon name={activeItem.completed || record ? 'trophy' : activeItem.spec.icon} />}
            variant="activity"
            mode="details"
            onDismiss={() => setSelectedId(null)}
          >
            <Rows items={[
              ...activeItem.spec.steps.map((stepLabel, idx) => ({
                label: activeItem.checks[idx] ? `✓ ${stepLabel}` : `○ ${stepLabel}`,
                value: activeItem.checks[idx] ? 'Done' : 'Pending',
              })),
              ...(record ? [{ label: 'First Unlocked By', value: `${record.completedBy} (${record.year})` }] : []),
            ]} />
          </DetailDialog>
        );
      })()}
    </>
  );
}
