'use client';

import type { ImportedClassRecord } from '@/lib/classes';
import type { BreakoutGroups, Question } from '@/lib/models';

import {
  loadPersistedState,
  persistAllQuizzes,
  saveActiveClassId,
  saveBreakoutGroupsByClass,
  saveClasses,
  saveProjectLists,
  saveQuizIndex,
  saveStudents,
} from '@/lib/storage';
import { createUuid } from '@/lib/uuid';

import * as React from 'react';

import type { AppState } from './store/state';
import { useCopy } from '@/i18n/client';
import { appReducer } from './store/app-reducer';
import { initialState } from './store/state';

export type {
  AppState,
  GeneratorState,
  PersistedState,
  QuizPlayState,
  UIState,
} from './store/state';

const AppStoreContext = React.createContext<{
  state: AppState;
  actions: {
    addClass: (name: string) => void;
    selectActiveClass: (id: string | null) => void;
    deleteClass: (id: string) => void;
    clearClasses: () => void;
    importClassRecords: (classes: ImportedClassRecord[]) => void;
    addStudent: (name: string) => void;
    toggleStudentExcluded: (id: string) => void;
    deleteStudent: (id: string) => void;
    clearStudents: () => void;
    updateStudent: (id: string, name: string, classId: string | null) => void;
    createProjectList: (
      name: string,
      projectType: string,
      description: string,
      studentIds: string[],
      groups: string[][]
    ) => void;
    updateProjectList: (
      id: string,
      name: string,
      projectType: string,
      description: string,
      studentIds: string[],
      groups: string[][]
    ) => void;
    deleteProjectList: (id: string) => void;
    setBreakoutGroups: (groups: BreakoutGroups) => void;
    clearBreakoutGroups: () => void;
    resetGenerator: () => void;
    drawStudent: () => void;
    createQuiz: (
      title: string,
      questions: Question[],
      description?: string
    ) => void;
    updateQuiz: (
      id: string,
      title: string,
      questions: Question[],
      description?: string
    ) => void;
    deleteQuiz: (id: string) => void;
    selectQuizForEditor: (id: string | null) => void;
    setEditingQuestion: (id: string | null) => void;
    selectQuizForPlay: (id: string | null) => void;
    drawQuizPair: () => void;
    revealAnswer: () => void;
    resetQuizPlay: () => void;
  };
} | null>(null);

/**
 * Provides global TeacherBuddy state and actions to all child components.
 * Mount once near the app root so hooks can access persisted and class-scoped state.
 */
export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const { t } = useCopy();
  const [state, dispatch] = React.useReducer(appReducer, initialState);

  React.useEffect(() => {
    const persisted = loadPersistedState(t('Class'));
    dispatch({ type: 'HYDRATE_PERSISTED', payload: persisted });
  }, [t]);

  React.useEffect(() => {
    if (!state.ui.isHydrated) return;
    saveClasses(state.persisted.classes);
    saveActiveClassId(state.persisted.activeClassId);
    saveStudents(state.persisted.students);
    saveQuizIndex(state.persisted.quizIndex);
    persistAllQuizzes(state.persisted.quizIndex, state.persisted.quizzes);
    saveProjectLists(state.persisted.projectLists);
    saveBreakoutGroupsByClass(state.persisted.breakoutGroupsByClass);
  }, [state.persisted, state.ui.isHydrated]);

  const actions = React.useMemo(
    () => ({
      addClass: (name: string) =>
        dispatch({
          type: 'ADD_CLASS',
          payload: { id: createUuid(), name },
        }),
      selectActiveClass: (id: string | null) =>
        dispatch({ type: 'SELECT_ACTIVE_CLASS', payload: { id } }),
      deleteClass: (id: string) =>
        dispatch({ type: 'DELETE_CLASS', payload: { id } }),
      clearClasses: () => dispatch({ type: 'CLEAR_CLASSES' }),
      importClassRecords: (classes: ImportedClassRecord[]) =>
        dispatch({ type: 'IMPORT_CLASS_RECORDS', payload: { classes } }),
      addStudent: (name: string) =>
        dispatch({
          type: 'ADD_STUDENT',
          payload: { id: createUuid(), name },
        }),
      toggleStudentExcluded: (id: string) =>
        dispatch({ type: 'TOGGLE_STUDENT_EXCLUDED', payload: { id } }),
      deleteStudent: (id: string) =>
        dispatch({ type: 'DELETE_STUDENT', payload: { id } }),
      clearStudents: () => dispatch({ type: 'CLEAR_STUDENTS' }),
      updateStudent: (id: string, name: string, classId: string | null) =>
        dispatch({ type: 'UPDATE_STUDENT', payload: { id, name, classId } }),
      createProjectList: (
        name: string,
        projectType: string,
        description: string,
        studentIds: string[],
        groups: string[][]
      ) =>
        dispatch({
          type: 'CREATE_PROJECT_LIST',
          payload: {
            id: createUuid(),
            name,
            projectType,
            description,
            studentIds,
            groups,
          },
        }),
      updateProjectList: (
        id: string,
        name: string,
        projectType: string,
        description: string,
        studentIds: string[],
        groups: string[][]
      ) =>
        dispatch({
          type: 'UPDATE_PROJECT_LIST',
          payload: {
            id,
            name,
            projectType,
            description,
            studentIds,
            groups,
          },
        }),
      deleteProjectList: (id: string) =>
        dispatch({ type: 'DELETE_PROJECT_LIST', payload: { id } }),
      setBreakoutGroups: (groups: BreakoutGroups) =>
        dispatch({ type: 'SET_BREAKOUT_GROUPS', payload: groups }),
      clearBreakoutGroups: () => dispatch({ type: 'CLEAR_BREAKOUT_GROUPS' }),
      resetGenerator: () => dispatch({ type: 'RESET_GENERATOR' }),
      drawStudent: () => dispatch({ type: 'DRAW_STUDENT' }),
      createQuiz: (
        title: string,
        questions: Question[],
        description?: string
      ) =>
        dispatch({
          type: 'CREATE_QUIZ',
          payload: { id: createUuid(), title, questions, description },
        }),
      updateQuiz: (
        id: string,
        title: string,
        questions: Question[],
        description?: string
      ) =>
        dispatch({
          type: 'UPDATE_QUIZ',
          payload: { id, title, questions, description },
        }),
      deleteQuiz: (id: string) =>
        dispatch({ type: 'DELETE_QUIZ', payload: { id } }),
      selectQuizForEditor: (id: string | null) =>
        dispatch({ type: 'SELECT_QUIZ_FOR_EDITOR', payload: { id } }),
      setEditingQuestion: (id: string | null) =>
        dispatch({ type: 'SET_EDITING_QUESTION', payload: { id } }),
      selectQuizForPlay: (id: string | null) =>
        dispatch({ type: 'SELECT_QUIZ_FOR_PLAY', payload: { id } }),
      drawQuizPair: () => dispatch({ type: 'DRAW_QUIZ_PAIR' }),
      revealAnswer: () => dispatch({ type: 'REVEAL_ANSWER' }),
      resetQuizPlay: () => dispatch({ type: 'RESET_QUIZ_PLAY' }),
    }),
    []
  );

  const value = React.useMemo(() => ({ state, actions }), [state, actions]);
  return (
    <AppStoreContext.Provider value={value}>
      {children}
    </AppStoreContext.Provider>
  );
}

/**
 * Returns the app store context with current state and bound action creators.
 * Must be used within `AppStoreProvider`.
 */
export function useAppStore() {
  const context = React.useContext(AppStoreContext);
  if (!context) {
    throw new Error('useAppStore must be used within AppStoreProvider');
  }
  return context;
}
