import { describe, expect, test } from '@rstest/core';

import { markdownToSlate } from 'src/components/common/RichTextEditor/markdown';
import { RichTextBlock } from 'src/components/common/RichTextEditor/types';

const paragraph = (...children: RichTextBlock['children']): RichTextBlock => ({ type: 'paragraph', children });

describe('markdownToSlate', () => {
  test('gives one empty paragraph for an empty string', () => {
    expect(markdownToSlate('')).toEqual([paragraph({ text: '' })]);
  });

  test('splits a marked run out of the surrounding text', () => {
    expect(markdownToSlate('Some **bold** words.')).toEqual([
      paragraph({ text: 'Some ' }, { text: 'bold', bold: true }, { text: ' words.' }),
    ]);
  });

  test('marks italic text', () => {
    expect(markdownToSlate('Some *italic* words.')).toEqual([
      paragraph({ text: 'Some ' }, { text: 'italic', italic: true }, { text: ' words.' }),
    ]);
  });

  test('reads underline out of the raw <u> tokens', () => {
    expect(markdownToSlate('Some <u>underlined</u> words.')).toEqual([
      paragraph({ text: 'Some ' }, { text: 'underlined', underline: true }, { text: ' words.' }),
    ]);
  });

  test('combines nested bold and italic on one text node', () => {
    expect(markdownToSlate('***both***')).toEqual([paragraph({ text: 'both', bold: true, italic: true })]);
  });

  test.each([
    ['# one', 'heading-one'],
    ['## two', 'heading-two'],
    ['### three', 'heading-three'],
    ['#### four', 'heading-four'],
  ])('reads %s as %s', (markdown: string, type: string) => {
    expect(markdownToSlate(markdown)[0].type).toBe(type);
  });

  test('makes a bulleted list of list items', () => {
    expect(markdownToSlate('- one\n- two')).toEqual([
      {
        type: 'bulleted-list',
        children: [
          { type: 'list-item', children: [{ text: 'one' }] },
          { type: 'list-item', children: [{ text: 'two' }] },
        ],
      },
    ]);
  });

  test('makes a numbered list of list items', () => {
    expect(markdownToSlate('1. one\n2. two')).toEqual([
      {
        type: 'numbered-list',
        children: [
          { type: 'list-item', children: [{ text: 'one' }] },
          { type: 'list-item', children: [{ text: 'two' }] },
        ],
      },
    ]);
  });

  test('marks bold inside a list item', () => {
    expect(markdownToSlate('- plain **bold** item')).toEqual([
      {
        type: 'bulleted-list',
        children: [
          {
            type: 'list-item',
            children: [{ text: 'plain ' }, { text: 'bold', bold: true }, { text: ' item' }],
          },
        ],
      },
    ]);
  });

  test('reads a single newline inside a paragraph as a newline in the text', () => {
    expect(markdownToSlate('first line\nsecond line')).toEqual([paragraph({ text: 'first line\nsecond line' })]);
  });

  // a line break the author asked for is two spaces or a backslash, and a bare newline is neither
  test.each([
    ['two trailing spaces', 'Planted: 410 ha  \nSurvival: 92%', '  \n'],
    ['a trailing backslash', 'Planted: 410 ha\\\nSurvival: 92%', '\\\n'],
  ])('keeps a hard break written with %s as it was written', (_name, markdown, expected) => {
    expect(markdownToSlate(markdown)).toEqual([
      paragraph({ text: 'Planted: 410 ha' }, { text: expected, raw: true }, { text: 'Survival: 92%' }),
    ]);
  });

  test('keeps the backticks around inline code, which are what hold the text inside them', () => {
    expect(markdownToSlate('Use `&amp;` for an ampersand.')).toEqual([
      paragraph({ text: 'Use ' }, { text: '`&amp;`', raw: true }, { text: ' for an ampersand.' }),
    ]);
  });

  test.each([
    ['a second paragraph', '1. Inspect seedlings\n\n   Check the roots first.\n2. Record losses'],
    ['a paragraph after a nested list', '- First\n  - Second\n\n  Third'],
    ['a block the editor has no place for', '- ### Budget\n  Approved'],
  ])('keeps a whole list as it was written when an item holds %s', (_name, markdown) => {
    expect(markdownToSlate(markdown)).toEqual([{ type: 'paragraph', raw: true, children: [{ text: markdown }] }]);
  });

  // an item written empty still numbers the ones under it, so it cannot be dropped
  test('keeps an item that was written empty', () => {
    const [list] = markdownToSlate('1.\n2. Record losses');

    expect((list.children as { children: { text: string }[] }[]).map((item) => item.children[0].text)).toEqual([
      '',
      'Record losses',
    ]);
  });
});
