import type { ImportedClassRecord } from '@/lib/classes';
import type { Classroom, Student } from '@/lib/models';

import { normalizeClassName } from '@/lib/classes';
import { normalizeStudentName, studentNameKey } from '@/lib/students';
import { createUuid } from '@/lib/uuid';

import type { AppState, PersistedState } from './state';
import { pruneDomainState } from './state';

export type RosterAction =
  | { type: 'HYDRATE_PERSISTED'; payload: PersistedState }
  | { type: 'ADD_CLASS'; payload: { id: string; name: string } }
  | { type: 'SELECT_ACTIVE_CLASS'; payload: { id: string | null } }
  | { type: 'DELETE_CLASS'; payload: { id: string } }
  | { type: 'CLEAR_CLASSES' }
  | {
      type: 'IMPORT_CLASS_RECORDS';
      payload: { classes: ImportedClassRecord[] };
    }
  | { type: 'ADD_STUDENT'; payload: { id: string; name: string } }
  | { type: 'TOGGLE_STUDENT_EXCLUDED'; payload: { id: string } }
  | { type: 'DELETE_STUDENT'; payload: { id: string } }
  | { type: 'CLEAR_STUDENTS' }
  | {
      type: 'UPDATE_STUDENT';
      payload: { id: string; name: string; classId: string | null };
    };

/**
 * Resolves a valid active class ID from available classes.
 * Falls back to the first class or null when no classes exist.
 */
const resolveActiveClassId = (
  classes: Classroom[],
  activeClassId: string | null
): string | null => {
  if (!classes.length) return null;
  if (activeClassId && classes.some((entry) => entry.id === activeClassId)) {
    return activeClassId;
  }
  return classes[0]!.id;
};

const toggleStudentStatus = (status: Student['status']): Student['status'] =>
  status === 'active' ? 'excluded' : 'active';

/** Reconcile the active class, dependent selections and groups when the roster changes. */
export function rosterReducer(state: AppState, action: RosterAction): AppState {
  switch (action.type) {
    case 'HYDRATE_PERSISTED': {
      const persisted = action.payload;
      const activeClassId = resolveActiveClassId(
        persisted.classes,
        persisted.activeClassId
      );
      return {
        ...state,
        persisted: {
          ...persisted,
          activeClassId,
        },
        domain: pruneDomainState(
          state.domain,
          persisted.students,
          persisted.quizzes,
          activeClassId
        ),
        ui: {
          ...state.ui,
          isHydrated: true,
        },
      };
    }
    case 'ADD_CLASS': {
      const normalized = normalizeClassName(action.payload.name);
      if (!normalized) return state;

      const exists = state.persisted.classes.some(
        (entry) =>
          normalizeClassName(entry.name).toLocaleLowerCase() ===
          normalized.toLocaleLowerCase()
      );
      if (exists) return state;

      const classes = [
        ...state.persisted.classes,
        {
          id: action.payload.id,
          name: normalized,
          createdAt: Date.now(),
        },
      ];
      const activeClassId = state.persisted.activeClassId ?? action.payload.id;

      return {
        ...state,
        persisted: {
          ...state.persisted,
          classes,
          activeClassId,
        },
      };
    }
    case 'SELECT_ACTIVE_CLASS': {
      const activeClassId = resolveActiveClassId(
        state.persisted.classes,
        action.payload.id
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          activeClassId,
        },
        domain: pruneDomainState(
          state.domain,
          state.persisted.students,
          state.persisted.quizzes,
          activeClassId
        ),
      };
    }
    case 'DELETE_CLASS': {
      const classes = state.persisted.classes.filter(
        (entry) => entry.id !== action.payload.id
      );
      const activeClassId = resolveActiveClassId(
        classes,
        state.persisted.activeClassId === action.payload.id
          ? null
          : state.persisted.activeClassId
      );

      const students = state.persisted.students.filter(
        (student) => student.classId !== action.payload.id
      );
      const projectLists = state.persisted.projectLists.filter(
        (list) => list.classId !== action.payload.id
      );

      const breakoutGroupsByClass = {
        ...state.persisted.breakoutGroupsByClass,
      };
      delete breakoutGroupsByClass[action.payload.id];

      return {
        ...state,
        persisted: {
          ...state.persisted,
          classes,
          activeClassId,
          students,
          projectLists,
          breakoutGroupsByClass,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          activeClassId
        ),
      };
    }
    case 'CLEAR_CLASSES': {
      return {
        ...state,
        persisted: {
          ...state.persisted,
          classes: [],
          activeClassId: null,
          students: [],
          projectLists: [],
          breakoutGroupsByClass: {},
        },
        domain: pruneDomainState(
          state.domain,
          [],
          state.persisted.quizzes,
          null
        ),
      };
    }
    case 'IMPORT_CLASS_RECORDS': {
      let classes = [...state.persisted.classes];
      let students = [...state.persisted.students];

      const classNameToId = new Map(
        classes.map((entry) => [
          normalizeClassName(entry.name).toLocaleLowerCase(),
          entry.id,
        ])
      );

      const classIdSet = new Set(classes.map((entry) => entry.id));
      const studentIdSet = new Set(students.map((student) => student.id));

      for (const classRecord of action.payload.classes) {
        const normalizedClassName = normalizeClassName(classRecord.className);
        if (!normalizedClassName) continue;

        const classKey = normalizedClassName.toLocaleLowerCase();
        let classId = classNameToId.get(classKey) ?? null;

        if (!classId) {
          const hintedId =
            classRecord.idHint && !classIdSet.has(classRecord.idHint)
              ? classRecord.idHint
              : null;
          classId = hintedId ?? createUuid();
          classIdSet.add(classId);
          classNameToId.set(classKey, classId);
          classes = [
            ...classes,
            {
              id: classId,
              name: normalizedClassName,
              createdAt: Date.now(),
            },
          ];
        }

        const dedupeByName = new Set<string>();
        const importedStudents: Student[] = [];

        for (const studentRecord of classRecord.students) {
          const normalizedStudentName = normalizeStudentName(
            studentRecord.name
          );
          if (!normalizedStudentName) continue;

          const studentKey = studentNameKey(normalizedStudentName);
          if (dedupeByName.has(studentKey)) continue;
          dedupeByName.add(studentKey);

          const hintedStudentId =
            studentRecord.idHint && !studentIdSet.has(studentRecord.idHint)
              ? studentRecord.idHint
              : null;
          const studentId = hintedStudentId ?? createUuid();
          studentIdSet.add(studentId);

          importedStudents.push({
            id: studentId,
            name: normalizedStudentName,
            status: 'active',
            classId,
            createdAt: Date.now(),
          });
        }

        students = [
          ...students.filter((student) => student.classId !== classId),
          ...importedStudents,
        ];
      }

      const activeClassId = resolveActiveClassId(
        classes,
        state.persisted.activeClassId
      );

      return {
        ...state,
        persisted: {
          ...state.persisted,
          classes,
          students,
          activeClassId,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          activeClassId
        ),
      };
    }
    case 'ADD_STUDENT': {
      const activeClassId = state.persisted.activeClassId;
      if (!activeClassId) return state;

      const normalized = normalizeStudentName(action.payload.name);
      if (!normalized) return state;

      const nextKey = studentNameKey(normalized);
      const alreadyExists = state.persisted.students.some(
        (student) =>
          student.classId === activeClassId &&
          studentNameKey(student.name) === nextKey
      );
      if (alreadyExists) return state;

      const nextStudent: Student = {
        id: action.payload.id,
        name: normalized,
        status: 'active',
        classId: activeClassId,
        createdAt: Date.now(),
      };
      const students = [...state.persisted.students, nextStudent];
      return {
        ...state,
        persisted: {
          ...state.persisted,
          students,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          activeClassId
        ),
      };
    }
    case 'TOGGLE_STUDENT_EXCLUDED': {
      const students = state.persisted.students.map((student) =>
        student.id === action.payload.id
          ? {
              ...student,
              status: toggleStudentStatus(student.status),
            }
          : student
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          students,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          state.persisted.activeClassId
        ),
      };
    }
    case 'DELETE_STUDENT': {
      const students = state.persisted.students.filter(
        (student) => student.id !== action.payload.id
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          students,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          state.persisted.activeClassId
        ),
      };
    }
    case 'UPDATE_STUDENT': {
      const existingStudent = state.persisted.students.find(
        (student) => student.id === action.payload.id
      );
      if (!existingStudent) return state;

      const normalizedName = normalizeStudentName(action.payload.name);
      if (!normalizedName) return state;

      const nextClassId =
        action.payload.classId &&
        state.persisted.classes.some(
          (entry) => entry.id === action.payload.classId
        )
          ? action.payload.classId
          : existingStudent.classId;

      const nextKey = studentNameKey(normalizedName);
      const hasDuplicate = state.persisted.students.some(
        (student) =>
          student.id !== action.payload.id &&
          student.classId === nextClassId &&
          studentNameKey(student.name) === nextKey
      );
      if (hasDuplicate) return state;

      const students = state.persisted.students.map((student) =>
        student.id === action.payload.id
          ? { ...student, name: normalizedName, classId: nextClassId }
          : student
      );

      return {
        ...state,
        persisted: {
          ...state.persisted,
          students,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          state.persisted.activeClassId
        ),
      };
    }
    case 'CLEAR_STUDENTS': {
      const activeClassId = state.persisted.activeClassId;
      if (!activeClassId) return state;

      const students = state.persisted.students.filter(
        (student) => student.classId !== activeClassId
      );

      const projectLists = state.persisted.projectLists.filter(
        (list) => list.classId !== activeClassId
      );

      const breakoutGroupsByClass = {
        ...state.persisted.breakoutGroupsByClass,
      };
      delete breakoutGroupsByClass[activeClassId];

      return {
        ...state,
        persisted: {
          ...state.persisted,
          students,
          projectLists,
          breakoutGroupsByClass,
        },
        domain: pruneDomainState(
          state.domain,
          students,
          state.persisted.quizzes,
          activeClassId
        ),
      };
    }
    default:
      return state;
  }
}
