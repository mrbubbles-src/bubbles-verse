import { describe, expect, it } from 'vitest';

import { modelOption } from '../src/models';

describe('model reasoning levels', () => {
  it('respects explicit catalog capabilities and omits unrecognized levels', () => {
    expect(
      modelOption('gpt-6.3-astra', 'A', [
        { effort: 'low' },
        'high',
        'unknown',
        { effort: 'high' },
      ]).efforts
    ).toEqual(['low', 'high']);
    expect(modelOption('gpt-6.3-astra', 'A', []).efforts).toBeUndefined();
    expect(modelOption('unknown', 'New model').efforts).toBeUndefined();
  });
  it('only supplies documented fallbacks when capabilities are missing', () => {
    expect(modelOption('gpt-6-luna', 'L').efforts).toContain('none');
    expect(modelOption('gpt-6.2-sol', 'S').efforts).not.toContain('none');
    expect(modelOption('gpt-6.3-astra', 'A').efforts).toContain('max');
    expect(
      modelOption('gpt-6.3-astra-preview', 'Preview').efforts
    ).toBeUndefined();
  });
});
