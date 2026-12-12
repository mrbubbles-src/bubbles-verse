import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Next resolves this marker to an empty module in Server Components.
vi.mock('server-only', () => ({}));

afterEach(cleanup);
