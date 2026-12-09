import React from 'react';

import { screen, within } from '@testing-library/react';

import RichTextEditor from 'src/components/common/RichTextEditor';
import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

const openLinkDialog = async (value = 'Some text') => {
  const rendered = renderWithProviders(<RichTextEditor id='highlights' onChange={() => undefined} value={value} />);
  await rendered.user.click(screen.getByRole('button', { name: strings.LINK }));
  return rendered;
};

describe('RichTextEditor link dialog', () => {
  it('asks for an address, and for the words to show when nothing is selected', async () => {
    await openLinkDialog();

    const dialog = screen.getByRole('dialog');

    expect(within(dialog).getByText(strings.URL)).toBeVisible();
    expect(within(dialog).getByText(strings.LINK_TEXT)).toBeVisible();
  });

  it('will not apply an empty address', async () => {
    const { user } = await openLinkDialog();

    await user.click(screen.getByRole('button', { name: strings.APPLY }));

    expect(screen.getByText(strings.REQUIRED_FIELD)).toBeVisible();
    expect(screen.getByRole('dialog')).toBeVisible();
  });

  it('closes without touching the text when the dialog is cancelled', async () => {
    const { user } = await openLinkDialog();

    await user.click(screen.getByRole('button', { name: strings.CANCEL }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a link in the text as a link', () => {
    renderWithProviders(
      <RichTextEditor id='highlights' onChange={() => undefined} value='See [the docs](https://example.com)' />
    );

    expect(screen.getByRole('link', { name: 'the docs' })).toHaveAttribute('href', 'https://example.com');
  });
});
