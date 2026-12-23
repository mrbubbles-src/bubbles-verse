'use client';

import { normalizeStudentName } from '@/lib/students';

import { useMemo, useSyncExternalStore } from 'react';

type StudentGeneratorState = {
  students: string[];
  generated: string[];
  currentName: string | null;
};

const STORAGE_KEY = 'teacherbuddy:student-generator';
const LEGACY_STORAGE_KEY = 'teacherbuddy:students';

const EMPTY_STATE: StudentGeneratorState = {
  students: [],
  generated: [],
  currentName: null,
};

/** Accept only actual names from old string arrays. Current class rosters contain objects. */
function sanitizeList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .filter((entry): entry is string => typeof entry === 'string')
        .map(normalizeStudentName)
        .filter(Boolean)
    )
  );
}

/** Read the standalone generator first. The historical key is read-only and now belongs to classes. */
function readSnapshot() {
  return (
    localStorage.getItem(STORAGE_KEY) ??
    localStorage.getItem(LEGACY_STORAGE_KEY)
  );
}

/** Restore only names and matching history. Never expose invalid records in a draw. */
function parseSnapshot(raw: string | null): StudentGeneratorState {
  if (!raw) return EMPTY_STATE;
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data))
      return { ...EMPTY_STATE, students: sanitizeList(data) };
    if (!data || typeof data !== 'object' || !('students' in data))
      return EMPTY_STATE;
    const students = sanitizeList(data.students);
    const names = new Set(students);
    const generated =
      'generated' in data
        ? sanitizeList(data.generated).filter((name) => names.has(name))
        : [];
    const currentName =
      'currentName' in data &&
      typeof data.currentName === 'string' &&
      names.has(data.currentName)
        ? data.currentName
        : null;
    return { students, generated, currentName };
  } catch {
    return EMPTY_STATE;
  }
}

/** Subscribe to this tab's writes and changes from other tabs on the same origin. */
function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(STORAGE_KEY, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(STORAGE_KEY, notify);
  };
}

/** Write only the standalone key. Mounting or drawing must leave the class roster intact. */
function save(state: StudentGeneratorState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event(STORAGE_KEY));
}

/** Keep the standalone picker synchronized with browser storage and draw without replacement. */
export function useStudentGenerator() {
  const raw = useSyncExternalStore(subscribe, readSnapshot, () => null);
  const state = useMemo(() => parseSnapshot(raw), [raw]);
  const { students, generated } = state;
  const generatedSet = useMemo(() => new Set(generated), [generated]);
  const remaining = useMemo(
    () => students.filter((name) => !generatedSet.has(name)),
    [students, generatedSet]
  );
  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => a.localeCompare(b)),
    [students]
  );

  /** Normalize one name and append it without changing previous draws. */
  function addStudent(name: string) {
    const normalized = normalizeStudentName(name);
    if (!normalized) return false;
    const current = parseSnapshot(readSnapshot());
    if (!current.students.includes(normalized))
      save({ ...current, students: [...current.students, normalized] });
    return true;
  }

  /** Pick from the latest persisted list, including edits made in another tab. */
  function generateStudent() {
    const current = parseSnapshot(readSnapshot());
    const used = new Set(current.generated);
    const options = current.students.filter((name) => !used.has(name));
    const name = options[Math.floor(Math.random() * options.length)];
    if (name)
      save({
        ...current,
        currentName: name,
        generated: [...current.generated, name],
      });
  }

  /** Start a new round while preserving all registered names. */
  function resetGenerator() {
    save({
      ...parseSnapshot(readSnapshot()),
      currentName: null,
      generated: [],
    });
  }
  return {
    ...state,
    generatedSet,
    remaining,
    sortedStudents,
    addStudent,
    generateStudent,
    resetGenerator,
  };
}
