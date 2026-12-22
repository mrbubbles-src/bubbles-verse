import { projectModel } from '@/lib/project-texts/models';

import { describe, expect, it } from 'vitest';

describe('model reasoning levels', () => {
  it('respects explicit catalog capabilities and omits unrecognized levels', () => {
    expect(
      projectModel('gpt-6.3-astra', 'A', [
        { effort: 'low' },
        'high',
        'unknown',
        { effort: 'high' },
      ]).efforts
    ).toEqual(['low', 'high']);
    expect(projectModel('gpt-6.3-astra', 'A', []).efforts).toBeUndefined();
    expect(projectModel('unknown', 'New model').efforts).toBeUndefined();
  });
  it('only supplies documented fallbacks when capabilities are missing', () => {
    expect(projectModel('gpt-6-luna', 'L').efforts).toContain('none');
    expect(projectModel('gpt-6.2-sol', 'S').efforts).not.toContain('none');
    expect(projectModel('gpt-6.3-astra', 'A').efforts).toContain('max');
    expect(
      projectModel('gpt-6.3-astra-preview', 'Preview').efforts
    ).toBeUndefined();
  });
});
