import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FieldError } from '../src/components/shadcn/field';

describe('FieldError', () => {
  it('ignores empty entries and identifies errors by message across updates', () => {
    const error = { message: 'Required' };
    const other = { message: 'Invalid' };
    const { rerender } = render(
      <FieldError errors={[undefined, { message: ' ' }]} />
    );
    expect(screen.queryByRole('alert')).toBeNull();
    rerender(<FieldError errors={[error, error, undefined]} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
    expect(screen.queryByRole('list')).toBeNull();
    rerender(<FieldError errors={[error, other, error]} />);
    const first = screen.getByText('Required');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    rerender(<FieldError errors={[other, error]} />);
    expect(screen.getByText('Required')).toBe(first);
  });
});
