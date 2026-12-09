import React from 'react';

import { screen } from '@testing-library/react';

import RichTextEditor from 'src/components/common/RichTextEditor';
import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

const renderEditor = (value = 'Some text') =>
  renderWithProviders(<RichTextEditor id='highlights' onChange={() => undefined} value={value} />);

describe('RichTextEditor toolbar', () => {
  it('offers every formatting control the report fields support', () => {
    renderEditor();

    [strings.BOLD, strings.ITALIC, strings.UNDERLINE, strings.BULLETED_LIST, strings.NUMBERED_LIST].forEach((label) => {
      expect(screen.getByRole('button', { name: label })).toBeVisible();
    });
  });

  it('shows the style of the block the cursor is in, starting at normal text', () => {
    renderEditor();

    // the library's dropdown gives its input no accessible name, so it is found by what it shows
    expect(screen.getByDisplayValue(strings.NORMAL_TEXT)).toBeVisible();
  });

  it('leaves the formatting controls out of a field that cannot be edited', () => {
    renderWithProviders(<RichTextEditor disabled id='highlights' onChange={() => undefined} value='Some text' />);

    expect(screen.queryByRole('button', { name: strings.BOLD })).not.toBeInTheDocument();
  });
});
