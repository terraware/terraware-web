import { describe, expect, test } from '@rstest/core';
import { Descendant, Path, Transforms, createEditor } from 'slate';
import { withReact } from 'slate-react';

import { isMarkActive, toggleMark, withLinks } from 'src/components/common/RichTextEditor/commands';
import { slateToMarkdown } from 'src/components/common/RichTextEditor/markdown';
import { RichTextBlock, RichTextEditorType } from 'src/components/common/RichTextEditor/types';

const makeEditor = (children: RichTextBlock[]): RichTextEditorType => {
  const editor = withLinks(withReact(createEditor()));
  editor.children = children as Descendant[];
  editor.selection = null;
  return editor;
};

/** Puts the cursor in one text node without selecting anything. */
const placeCursor = (editor: RichTextEditorType, path: Path, offset: number): void =>
  Transforms.select(editor, { anchor: { path, offset }, focus: { path, offset } });

/** Selects a run within one text node. */
const selectWithin = (editor: RichTextEditorType, path: Path, start: number, end: number): void =>
  Transforms.select(editor, { anchor: { path, offset: start }, focus: { path, offset: end } });

const selectAcross = (editor: RichTextEditorType, anchor: [Path, number], focus: [Path, number]): void =>
  Transforms.select(editor, {
    anchor: { path: anchor[0], offset: anchor[1] },
    focus: { path: focus[0], offset: focus[1] },
  });

const blocks = (editor: RichTextEditorType): RichTextBlock[] => editor.children as RichTextBlock[];

/** What a save would store, which is the real test of whether a command left a sane document. */
const stored = (editor: RichTextEditorType): string => slateToMarkdown(blocks(editor));

const paragraph = (text: string): RichTextBlock => ({ type: 'paragraph', children: [{ text }] });

const linkParagraph = (): RichTextBlock => ({
  type: 'paragraph',
  children: [
    { text: 'See ' },
    { type: 'link', url: 'https://old.example.com', children: [{ text: 'the old docs' }] },
    { text: ' now' },
  ],
});
describe('marks', () => {
  test('bold applies to the selected run only', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    expect(isMarkActive(editor, 'bold')).toBe(false);
    toggleMark(editor, 'bold');

    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'Hello', bold: true }, { text: ' world' }] },
    ]);
    expect(stored(editor)).toBe('**Hello** world');
  });

  test('toggling bold again takes it off the same run', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    toggleMark(editor, 'bold');
    toggleMark(editor, 'bold');

    expect(isMarkActive(editor, 'bold')).toBe(false);
    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Hello world' }] }]);
    expect(stored(editor)).toBe('Hello world');
  });

  test('two marks sit on one run', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    toggleMark(editor, 'bold');
    toggleMark(editor, 'italic');

    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(isMarkActive(editor, 'italic')).toBe(true);
    expect(isMarkActive(editor, 'underline')).toBe(false);
    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'Hello', bold: true, italic: true }, { text: ' world' }] },
    ]);
    expect(stored(editor)).toBe('***Hello*** world');
  });

  test('taking a mark off part of a marked run leaves the rest marked', () => {
    const editor = makeEditor([{ type: 'paragraph', children: [{ text: 'Hello world', bold: true }] }]);
    selectWithin(editor, [0, 0], 0, 5);

    toggleMark(editor, 'bold');

    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'Hello' }, { text: ' world', bold: true }] },
    ]);
    expect(stored(editor)).toBe('Hello **world**');
  });

  test('a mark set at a bare cursor applies to what is typed next, not to the block', () => {
    const editor = makeEditor([paragraph('Hello')]);
    placeCursor(editor, [0, 0], 5);

    toggleMark(editor, 'bold');
    expect(isMarkActive(editor, 'bold')).toBe(true);
    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Hello' }] }]);

    editor.insertText('!');
    expect(stored(editor)).toBe('Hello**!**');
  });

  test('a mark spanning two paragraphs marks the selected part of each', () => {
    const editor = makeEditor([paragraph('one'), paragraph('two')]);
    selectAcross(editor, [[0, 0], 1], [[1, 0], 2]);

    toggleMark(editor, 'bold');

    expect(stored(editor)).toBe('o**ne**\n\n**tw**o');
  });

  test('marks inside a link stay inside the link', () => {
    const editor = makeEditor([linkParagraph()]);
    selectWithin(editor, [0, 1, 0], 0, 12);

    toggleMark(editor, 'bold');

    expect(stored(editor)).toBe('See [**the old docs**](https://old.example.com) now');
  });

  test('no mark is active without a selection', () => {
    const editor = makeEditor([paragraph('Hello')]);

    expect(isMarkActive(editor, 'bold')).toBe(false);
  });
});
