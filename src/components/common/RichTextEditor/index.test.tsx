import React from 'react';

import { screen, waitFor } from '@testing-library/react';

import RichTextEditor from 'src/components/common/RichTextEditor';
import { renderWithProviders } from 'src/test-utils';

const noop = () => undefined;

describe('RichTextEditor', () => {
  it('shows stored text as the blocks it describes', () => {
    renderWithProviders(<RichTextEditor id='highlights' onChange={noop} value={'# A heading\n\n- first\n- second'} />);

    expect(screen.getByRole('heading', { name: 'A heading' })).toBeVisible();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['first', 'second']);
  });

  it('shows the marks a run of text carries', () => {
    const { container } = renderWithProviders(
      <RichTextEditor id='highlights' onChange={noop} value={'Plain **bold** and <u>underlined</u>'} />
    );

    expect(container.querySelector('strong')?.textContent).toBe('bold');
    expect(container.querySelector('u')?.textContent).toBe('underlined');
  });

  // Slate owns the document once it has it, so text arriving from outside has to replace it
  it('shows text that arrives after the first render', async () => {
    const { rerender } = renderWithProviders(<RichTextEditor id='highlights' onChange={noop} value='First report' />);

    expect(screen.getByText('First report')).toBeVisible();

    rerender(<RichTextEditor id='highlights' onChange={noop} value='Another report' />);

    // Slate applies a change on its own schedule rather than during the render that asked for it
    await waitFor(() => expect(screen.getByText('Another report')).toBeVisible());
    expect(screen.queryByText('First report')).not.toBeInTheDocument();
  });
});
