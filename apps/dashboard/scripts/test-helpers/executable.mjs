import { execFileSync } from 'node:child_process';

// Resolve before starting a fixture child with a minimal environment.
export const executable = (name) =>
  execFileSync('which', [name], { encoding: 'utf8' }).trim();
