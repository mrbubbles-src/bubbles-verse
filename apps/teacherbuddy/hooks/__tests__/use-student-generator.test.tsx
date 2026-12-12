import { StrictMode } from 'react';

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import StudentNameGenerator from '@/components/student-name-generator';
import { useStudentGenerator } from '@/hooks/use-student-generator';

const roster = 'teacherbuddy:students';
const picker = 'teacherbuddy:student-generator';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('standalone student generator', () => {
  it('keeps the active class untouched across mount, add, draw, and reset', () => {
    const original = JSON.stringify([
      { id: 's1', name: 'Class member', classId: 'c1' },
    ]);
    localStorage.setItem(roster, original);
    const { result } = renderHook(useStudentGenerator, { wrapper: StrictMode });
    expect(result.current.students).toEqual([]);
    expect(localStorage.getItem(picker)).toBeNull();

    act(() => {
      expect(result.current.addStudent('  ')).toBe(false);
      result.current.addStudent('  Alex   Lane ');
      result.current.addStudent('Alex Lane');
      result.current.addStudent('Lee');
      result.current.generateStudent();
      result.current.generateStudent();
      result.current.generateStudent();
    });
    expect(result.current.students).toEqual(['Alex Lane', 'Lee']);
    expect([...result.current.generated].sort()).toEqual(['Alex Lane', 'Lee']);
    expect(result.current.remaining).toEqual([]);
    act(() => result.current.resetGenerator());
    expect(result.current.currentName).toBeNull();
    expect(result.current.remaining).toEqual(['Alex Lane', 'Lee']);
    expect(localStorage.getItem(roster)).toBe(original);
  });

  it('accepts names from the historical list and keeps that source read-only', () => {
    const legacy = JSON.stringify(['  Lena ', 'Lena', null, '', 'Max']);
    localStorage.setItem(roster, legacy);
    render(<StudentNameGenerator />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Student name'), {
      target: { value: 'Ana' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Student' }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate!' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(
      screen
        .getByRole('link', { name: 'student generator documentation' })
        .getAttribute('target')
    ).toBe('_blank');
    expect(localStorage.getItem(roster)).toBe(legacy);
    expect(JSON.parse(localStorage.getItem(picker) ?? '{}').students).toEqual([
      'Lena',
      'Max',
      'Ana',
    ]);
  });

  it('reacts to another tab and drops invalid selections without writing on read', () => {
    localStorage.setItem(picker, '{');
    const { result } = renderHook(useStudentGenerator);
    expect(result.current.students).toEqual([]);
    const value = JSON.stringify({
      students: ['Ana', 'Kai'],
      generated: ['Ana', 'Former'],
      currentName: 'Former',
    });
    act(() => {
      localStorage.setItem(picker, value);
      window.dispatchEvent(new Event('storage'));
    });
    expect(result.current.currentName).toBeNull();
    expect(result.current.generated).toEqual(['Ana']);
    expect(result.current.remaining).toEqual(['Kai']);
    expect(localStorage.getItem(picker)).toBe(value);
  });
});
