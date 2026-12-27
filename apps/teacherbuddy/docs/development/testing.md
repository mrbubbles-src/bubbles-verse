# Testing

## Overview

TeacherBuddy uses [Vitest](https://vitest.dev/) as the test runner with [React Testing Library](https://testing-library.com/) for component testing. The test suite provides comprehensive coverage of core business logic.

## Configuration

### vitest.config.ts

The [Vitest configuration](../../vitest.config.ts) lists pure library tests in `nodeTests`. The `node` project runs them without a browser. The `dom` project runs every other test in jsdom, including storage, language and import tests. Both projects keep the same globals, aliases and coverage settings.

### vitest.setup.ts

Only the DOM project loads the setup file. It provides the following helpers.

- `@testing-library/jest-dom` matchers
- Automatic cleanup after each test
- localStorage mock with spied methods
- `crypto.randomUUID` mock for consistent IDs

## Test Categories

Read the current case counts from the Vitest report. Choose the test setup by the behaviour under test.

- Library tests cover name normalization, type guards, storage and migration. Hook tests cover timers, the clipboard and student selection.
- [Reducer tests](../../context/__tests__/app-reducer.test.ts) exercise classes, students, quizzes, the generator, breakout groups and project lists through `AppStoreProvider`. Use `await renderAppStore()` to wait for `state.ui.isHydrated` before dispatching actions. A missing hydration signal fails the setup.
- When creating two quizzes, check which quiz opens in the editor independently of timestamp ordering. When drawing a student, require the ID to belong to the active class.
- [Student form tests](../../components/students/__tests__/student-form.test.tsx) render the form and roster with the same provider. Check the names and class size after a click, Enter or a comma-separated submission. An empty field alone cannot prove that the names were saved.
- Quiz selector tests cover selection and disabled states. Page info dialog tests cover help tabs and page selection.

## Running Tests

```bash
# Watch mode (development)
bun run test

# Single run (CI)
bun run test:run

# Interactive UI
bun run test:ui

# With coverage report
bun run test:coverage
```

## Writing Tests

### Test File Location

Place test files in `__tests__/` directories adjacent to the code:

```text
lib/
├── students.ts
└── __tests__/
    └── students.test.ts
```

### Test Utilities

Use the custom render wrapper for components that need providers:

```typescript
import { renderWithProvider } from "@/__tests__/test-utils"

it("renders with app state", () => {
  renderWithProvider(<MyComponent />)
})
```

### Testing Hooks

```typescript
import { act, renderHook } from '@testing-library/react';

it('updates state', () => {
  const { result } = renderHook(() => useMyHook());

  act(() => {
    result.current.doSomething();
  });

  expect(result.current.value).toBe(expected);
});
```

### Testing with Fake Timers

```typescript
beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it('handles time-based logic', async () => {
  // ...setup

  await act(async () => {
    vi.advanceTimersByTime(1000);
  });

  // ...assertions
});
```

### Testing localStorage

The localStorage mock is automatically available and spied:

```typescript
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

it('saves to localStorage', () => {
  // ...action that saves

  expect(localStorage.setItem).toHaveBeenCalledWith(
    'teacherbuddy:key',
    expect.any(String)
  );
});
```

## Coverage

Target coverage for core directories:

| Directory  | Target | Current                      |
| ---------- | ------ | ---------------------------- |
| `lib/`     | >80%   | ~86%                         |
| `context/` | >80%   | ~92%                         |
| `hooks/`   | >60%   | ~53% (core hooks at 80-100%) |

Files with lower coverage are typically:

- Browser-dependent hooks (`use-mobile.ts`)
- Theme utilities (`use-theme.ts`, `theme-provider.tsx`)
- View transition helpers

## Best Practices

1. **Test behavior, not implementation** - Focus on what the code does, not how.
2. **Use descriptive test names** - `it("returns empty array for invalid JSON")`.
3. **Isolate tests** - Clear mocks and state in `beforeEach`.
4. **Avoid testing library internals** - Trust React and Base UI behavior.
5. **Keep tests fast** - Use fake timers, avoid unnecessary waits.

## Debugging Tests

```bash
# Run specific test file
bun run test lib/__tests__/storage.test.ts

# Run tests matching pattern
bun run test -t "loadStudents"

# Debug mode
bun run test --inspect-brk
```

## CI Integration

The test suite runs with `bun run test:run` which exits with code 0 on success. Integrate into CI pipelines alongside lint and typecheck:

```yaml
- run: bun run lint
- run: bun run typecheck
- run: bun run test:run
- run: bun run build
```
