import { useState } from 'react';
import type { ReactNode } from 'react';
import { interestGroups, interestIcon, personalInterestCatalog } from '../src/data/interests';
import { isSkillId, skillCategories, skillIds, skills } from '../src/data/skills';
import type { SkillId } from '../src/data/skills';
import { discoveredInterests, interestAffinity, interestLabel, personalMilestoneTitle, pinInterestIssue, suggestedHobbies } from '../src/engine/interests';
import { hobbyParticipationCount, hobbyTimeIssue, personalProjects, projectManageIssue, projectQuality, projectStartIssue } from '../src/engine/personalHobbies';
import { projectCatalog, projectStatuses } from '../src/engine/personalHobbyTypes';
import type { PersonalProject, PersonalHobbyAction, ProjectKind, ProjectStatus } from '../src/engine/personalHobbyTypes';
import { hobbyIssue, skillAt, skillTier } from '../src/engine/skills';
import { skillDetails } from '../src/skillView';
import { money } from '../src/i18n/en';
import type { Action, Life } from '../src/engine/types';
import { useGame } from './browserStore';
import { DetailDialog } from './detailDialog';
import { canOpenCatalogDetails, CatalogProfile, FlatDirectory, MenuRow, PageMeter } from './playDirectory';
import type { Navigate } from './playPages';
import { Button, Feedback, Icon, Rows } from './ui';
import { ProjectShareDialog } from './socialRecreation';

export const hobbyPages = {
  hobbies: 'Hobbies', 'my-hobbies': 'My Hobbies', 'my-interests': 'My Interests', 'hobby-category': 'Hobby Category',
  'hobby-profile': 'Hobby Profile', 'creative-projects': 'Creative Projects', 'creative-project': 'Project Details',
  'personal-achievements': 'Personal Achievements',
} as const;
type HobbyPage = keyof typeof hobbyPages;
export const isHobbyPage = (page: string): page is HobbyPage => Object.hasOwn(hobbyPages, page);
const categories = ['sports', 'music', 'creative', 'knowledge', 'practical'] as const;
const categoryIcons = { sports: 'football', music: 'music', creative: 'art', knowledge: 'study', practical: 'cooking' } as const;
const categoryTitles = { ...skillCategories, practical: 'Practical Hobbies' };
const projectKinds = Object.keys(projectCatalog) as ProjectKind[];
const statusTitles = { 'in-progress': 'In Progress', paused: 'Paused', completed: 'Completed', abandoned: 'Abandoned' } as const;

export function hobbyPageTitle(life: Life, page: HobbyPage, detail?: string) {
  const [id, origin] = detail?.split('~') ?? [];
  if (page === 'hobby-category') return categoryTitles[categories.find((category) => category === id) ?? 'creative'];
  if (page === 'hobby-profile') {
    const category = categories.find((item) => item === origin);
    return category ? categoryTitles[category] : hobbyPages['my-hobbies'];
  }
  if (page === 'creative-project') return personalProjects(life).find((project) => project.id === id)?.title ?? hobbyPages[page];
  return hobbyPages[page];
}

const detailFor = (life: Life, skill: SkillId) => {
  const hobby = life.personalHobbies?.hobbies[skill];
  const tier = skillTier(skillAt(life, skill).proficiency);
  return [life.skills.hobbies.includes(skill) ? 'Active' : undefined,
    hobby?.years ? `${hobby.years} active ${hobby.years === 1 ? 'year' : 'years'}` : undefined, tier].filter(Boolean).join(' · ');
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <><h2 className="school-section-title">{title}</h2><FlatDirectory label={title}>{children}</FlatDirectory></>;
}

type ProjectDraft = { kind: ProjectKind; skill: SkillId; title: string };
type ProjectChoice = Extract<PersonalHobbyAction, { type: 'manage-project' }>['choice'];
const projectChoices = { work: 'Work on Project', pause: 'Pause Project', resume: 'Resume Project', abandon: 'Abandon Project' } as const;
const achievementNotes: Readonly<Record<string, string>> = {
  'first-interest': 'Discovered through an activity.',
  'first-hobby': 'Added to the active hobby list.',
  'first-project': 'Started a project using an existing skill.',
  'first-completion': 'Finished a personal project.',
  'first-concert': 'Attended a live concert with a recorded ticket.',
  'reading-milestone': 'Finished five different library books.',
  'recreation-variety': 'Took part in five distinct entertainment categories.',
  'exceptional-project': 'Finished a project with exceptional quality.',
};

type HobbyDialogState = { skill: SkillId; origin: string; view: 'actions' | 'practice' | 'records' };

export function HobbyPageView({ life, page, detail, go }: { life: Life; page: HobbyPage; detail?: string; go: Navigate }) {
  const { busy, dispatch, problem, clearMessage } = useGame();
  const [interest, setInterest] = useState<string>();
  const [draft, setDraft] = useState<ProjectDraft>();
  const [sharing, setSharing] = useState(false);
  const [id, origin] = detail?.split('~') ?? [];
  const [hobbyModal, setHobbyModal] = useState<HobbyDialogState | undefined>(() =>
    page === 'hobby-profile' && isSkillId(id) ? { skill: id, origin: origin ?? 'my', view: 'actions' } : undefined,
  );
  const state = life.personalHobbies;
  const projects = personalProjects(life);
  const send = (action: Action) => void dispatch(action);
  const closeHobbyModal = () => {
    setHobbyModal(undefined);
    if (page === 'hobby-profile') {
      const category = categories.find((item) => item === origin);
      if (category) go('hobby-category', category, true);
      else go('my-hobbies', undefined, true);
    }
  };
  const openHobbyModal = (skill: SkillId, from: string) => {
    clearMessage();
    setHobbyModal({ skill, origin: from, view: 'actions' });
  };
  const linkHobby = (skill: SkillId, from: string) => <MenuRow key={skill} title={skills[skill].name} icon={skills[skill].icon}
    detail={detailFor(life, skill)} opensDialog onClick={() => openHobbyModal(skill, from)} />;
  const openProject = (kind: ProjectKind, skill: SkillId) => {
    clearMessage();
    setDraft({ kind, skill, title: projectCatalog[kind].title });
  };
  const projectLink = (item: PersonalProject) => <MenuRow key={item.id} title={item.title} icon={skills[item.skill].icon}
    detail={[`${projectCatalog[item.kind].name} · ${item.started}`, 'progress' in item ? `${item.progress}%` : `Archived · ${item.ended}`,
      item.quality === undefined ? undefined : projectQuality(item.quality)]
      .filter(Boolean).join(' · ')} chevron onClick={() => go('creative-project', item.id)} />;
  const choicesForProject = (kind: ProjectKind): readonly SkillId[] => projectCatalog[kind].skills;
  const draftIssue = draft && projectStartIssue(life, draft.kind, draft.skill, draft.title.trim());
  const creation = draft && !life.notices.length && !life.pending && <DetailDialog title={projectCatalog[draft.kind].name}
    description={`Give your new project a name before you start working with your ${skills[draft.skill].name.toLowerCase()} skill.`} eventCategory="Hobbies" titleIcon={<Icon name={skills[draft.skill].icon} />} variant="activity" dismissDisabled={busy} onDismiss={() => { if (!busy) setDraft(undefined); }}>
    <form className="activity-form field-grid" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && !draftIssue) void dispatch({ type: 'start-project', kind: draft.kind, skill: draft.skill, title: draft.title,
        expected: projects.length }).then((saved) => {
        if (saved) {
          const returnTarget = hobbyModal;
          setDraft(undefined);
          setHobbyModal(undefined);
          const projectId = `project-${projects.length + 1}`;
          go('creative-project', returnTarget ? `${projectId}~hobby-profile~${returnTarget.skill}~${returnTarget.origin}` : projectId);
        }
      });
    }}>
      <label>Title<input value={draft.title} maxLength={48} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      {choicesForProject(draft.kind).length > 1 && <label>Skill<select value={draft.skill} onChange={(event) => {
        const skill = event.target.value;
        if (isSkillId(skill)) setDraft({ ...draft, skill });
      }}>{choicesForProject(draft.kind).map((skill) => <option key={skill} value={skill}>{skills[skill].name}</option>)}</select></label>}
      <Feedback notice={draftIssue} error={problem} />
      <Button type="submit" kind="primary" disabled={busy || !!draftIssue}>Start Project</Button>
    </form>
  </DetailDialog>;

  const hobbyDialogs = (() => {
    if (!hobbyModal || draft || life.notices.length || life.pending) return null;
    const { skill, origin: modalOrigin, view } = hobbyModal;
    const active = life.skills.hobbies.includes(skill);
    const progress = skillAt(life, skill);
    const hobby = state?.hobbies[skill];
    const selectionIssue = hobbyIssue(life, skill, !active);
    const spendMode: 'try' | 'spend' | null = progress.firstYear === null ? 'try' : active ? 'spend' : null;
    const spendIssue = spendMode ? hobbyTimeIssue(life, skill, spendMode) : null;
    const availableProjects = projectKinds.filter((kind) => choicesForProject(kind).includes(skill));
    const linkedProjects = projects.filter((project) => project.skill === skill && project.status === 'completed');
    const achievements = Object.entries(state?.milestones ?? {}).filter(([key, item]) => item.ref === skill && (key === 'first-hobby' || key.startsWith('hobby-years:')));

    if (view === 'practice') {
      const details = skillDetails(life, skill);
      const sessionsRow = details.rows.find(({ label }) => label === 'Sessions this year');
      return <DetailDialog
        title={`Practice ${skills[skill].name}`}
        description={`Choose a way to develop your ${skills[skill].name.toLowerCase()} skill. Some sessions charge a fee.`}
        eventCategory="Hobbies"
        titleIcon={<Icon name={skills[skill].icon} />}
        variant="activity"
        dismissDisabled={busy} onDismiss={() => { if (!busy) closeHobbyModal(); }}
      >
        <div className="activity-form field-grid">
          <Rows items={[
            { label: 'Tier', value: skillTier(details.proficiency) },
            ...(sessionsRow ? [sessionsRow] : []),
            { label: 'Your balance', value: money(life.character.bank) },
          ]} />
          <PageMeter label="Proficiency" value={details.proficiency} />
          <div className="event-options">
            {details.controls.map((control, index) => (
              <Button
                key={control.label}
                icon={control.icon}
                kind={index === 0 ? 'primary' : 'plain'}
                disabled={busy || !!control.issue}
                onClick={() => {
                  void dispatch(control.action).then((saved) => { if (saved) closeHobbyModal(); });
                }}
              >
                {control.detail ? `${control.label} · ${control.detail.split(' · ')[0]}` : control.label}
              </Button>
            ))}
            <Button icon={skills[skill].icon} kind="quiet" disabled={busy}
              onClick={() => setHobbyModal({ skill, origin: modalOrigin, view: 'actions' })}>
              Back to {skills[skill].name}
            </Button>
          </div>
          <Feedback error={problem} />
        </div>
      </DetailDialog>;
    }

    if (view === 'records') {
      return <DetailDialog
        title={`${skills[skill].name} · Records`}
        description={`See the sessions and milestones you’ve recorded for ${skills[skill].name}.`} mode="details"
        eventCategory="Hobbies"
        titleIcon={<Icon name="history" />}
        variant="activity"
        dismissDisabled={busy} onDismiss={() => { if (!busy) closeHobbyModal(); }}
      >
        <div className="activity-form field-grid">
          <Rows items={[
            { label: 'Skill tier', value: `${skillTier(progress.proficiency)} (${progress.proficiency}%)` },
            { label: 'First recorded start', value: hobby?.firstStarted ?? '—' },
            ...(hobby?.activeSince ? [{ label: 'Active since', value: hobby.activeSince }] : []),
            { label: 'Years pursued', value: hobby?.years ?? 0 },
            { label: 'Lifetime sessions', value: hobby?.lifetime ?? 0 },
            ...(hobby?.streak ? [{ label: 'Current streak', value: hobby.streak }] : []),
            ...(hobby?.best ? [{ label: 'Best streak', value: hobby.best }] : []),
            ...(hobby?.lastPractice ? [{ label: 'Last session', value: hobby.lastPractice }] : []),
          ]} />
          <div className="event-options">
            {linkedProjects.length > 0 && (
              <Button icon="custom" kind="plain" disabled={busy} onClick={() => {
                setHobbyModal(undefined);
                if (linkedProjects.length === 1) {
                  go('creative-project', `${linkedProjects[0]!.id}~hobby-profile~${skill}~${modalOrigin}`);
                } else {
                  go('creative-projects');
                }
              }}>
                Completed Projects ({linkedProjects.length})
              </Button>
            )}
            {achievements.length > 0 && (
              <Button icon="star" kind="plain" disabled={busy} onClick={() => {
                setHobbyModal(undefined);
                go('personal-achievements');
              }}>
                Hobby Achievements ({achievements.length})
              </Button>
            )}
            <Button icon={skills[skill].icon} kind="quiet" disabled={busy}
              onClick={() => setHobbyModal({ skill, origin: modalOrigin, view: 'actions' })}>
              Back to {skills[skill].name}
            </Button>
          </div>
        </div>
      </DetailDialog>;
    }

    return <DetailDialog
      title={skills[skill].name}
      description={active ? `Keep up with ${skills[skill].name} or work on a related project.` : `Explore ways to try ${skills[skill].name} and decide whether to make time for it as a hobby.`} mode="selection"
      eventCategory="Hobbies"
      titleIcon={<Icon name={skills[skill].icon} />}
      variant="activity"
      dismissDisabled={busy} onDismiss={() => { if (!busy) closeHobbyModal(); }}
    >
      <div className="activity-form field-grid">
        <Rows items={[
          { label: 'Status', value: active ? 'Active' : hobby ? 'Inactive' : 'Exploring' },
          { label: 'Interest', value: interestLabel(interestAffinity(life, `hobby:${skill}`)) },
          { label: 'Category', value: categoryTitles[skills[skill].category] },
        ]} />
        <PageMeter label="Skill" value={progress.proficiency} />
        <div className="event-options">
          {spendMode && (
            <Button icon={skills[skill].icon} kind="primary" disabled={busy || !!spendIssue} onClick={() => {
              void dispatch({ type: 'hobby-time', skill, mode: spendMode, expected: hobbyParticipationCount(life, skill) })
                .then((saved) => { if (saved) closeHobbyModal(); });
            }}>
              {spendMode === 'try' ? 'Try Hobby' : 'Spend Time on Hobby'}
            </Button>
          )}
          <Button icon="study" kind={spendMode ? 'plain' : 'primary'} disabled={busy}
            onClick={() => setHobbyModal({ skill, origin: modalOrigin, view: 'practice' })}>
            Practice Skill
          </Button>
          {availableProjects.map((kind) => {
            const issue = projectStartIssue(life, kind, skill);
            return <Button key={kind} icon="custom" kind="plain" disabled={busy || !!issue} onClick={() => openProject(kind, skill)}>
              Start {projectCatalog[kind].name}
            </Button>;
          })}
          <Button icon={active ? 'close' : 'accept'} kind="plain" disabled={busy || !!selectionIssue}
            onClick={() => send({ type: 'set-hobby', skill, enabled: !active })}>
            {active ? 'Remove Hobby' : hobby ? 'Resume Hobby' : 'Add as Hobby'}
          </Button>
          <Button icon="history" kind="quiet" disabled={busy}
            onClick={() => setHobbyModal({ skill, origin: modalOrigin, view: 'records' })}>
            Progress &amp; Records
          </Button>
        </div>
        <Feedback error={problem} />
      </div>
    </DetailDialog>;
  })();

  if (page === 'hobbies') {
    const activeCount = life.skills.hobbies.length;
    const unfinishedCount = projects.filter((item) => item.status === 'in-progress' || item.status === 'paused').length;
    return <>
      <Section title="Personal">
        <MenuRow title={hobbyPages['my-hobbies']} detail={`${activeCount} / 4 active`} icon="art" chevron onClick={() => go('my-hobbies')} />
        <MenuRow title={hobbyPages['my-interests']} detail="See what you enjoy and pin favorites" icon="star" chevron onClick={() => go('my-interests')} />
        <MenuRow title="Creative Projects" detail={unfinishedCount ? `${unfinishedCount} / 2 unfinished` : 'Start or continue a personal project'}
          icon="custom" chevron onClick={() => go('creative-projects')} />
        <MenuRow title="Achievements" detail="Review personal milestones" icon="history" chevron onClick={() => go('personal-achievements')} />
      </Section>
      <Section title="Browse Hobbies">
        {categories.map((category) => <MenuRow key={category} title={categoryTitles[category]} icon={categoryIcons[category]} chevron
          onClick={() => go('hobby-category', category)} />)}
        <MenuRow title="Hobby Communities" detail="Find local clubs and meet other members" icon="together" chevron onClick={() => go('communities', 'hobbies')} />
      </Section>
    </>;
  }

  if (page === 'my-interests') {
    const interests = discoveredInterests(life);
    const entry = interest ? state?.interests[interest] : undefined;
    const definition = interest ? personalInterestCatalog[interest] : undefined;
    const pinIssue = interest && entry ? pinInterestIssue(life, interest, !entry.pinned) : null;
    const statusTone = (affinity: number) => affinity >= 60 ? ' interest-status--high' : affinity < 25 ? ' interest-status--low' : '';
    return <>
      {!interests.length && <p className="play-empty">Try an activity or read a book to discover what interests you.</p>}
      {interestGroups.map((group) => {
        const entries = interests.filter(([key]) => personalInterestCatalog[key]!.group === group);
        return entries.length ? <Section key={group} title={group}>
          {entries.map(([key, item]) => <MenuRow key={key} title={personalInterestCatalog[key]!.title} icon={interestIcon(key)}
            opensDialog onClick={() => setInterest(key)}>
            <span className={`play-row-detail interest-status${statusTone(item.affinity)}`}>
              {interestLabel(item.affinity)}{item.pinned ? ' · Pinned' : ''}
            </span>
          </MenuRow>)}
        </Section> : null;
      })}
      {interest && definition && entry && <DetailDialog title={definition.title}
        description={entry.pinned ? `${definition.title} is pinned to your interests. Review how you’ve explored it so far.` : `See how ${definition.title} became part of your recorded interests.`} mode="details" eventCategory="Hobbies" titleIcon={<Icon name={interestIcon(interest)} />}
        onDismiss={() => setInterest(undefined)}>
        <Rows items={[{ label: 'Affinity', value: interestLabel(entry.affinity) }, { label: 'Discovered', value: entry.discovered ?? '—' },
          { label: 'Last explored', value: entry.lastYear }, { label: 'Recorded experiences', value: entry.exposures }]} />
        <Feedback notice={pinIssue} error={problem} />
        <Button disabled={busy || !!pinIssue} onClick={() => void dispatch({ type: 'pin-interest', id: interest, pinned: !entry.pinned })
          .then((saved) => { if (saved) setInterest(undefined); })}>{entry.pinned ? 'Unpin Favorite' : 'Pin Favorite'}</Button>
      </DetailDialog>}
    </>;
  }

  const renderMyHobbies = () => {
    const active = life.skills.hobbies;
    const old = skillIds.filter((skill) => state?.hobbies[skill] && !active.includes(skill));
    const suggestions = suggestedHobbies(life).filter((skill) => !old.includes(skill));
    return <>
      <Section title="Active Hobbies">
        {active.map((skill) => linkHobby(skill, 'my'))}
        {!active.length && <p className="play-empty">Try a hobby before adding it here.</p>}
      </Section>
      {!!suggestions.length && <Section title="Suggested by Your Interests">{suggestions.map((skill) => linkHobby(skill, 'my'))}</Section>}
      {!!old.length && <Section title="Previous Hobbies">{old.map((skill) => linkHobby(skill, 'my'))}</Section>}
      {hobbyDialogs}
      {creation}
    </>;
  };

  const renderCategory = (categoryId?: string) => {
    const category = categories.find((item) => item === categoryId);
    if (!category) return <p className="play-empty">Choose a hobby category.</p>;
    return <>
      <FlatDirectory label={categoryTitles[category]}>
        {skillIds.filter((skill) => skills[skill].category === category).map((skill) => linkHobby(skill, category))}
      </FlatDirectory>
      {hobbyDialogs}
      {creation}
    </>;
  };

  if (page === 'my-hobbies') return renderMyHobbies();

  if (page === 'hobby-category') return renderCategory(id);

  if (page === 'hobby-profile' && isSkillId(id)) {
    const category = categories.find((item) => item === origin);
    return category ? renderCategory(category) : renderMyHobbies();
  }

  if (page === 'creative-projects') return <>
    {projectStatuses.map((status) => {
      const items = projects.filter((item) => item.status === status);
      return items.length ? <Section key={status} title={statusTitles[status]}>{items.map(projectLink)}</Section> : null;
    })}
    <Section title="Start a Project">
      {projectKinds.map((kind) => {
        const choices = choicesForProject(kind);
        const skill = choices.find((item) => !projectStartIssue(life, kind, item)) ?? choices[0]!;
        const issue = projectStartIssue(life, kind, skill);
        return <MenuRow key={kind} title={projectCatalog[kind].name} icon={skills[skill].icon}
          detail={issue ?? skills[skill].name} opensDialog disabled={busy || !!issue} onClick={() => openProject(kind, skill)} />;
      })}
    </Section>
    {creation}
  </>;

  if (page === 'creative-project') {
    const item = projects.find((project) => project.id === id);
    if (!item) return <p className="play-empty">This project is unavailable.</p>;
    const detailed = 'progress' in item ? item : undefined;
    const actions: ProjectChoice[] = item.status === 'in-progress' ? ['work', 'pause', 'abandon'] : item.status === 'paused' ? ['resume', 'abandon'] : [];
    const status: ProjectStatus = item.status;
    const presentations = life.socialRecreation?.presentations.filter(({ project }) => project === item.id) ?? [];
    return <>
      <CatalogProfile key={item.id} life={life} label="Project profile" title={item.title} icon={skills[item.skill].icon}
        detail={statusTitles[status]} category="Hobbies" description="Review this project’s progress and work history."
        details={<Rows items={[{ label: 'Project', value: projectCatalog[item.kind].name }, { label: 'Skill', value: skills[item.skill].name },
          { label: 'Status', value: statusTitles[status] }, { label: 'Started', value: item.started },
          ...(detailed ? [{ label: 'Work sessions', value: detailed.sessions }] : []),
          ...(item.ended === undefined ? [] : [{ label: status === 'completed' ? 'Completed' : 'Abandoned', value: item.ended }]),
          ...(item.quality === undefined ? [] : [{ label: 'Final quality', value: projectQuality(item.quality) }])]} />}>
        {detailed && <PageMeter label="Progress" value={detailed.progress} />}
      </CatalogProfile>
      {detailed && !!actions.length && <Section title="Project Actions">
        {actions.map((choice) => {
          const issue = projectManageIssue(life, detailed, choice);
          return <MenuRow key={choice} title={projectChoices[choice]} detail={issue ?? undefined}
            disabled={busy || !!issue} onClick={() => send({ type: 'manage-project', id: item.id, choice, expected: status, sessions: detailed.sessions })} />;
        })}
      </Section>}
      {status === 'completed' && <Section title="Sharing">
        <MenuRow title="Share a Creative Project" icon="art" opensDialog onClick={() => { clearMessage(); setSharing(true); }} />
        {presentations.map(({ guest, year, reaction }) => <MenuRow key={guest.id} title={guest.name} detail={`${year} · ${reaction}`} />)}
      </Section>}
      {sharing && canOpenCatalogDetails(life) && <ProjectShareDialog life={life} project={item} onDismiss={() => setSharing(false)} />}
    </>;
  }

  const achievements = Object.entries(state?.milestones ?? {}).sort((a, b) => b[1].year - a[1].year);
  return <FlatDirectory label="Personal achievement history">
    {!achievements.length && <p className="play-empty">Your personal milestones will appear here as you pursue interests and projects.</p>}
    {achievements.map(([key, item]) => {
      const ref = projects.find((project) => project.id === item.ref);
      const context = ref?.title ?? personalInterestCatalog[item.ref]?.title ?? (isSkillId(item.ref) ? skills[item.ref].name : undefined);
      const description = achievementNotes[key] ?? (key.startsWith('hobby-years:') ?
        'Counted from years with recorded practice.' : 'First completed project of this type.');
      return <MenuRow key={key} title={personalMilestoneTitle(life, key, item.ref)} detail={[item.year, context].filter(Boolean).join(' · ')}
        icon="star" chevron={!!ref} onClick={ref ? () => go('creative-project', `${ref.id}~achievements`) : undefined}>
        <span className="play-row-detail">{description}</span>
      </MenuRow>;
    })}
    <MenuRow title="Skill Showcase Records" icon="study" detail="See existing skill awards through My Skills"
      chevron onClick={() => go('skills', 'hobbies')} />
  </FlatDirectory>;
}
