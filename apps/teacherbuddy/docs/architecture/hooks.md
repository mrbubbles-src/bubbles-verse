# Hooks

Custom React hooks in the `hooks/` directory.

## useTimer

**File**: `hooks/use-timer.ts`

Configurable countdown timer with persistence and alert thresholds.

### Usage

```typescript
const {
  displaySeconds,
  formattedTime, // "01:30:00"
  isRunning,
  isAlerting,
  hours,
  minutes,
  seconds,
  setHours,
  setMinutes,
  setSeconds,
  start,
  pause,
  reset,
  hasTimeConfigured,
} = useTimer({
  alertThresholds: [600, 300, 60, 0], // 10min, 5min, 1min, 0
  alertDuration: 5000,
});
```

### Features

- Configurable alert thresholds trigger visual/audio feedback
- Persists to localStorage (survives page refresh)
- Accounts for elapsed time when restoring a running timer
- Input changes automatically reset the timer

### Exported Utilities

```typescript
import { formatTime } from '@/hooks/use-timer';

formatTime(3661); // "01:01:01"
```

### Test Coverage

Tests in `hooks/__tests__/use-timer.test.ts` cover the following behavior.

- Initialization and input handling
- Start, pause, reset behavior
- Countdown and stop-at-zero logic
- Alert threshold triggering, delayed ticks and Strict Mode remounts

---

## useCopyToClipboard

**File**: `hooks/use-copy-to-clipboard.ts`

Clipboard operations with copy state feedback.

### Usage

```typescript
const { copy, isCopied, reset } = useCopyToClipboard(2000);

await copy('text to copy'); // Returns true on success

// isCopied is true for 2000ms after successful copy
```

### Features

- Returns success/failure boolean
- `isCopied` auto-resets after configurable delay
- Manual `reset()` for immediate clear
- Handles empty strings and clipboard errors

### Test Coverage

11 tests in `hooks/__tests__/use-copy-to-clipboard.test.ts` covering:

- Success and error scenarios
- State management and auto-reset
- Multiple rapid copies

---

## useAppStore

**File**: `context/app-store.tsx`

Global state access via React context.

### Usage

```typescript
const { state, actions } = useAppStore();

// Read state
state.persisted.students;
state.ui.isHydrated;

// Dispatch actions
actions.addStudent('John Doe');
actions.drawStudent();
actions.createQuiz('Math Quiz', []);
```

### Note

Must be used within `AppStoreProvider`. Throws error if used outside.

---

## useIsMobile (use-mobile)

**File**: `hooks/use-mobile.ts`

Viewport width detection for responsive behavior. Exported as `useIsMobile` (used by e.g. `PageInfoDialog` for responsive dialog layout).

### Usage

```typescript
const isMobile = useIsMobile(); // default breakpoint 768px

// Returns true for viewport < 768px
```

### Note

Uses `window.matchMedia` with resize listener. Returns `false` during SSR.

---

## useTheme

**File**: `hooks/use-theme.ts`

Theme state access (wraps `next-themes`).

### Usage

```typescript
const { theme, setTheme, resolvedTheme } = useTheme();

// resolvedTheme is actual theme when "system" is selected
```

---

## useStudentGenerator

**File**: `hooks/use-student-generator.ts`

The standalone name picker uses `teacherbuddy:student-generator` for names and draw history. `useSyncExternalStore` observes changes across tabs. It can read the legacy string array under `teacherbuddy:students`. That key now holds active class rosters, so the standalone picker never writes or removes it.

```typescript
const {
  students,
  currentName,
  remaining,
  addStudent,
  generateStudent,
  resetGenerator,
} = useStudentGenerator();
```

The class-based generator and quiz cards use the app store. They filter the active class by attendance and look up previous draws in sets.
