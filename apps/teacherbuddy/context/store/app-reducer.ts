import type {
  BreakoutGroups,
  ProjectList,
  Question,
  Quiz,
  QuizIndexEntry,
  Student,
} from '@/lib/models';

import type { RosterAction } from './roster-reducer';
import type { AppState } from './state';
import { rosterReducer } from './roster-reducer';
import {
  getStudentIdSet,
  getStudentsForClass,
  pruneDomainState,
} from './state';

type AppAction =
  | RosterAction
  | {
      type: 'CREATE_PROJECT_LIST';
      payload: {
        id: string;
        name: string;
        projectType: string;
        description: string;
        studentIds: string[];
        groups: string[][];
      };
    }
  | {
      type: 'UPDATE_PROJECT_LIST';
      payload: {
        id: string;
        name: string;
        projectType: string;
        description: string;
        studentIds: string[];
        groups: string[][];
      };
    }
  | { type: 'DELETE_PROJECT_LIST'; payload: { id: string } }
  | { type: 'SET_BREAKOUT_GROUPS'; payload: BreakoutGroups }
  | { type: 'CLEAR_BREAKOUT_GROUPS' }
  | { type: 'RESET_GENERATOR' }
  | { type: 'DRAW_STUDENT' }
  | {
      type: 'CREATE_QUIZ';
      payload: {
        id: string;
        title: string;
        description?: string;
        questions: Question[];
      };
    }
  | {
      type: 'UPDATE_QUIZ';
      payload: {
        id: string;
        title: string;
        description?: string;
        questions: Question[];
      };
    }
  | { type: 'DELETE_QUIZ'; payload: { id: string } }
  | { type: 'SELECT_QUIZ_FOR_EDITOR'; payload: { id: string | null } }
  | { type: 'SET_EDITING_QUESTION'; payload: { id: string | null } }
  | { type: 'SELECT_QUIZ_FOR_PLAY'; payload: { id: string | null } }
  | { type: 'DRAW_QUIZ_PAIR' }
  | { type: 'REVEAL_ANSWER' }
  | { type: 'RESET_QUIZ_PLAY' };

/** Reject stale, duplicate or cross-class project membership before it reaches storage. */
function validProjectRoster(
  students: Student[],
  classId: string,
  { studentIds, groups }: Pick<ProjectList, 'studentIds' | 'groups'>
) {
  const available = getStudentIdSet(getStudentsForClass(students, classId));
  const members = new Set(studentIds);
  if (!members.size || members.size !== studentIds.length) return false;
  if (!studentIds.every((id) => available.has(id))) return false;
  if (!groups.length) return true;
  const assigned = groups.flat();
  return (
    assigned.length === members.size &&
    new Set(assigned).size === members.size &&
    assigned.every((id) => members.has(id))
  );
}

/**
 * Returns a random item from a non-empty list.
 * Expects at least one entry and throws if called with an empty array.
 */
const pickRandomItem = <T>(items: [T, ...T[]]): T =>
  items[Math.floor(Math.random() * items.length)]!;

const getSortedQuizIndex = (index: QuizIndexEntry[]) =>
  [...index].sort((a, b) => b.createdAt - a.createdAt);

/**
 * Trims optional description input and drops empty values.
 *
 * @param description - Raw description text from quiz actions.
 * @returns Normalized non-empty description or `undefined`.
 */
const normalizeOptionalDescription = (description?: string) => {
  const normalized = description?.trim();
  return normalized ? normalized : undefined;
};

/** Apply project, draw and quiz actions, delegating roster changes to the class reducer. */
export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'CREATE_PROJECT_LIST': {
      const classId = state.persisted.activeClassId;
      if (!classId) return state;
      const name = action.payload.name.trim();
      const projectType = action.payload.projectType.trim();
      if (!name || !projectType) return state;
      const studentIds = action.payload.studentIds;
      if (
        !validProjectRoster(state.persisted.students, classId, action.payload)
      )
        return state;
      const projectList: ProjectList = {
        id: action.payload.id,
        classId,
        name,
        projectType,
        description: action.payload.description.trim(),
        studentIds,
        groups: action.payload.groups,
        createdAt: Date.now(),
      };
      return {
        ...state,
        persisted: {
          ...state.persisted,
          projectLists: [projectList, ...state.persisted.projectLists],
        },
      };
    }
    case 'UPDATE_PROJECT_LIST': {
      const existing = state.persisted.projectLists.find(
        (list) => list.id === action.payload.id
      );
      if (!existing) return state;
      const name = action.payload.name.trim();
      const projectType = action.payload.projectType.trim();
      if (!name || !projectType) return state;
      const studentIds = action.payload.studentIds;
      if (
        existing.classId !== state.persisted.activeClassId ||
        !validProjectRoster(
          state.persisted.students,
          existing.classId,
          action.payload
        )
      )
        return state;
      const projectLists = state.persisted.projectLists.map((list) =>
        list.id === action.payload.id
          ? {
              ...list,
              classId: existing.classId,
              name,
              projectType,
              description: action.payload.description.trim(),
              studentIds,
              groups: action.payload.groups,
            }
          : list
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          projectLists,
        },
      };
    }
    case 'SET_BREAKOUT_GROUPS': {
      return {
        ...state,
        persisted: {
          ...state.persisted,
          breakoutGroupsByClass: {
            ...state.persisted.breakoutGroupsByClass,
            [action.payload.classId]: action.payload,
          },
        },
      };
    }
    case 'DELETE_PROJECT_LIST': {
      const projectLists = state.persisted.projectLists.filter(
        (list) => list.id !== action.payload.id
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          projectLists,
        },
      };
    }
    case 'CLEAR_BREAKOUT_GROUPS': {
      const activeClassId = state.persisted.activeClassId;
      if (!activeClassId) return state;
      const breakoutGroupsByClass = {
        ...state.persisted.breakoutGroupsByClass,
      };
      delete breakoutGroupsByClass[activeClassId];
      return {
        ...state,
        persisted: {
          ...state.persisted,
          breakoutGroupsByClass,
        },
      };
    }
    case 'RESET_GENERATOR': {
      return {
        ...state,
        domain: {
          ...state.domain,
          generator: {
            usedStudentIds: [],
            currentStudentId: null,
          },
        },
      };
    }
    case 'DRAW_STUDENT': {
      const drawn = new Set(state.domain.generator.usedStudentIds);
      const activeClassId = state.persisted.activeClassId;
      const availableStudentIds = getStudentsForClass(
        state.persisted.students,
        activeClassId
      )
        .filter((student) => student.status === 'active')
        .filter((student) => !drawn.has(student.id))
        .map((student) => student.id);

      if (!availableStudentIds.length) return state;

      const nextStudentId = pickRandomItem(
        availableStudentIds as [string, ...string[]]
      );

      return {
        ...state,
        domain: {
          ...state.domain,
          generator: {
            currentStudentId: nextStudentId,
            usedStudentIds: [
              ...state.domain.generator.usedStudentIds,
              nextStudentId,
            ],
          },
        },
      };
    }
    case 'CREATE_QUIZ': {
      const title = action.payload.title.trim();
      if (!title) return state;
      const description = normalizeOptionalDescription(
        action.payload.description
      );
      const timestamp = Date.now();
      const quiz: Quiz = {
        id: action.payload.id,
        title,
        ...(description ? { description } : {}),
        questions: action.payload.questions,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const quizIndexEntry: QuizIndexEntry = {
        id: quiz.id,
        title: quiz.title,
        createdAt: quiz.createdAt,
      };
      const quizIndex = getSortedQuizIndex([
        ...state.persisted.quizIndex,
        quizIndexEntry,
      ]);
      const quizzes = {
        ...state.persisted.quizzes,
        [quiz.id]: quiz,
      };
      return {
        ...state,
        persisted: {
          ...state.persisted,
          quizIndex,
          quizzes,
        },
        domain: pruneDomainState(
          state.domain,
          state.persisted.students,
          quizzes,
          state.persisted.activeClassId
        ),
        ui: {
          ...state.ui,
          quizEditor: {
            ...state.ui.quizEditor,
            activeQuizId: quiz.id,
            editingQuestionId: null,
          },
        },
      };
    }
    case 'UPDATE_QUIZ': {
      const existing = state.persisted.quizzes[action.payload.id];
      if (!existing) return state;
      const title = action.payload.title.trim();
      if (!title) return state;
      const description = normalizeOptionalDescription(
        action.payload.description
      );
      const updated: Quiz = {
        ...existing,
        title,
        questions: action.payload.questions,
        updatedAt: Date.now(),
      };
      if (description) {
        updated.description = description;
      } else {
        delete updated.description;
      }
      const quizzes = {
        ...state.persisted.quizzes,
        [updated.id]: updated,
      };
      const quizIndex = getSortedQuizIndex(
        state.persisted.quizIndex.map((entry) =>
          entry.id === updated.id ? { ...entry, title: updated.title } : entry
        )
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          quizIndex,
          quizzes,
        },
        domain: pruneDomainState(
          state.domain,
          state.persisted.students,
          quizzes,
          state.persisted.activeClassId
        ),
      };
    }
    case 'DELETE_QUIZ': {
      const quizIndex = state.persisted.quizIndex.filter(
        (entry) => entry.id !== action.payload.id
      );
      const quizzes = { ...state.persisted.quizzes };
      delete quizzes[action.payload.id];

      const nextActiveId =
        state.ui.quizEditor.activeQuizId === action.payload.id
          ? null
          : state.ui.quizEditor.activeQuizId;

      return {
        ...state,
        persisted: {
          ...state.persisted,
          quizIndex,
          quizzes,
        },
        domain: pruneDomainState(
          state.domain,
          state.persisted.students,
          quizzes,
          state.persisted.activeClassId
        ),
        ui: {
          ...state.ui,
          quizEditor: {
            ...state.ui.quizEditor,
            activeQuizId: nextActiveId,
            editingQuestionId: null,
          },
        },
      };
    }
    case 'SELECT_QUIZ_FOR_EDITOR': {
      const nextId =
        action.payload.id && state.persisted.quizzes[action.payload.id]
          ? action.payload.id
          : null;
      return {
        ...state,
        ui: {
          ...state.ui,
          quizEditor: {
            ...state.ui.quizEditor,
            activeQuizId: nextId,
            editingQuestionId: null,
          },
        },
      };
    }
    case 'SET_EDITING_QUESTION': {
      return {
        ...state,
        ui: {
          ...state.ui,
          quizEditor: {
            ...state.ui.quizEditor,
            editingQuestionId: action.payload.id,
          },
        },
      };
    }
    case 'SELECT_QUIZ_FOR_PLAY': {
      const nextId =
        action.payload.id && state.persisted.quizzes[action.payload.id]
          ? action.payload.id
          : null;
      return {
        ...state,
        domain: {
          ...state.domain,
          quizPlay: {
            selectedQuizId: nextId,
            usedQuestionIds: [],
            usedStudentIds: [],
            currentQuestionId: null,
            currentStudentId: null,
            answerRevealed: false,
          },
        },
      };
    }
    case 'DRAW_QUIZ_PAIR': {
      const quizId = state.domain.quizPlay.selectedQuizId;
      if (!quizId) return state;
      const quiz = state.persisted.quizzes[quizId];
      if (!quiz) return state;

      const usedQuestions = new Set(state.domain.quizPlay.usedQuestionIds);
      const usedStudents = new Set(state.domain.quizPlay.usedStudentIds);
      const availableQuestionIds = quiz.questions
        .filter((question) => !usedQuestions.has(question.id))
        .map((question) => question.id);

      const availableStudentIds = getStudentsForClass(
        state.persisted.students,
        state.persisted.activeClassId
      )
        .filter((student) => student.status === 'active')
        .filter((student) => !usedStudents.has(student.id))
        .map((student) => student.id);

      if (!availableQuestionIds.length || !availableStudentIds.length)
        return state;

      const nextQuestionId = pickRandomItem(
        availableQuestionIds as [string, ...string[]]
      );
      const nextStudentId = pickRandomItem(
        availableStudentIds as [string, ...string[]]
      );

      return {
        ...state,
        domain: {
          ...state.domain,
          quizPlay: {
            ...state.domain.quizPlay,
            currentQuestionId: nextQuestionId,
            currentStudentId: nextStudentId,
            usedQuestionIds: [
              ...state.domain.quizPlay.usedQuestionIds,
              nextQuestionId,
            ],
            usedStudentIds: [
              ...state.domain.quizPlay.usedStudentIds,
              nextStudentId,
            ],
            answerRevealed: false,
          },
        },
      };
    }
    case 'REVEAL_ANSWER': {
      if (!state.domain.quizPlay.currentQuestionId) return state;
      return {
        ...state,
        domain: {
          ...state.domain,
          quizPlay: {
            ...state.domain.quizPlay,
            answerRevealed: true,
          },
        },
      };
    }
    case 'RESET_QUIZ_PLAY': {
      return {
        ...state,
        domain: {
          ...state.domain,
          quizPlay: {
            ...state.domain.quizPlay,
            usedQuestionIds: [],
            usedStudentIds: [],
            currentQuestionId: null,
            currentStudentId: null,
            answerRevealed: false,
          },
        },
      };
    }
    default:
      return rosterReducer(state, action);
  }
}
