import type { ProjectList } from '@/lib/models';

import {
  loadProjectLists,
  saveActiveClassId,
  saveClasses,
  saveProjectLists,
  saveStudents,
} from '@/lib/storage';

import { act, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithProvider } from '@/__tests__/test-utils';
import ProjectListBuilder from '@/components/projects/project-list-builder';
import ProjectListView from '@/components/projects/project-list-view';
import { AppStoreProvider, useAppStore } from '@/context/app-store';

const initial: ProjectList = {
  id: 'project',
  classId: 'one',
  name: 'Nature',
  projectType: 'Lab',
  description: '',
  studentIds: ['a', 'b', 'c'],
  groups: [['a', 'b'], ['c']],
  createdAt: 100,
};

/** Exercise both shared picker layouts without changing the host's window. */
function setMobile(mobile: boolean) {
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: mobile && media.includes('max-width'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
  vi.stubGlobal('innerWidth', mobile ? 375 : 1050);
}

beforeEach(() => {
  localStorage.clear();
  setMobile(false);
  saveClasses([
    { id: 'one', name: 'Class One', createdAt: 1 },
    { id: 'two', name: 'Class Two', createdAt: 2 },
  ]);
  saveActiveClassId('one');
  saveStudents([
    { id: 'c', classId: 'one', name: 'Casey', status: 'active', createdAt: 1 },
    { id: 'b', classId: 'one', name: 'Bea', status: 'active', createdAt: 2 },
    { id: 'a', classId: 'one', name: 'Alex', status: 'active', createdAt: 3 },
    { id: 'd', classId: 'one', name: 'Dana', status: 'excluded', createdAt: 4 },
    { id: 'e', classId: 'two', name: 'Ellis', status: 'active', createdAt: 5 },
  ]);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('project lists', () => {
  it('creates a list in name order using only visible members of the active class', async () => {
    const user = userEvent.setup();
    renderWithProvider(<ProjectListBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Select all' }));
    expect(screen.getByText('3 students selected.')).toBeInTheDocument();
    expect(screen.queryByText('Ellis')).toBeNull();
    await user.type(screen.getByLabelText('Project name'), 'Readings');
    await user.type(screen.getByLabelText('Project type'), 'Individual');
    await user.click(screen.getByRole('button', { name: 'Save Project List' }));
    expect(loadProjectLists()).toMatchObject([
      {
        name: 'Readings',
        studentIds: ['a', 'b', 'c'],
        groups: [],
        classId: 'one',
      },
    ]);
    expect(screen.getByText('0 students selected.')).toBeInTheDocument();
  });

  it('moves a member to a different group, adds an absent student once and never shows the other class', async () => {
    saveProjectLists([initial]);
    const user = userEvent.setup();
    renderWithProvider(<ProjectListView />);
    await user.click(await screen.findByRole('button', { name: 'Edit list' }));
    expect(screen.queryByText('Ellis')).toBeNull();
    expect(screen.queryByText('Dana')).toBeNull();
    await user.click(
      screen.getByRole('checkbox', { name: 'Include absent students' })
    );
    await user.click(screen.getByRole('button', { name: 'Add Dana' }));
    expect(screen.queryByRole('button', { name: 'Add Dana' })).toBeNull();
    await user.click(screen.getByRole('combobox', { name: 'Group for Alex' }));
    await user.click(await screen.findByRole('option', { name: 'Group 2' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(loadProjectLists()).toEqual([
      {
        ...initial,
        studentIds: ['b', 'c', 'd', 'a'],
        groups: [['b'], ['c', 'd', 'a']],
      },
    ]);
  });

  it('cancels the draft without migrating old records and limits subsequent saves to this class', async () => {
    const old = { ...initial, studentIds: ['a', 'e'], groups: [] };
    saveProjectLists([old]);
    const user = userEvent.setup();
    renderWithProvider(<ProjectListView />);
    await user.click(await screen.findByRole('button', { name: 'Edit list' }));
    await user.click(screen.getByRole('button', { name: 'Remove Alex' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(
      screen.getByText('Select at least one student to continue.')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(loadProjectLists()).toEqual([old]);
    await user.click(screen.getByRole('button', { name: 'Edit list' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(loadProjectLists()).toEqual([{ ...old, studentIds: ['a'] }]);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(loadProjectLists()).toHaveLength(1);
    await user.click(
      within(dialog).getByRole('button', { name: 'Delete List' })
    );
    expect(loadProjectLists()).toEqual([]);
  });

  it('uses the same class and selection in the mobile bottom sheet', async () => {
    setMobile(true);
    const user = userEvent.setup();
    renderWithProvider(<ProjectListBuilder />);
    await user.click(
      await screen.findByRole('button', { name: 'Select Students (0)' })
    );
    const dialog = await screen.findByRole('dialog', {
      name: 'Select Students',
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Select all' })
    );
    expect(within(dialog).queryByText('Ellis')).toBeNull();
    await user.click(
      within(dialog).getByRole('button', { name: 'Done (3 selected)' })
    );
    expect(
      await screen.findByRole('button', { name: 'Select Students (3)' })
    ).toBeInTheDocument();
  });

  it('rejects invalid memberships even if an action bypasses the picker', () => {
    saveProjectLists([initial]);
    const { result } = renderHook(useAppStore, { wrapper: AppStoreProvider });
    act(() => {
      const { createProjectList, updateProjectList } = result.current.actions;
      createProjectList('Other class', 'Lab', '', ['e'], []);
      createProjectList('Duplicate', 'Lab', '', ['b', 'b'], []);
      updateProjectList(initial.id, 'Cross-class', 'Lab', '', ['a', 'e'], []);
      updateProjectList(initial.id, 'Foreign group', 'Lab', '', ['a'], [['e']]);
      updateProjectList(
        initial.id,
        'Duplicate group',
        'Lab',
        '',
        ['a', 'b'],
        [['a'], ['a']]
      );
    });
    expect(result.current.state.persisted.projectLists).toEqual([initial]);
  });
});
