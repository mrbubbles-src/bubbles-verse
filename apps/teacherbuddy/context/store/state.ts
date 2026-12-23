import type {
  BreakoutGroups,
  Classroom,
  ProjectList,
  Quiz,
  QuizIndexEntry,
  Student,
} from '@/lib/models';

export type PersistedState = {
  classes: Classroom[];
  activeClassId: string | null;
  students: Student[];
  quizIndex: QuizIndexEntry[];
  quizzes: Record<string, Quiz>;
  projectLists: ProjectList[];
  breakoutGroupsByClass: Record<string, BreakoutGroups>;
};

export type GeneratorState = {
  usedStudentIds: string[];
  currentStudentId: string | null;
};

export type QuizPlayState = {
  selectedQuizId: string | null;
  usedQuestionIds: string[];
  usedStudentIds: string[];
  currentQuestionId: string | null;
  currentStudentId: string | null;
  answerRevealed: boolean;
};

export type UIState = {
  quizEditor: {
    activeQuizId: string | null;
    editingQuestionId: string | null;
  };
  isHydrated: boolean;
};

export type AppState = {
  persisted: PersistedState;
  domain: {
    generator: GeneratorState;
    quizPlay: QuizPlayState;
  };
  ui: UIState;
};

export const initialState: AppState = {
  persisted: {
    classes: [],
    activeClassId: null,
    students: [],
    quizIndex: [],
    quizzes: {},
    projectLists: [],
    breakoutGroupsByClass: {},
  },
  domain: {
    generator: {
      usedStudentIds: [],
      currentStudentId: null,
    },
    quizPlay: {
      selectedQuizId: null,
      usedQuestionIds: [],
      usedStudentIds: [],
      currentQuestionId: null,
      currentStudentId: null,
      answerRevealed: false,
    },
  },
  ui: {
    quizEditor: {
      activeQuizId: null,
      editingQuestionId: null,
    },
    isHydrated: false,
  },
};

/**
 * Returns students that belong to the provided class.
 * Used to scope roster-driven tools to the active class.
 */
export const getStudentsForClass = (
  students: Student[],
  classId: string | null
) => {
  if (!classId) return [];
  return students.filter((student) => student.classId === classId);
};

export const getStudentIdSet = (students: Student[]) =>
  new Set(students.map((student) => student.id));

const pruneGeneratorState = (
  generator: GeneratorState,
  students: Student[],
  activeClassId: string | null
) => {
  const classStudents = getStudentsForClass(students, activeClassId);
  const studentIds = getStudentIdSet(classStudents);
  const usedStudentIds = generator.usedStudentIds.filter((id) =>
    studentIds.has(id)
  );
  const currentStudentId =
    generator.currentStudentId && studentIds.has(generator.currentStudentId)
      ? generator.currentStudentId
      : null;
  return {
    usedStudentIds,
    currentStudentId,
  };
};

const pruneQuizPlayState = (
  quizPlay: QuizPlayState,
  students: Student[],
  quizzes: Record<string, Quiz>,
  activeClassId: string | null
) => {
  const classStudents = getStudentsForClass(students, activeClassId);
  const studentIds = getStudentIdSet(classStudents);
  const selectedQuiz = quizPlay.selectedQuizId
    ? quizzes[quizPlay.selectedQuizId]
    : null;

  if (!selectedQuiz) {
    return {
      selectedQuizId: null,
      usedQuestionIds: [],
      usedStudentIds: [],
      currentQuestionId: null,
      currentStudentId: null,
      answerRevealed: false,
    };
  }

  const questionIds = new Set(
    selectedQuiz.questions.map((question) => question.id)
  );
  const usedQuestionIds = quizPlay.usedQuestionIds.filter((id) =>
    questionIds.has(id)
  );
  const usedStudentIds = quizPlay.usedStudentIds.filter((id) =>
    studentIds.has(id)
  );
  const currentQuestionId =
    quizPlay.currentQuestionId && questionIds.has(quizPlay.currentQuestionId)
      ? quizPlay.currentQuestionId
      : null;
  const currentStudentId =
    quizPlay.currentStudentId && studentIds.has(quizPlay.currentStudentId)
      ? quizPlay.currentStudentId
      : null;
  const answerRevealed = currentQuestionId ? quizPlay.answerRevealed : false;

  return {
    selectedQuizId: selectedQuiz.id,
    usedQuestionIds,
    usedStudentIds,
    currentQuestionId,
    currentStudentId,
    answerRevealed,
  };
};

/** Drop draws and selections that no longer belong to the active class or quiz. */
export const pruneDomainState = (
  domain: AppState['domain'],
  students: Student[],
  quizzes: Record<string, Quiz>,
  activeClassId: string | null
) => ({
  generator: pruneGeneratorState(domain.generator, students, activeClassId),
  quizPlay: pruneQuizPlayState(
    domain.quizPlay,
    students,
    quizzes,
    activeClassId
  ),
});
