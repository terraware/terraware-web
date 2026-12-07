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
});
