import { describe, expect, test } from '@rstest/core';
import { Descendant, Path, Transforms, createEditor } from 'slate';
import { withReact } from 'slate-react';

import {
  currentBlockType,
  currentTextStyle,
  insertLink,
  isLinkActive,
  isMarkActive,
  removeLink,
  setBlockType,
  toggleBlock,
  toggleMark,
  withLinks,
} from 'src/components/common/RichTextEditor/commands';
import { slateToMarkdown } from 'src/components/common/RichTextEditor/markdown';
import {
  HEADING_TYPES,
  HeadingType,
  RichTextBlock,
  RichTextEditorType,
} from 'src/components/common/RichTextEditor/types';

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

const bulletedList = (...items: string[]): RichTextBlock => ({
  type: 'bulleted-list',
  children: items.map((text) => ({ type: 'list-item', children: [{ text }] })),
});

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

describe('block types', () => {
  test('a paragraph becomes a bulleted list wrapping a list item', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([
      { type: 'bulleted-list', children: [{ type: 'list-item', children: [{ text: 'Hello world' }] }] },
    ]);
    expect(stored(editor)).toBe('- Hello world');
  });

  test('toggling the list off unwraps the item back to a paragraph', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'bulleted-list');
    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Hello world' }] }]);
    expect(stored(editor)).toBe('Hello world');
  });

  test('toggling off a whole list leaves no empty list behind', () => {
    const editor = makeEditor([bulletedList('one', 'two')]);
    selectAcross(editor, [[0, 0, 0], 0], [[0, 1, 0], 3]);

    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([
      { type: 'paragraph', children: [{ text: 'one' }] },
      { type: 'paragraph', children: [{ text: 'two' }] },
    ]);
    expect(stored(editor)).toBe('one\n\ntwo');
  });

  test('a bulleted list becomes a numbered one without nesting', () => {
    const editor = makeEditor([bulletedList('one', 'two')]);
    selectAcross(editor, [[0, 0, 0], 0], [[0, 1, 0], 3]);

    toggleBlock(editor, 'numbered-list');

    expect(blocks(editor)).toEqual([
      {
        type: 'numbered-list',
        children: [
          { type: 'list-item', children: [{ text: 'one' }] },
          { type: 'list-item', children: [{ text: 'two' }] },
        ],
      },
    ]);
    expect(stored(editor)).toBe('1. one\n2. two');
  });

  test('taking one item out of the middle of a list splits the list around it', () => {
    const editor = makeEditor([bulletedList('one', 'two', 'three')]);
    placeCursor(editor, [0, 1, 0], 0);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('- one\n\ntwo\n\n- three');
  });

  test('a paragraph and a list item selected together become one list', () => {
    const editor = makeEditor([paragraph('p'), bulletedList('i')]);
    selectAcross(editor, [[0, 0], 0], [[1, 0, 0], 1]);

    toggleBlock(editor, 'bulleted-list');

    expect(blocks(editor)).toEqual([
      {
        type: 'bulleted-list',
        children: [
          { type: 'list-item', children: [{ text: 'p' }] },
          { type: 'list-item', children: [{ text: 'i' }] },
        ],
      },
    ]);
    expect(stored(editor)).toBe('- p\n- i');
  });

  test('a link in a paragraph survives the paragraph becoming a list item', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'bulleted-list');

    expect(stored(editor)).toBe('- See [the old docs](https://old.example.com) now');
  });

  test.each(HEADING_TYPES.map((heading) => [heading]))('a paragraph becomes %s', (heading: HeadingType) => {
    const editor = makeEditor([paragraph('Title')]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, heading);

    expect(blocks(editor)).toEqual([{ type: heading, children: [{ text: 'Title' }] }]);
    expect(currentBlockType(editor)).toBe(heading);
  });

  test('toggling a heading that is already set goes back to a paragraph', () => {
    const editor = makeEditor([{ type: 'heading-two', children: [{ text: 'Title' }] }]);
    placeCursor(editor, [0, 0], 0);

    toggleBlock(editor, 'heading-two');

    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Title' }] }]);
    expect(stored(editor)).toBe('Title');
  });

  test('a list item asked for a heading leaves the list', () => {
    const editor = makeEditor([bulletedList('one', 'two')]);
    placeCursor(editor, [0, 0, 0], 0);

    setBlockType(editor, 'heading-three');

    expect(stored(editor)).toBe('### one\n\n- two');
  });

  test('setBlockType turns a heading back into a paragraph', () => {
    const editor = makeEditor([{ type: 'heading-one', children: [{ text: 'Title' }] }]);
    placeCursor(editor, [0, 0], 0);

    setBlockType(editor, 'paragraph');

    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'Title' }] }]);
    expect(stored(editor)).toBe('Title');
  });
});

describe('currentBlockType and currentTextStyle', () => {
  test('a cursor in a list item reads as the list, not the item', () => {
    const editor = makeEditor([bulletedList('one')]);
    placeCursor(editor, [0, 0, 0], 0);

    expect(currentBlockType(editor)).toBe('bulleted-list');
  });

  test('a cursor inside a link reads as the block around it', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 1, 0], 1);

    expect(currentBlockType(editor)).toBe('paragraph');
  });

  test('a cursor nowhere reads as a paragraph', () => {
    const editor = makeEditor([bulletedList('one')]);

    expect(currentBlockType(editor)).toBe('paragraph');
    expect(currentTextStyle(editor)).toBe('paragraph');
  });

  test('the dropdown shows a heading when the cursor is in one', () => {
    const editor = makeEditor([{ type: 'heading-four', children: [{ text: 'Title' }] }]);
    placeCursor(editor, [0, 0], 0);

    expect(currentTextStyle(editor)).toBe('heading-four');
  });

  test('the dropdown shows plain text for a list, which is not a style of its own', () => {
    const editor = makeEditor([bulletedList('one')]);
    placeCursor(editor, [0, 0, 0], 0);

    expect(currentTextStyle(editor)).toBe('paragraph');
  });

  test('the dropdown shows plain text for a paragraph', () => {
    const editor = makeEditor([paragraph('Hello')]);
    placeCursor(editor, [0, 0], 0);

    expect(currentTextStyle(editor)).toBe('paragraph');
  });
});

describe('links', () => {
  test('a selection with no text of its own becomes the link label', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    insertLink(editor, 'https://example.com');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: '' },
          { type: 'link', url: 'https://example.com', children: [{ text: 'Hello' }] },
          { text: ' world' },
        ],
      },
    ]);
    expect(stored(editor)).toBe('[Hello](https://example.com) world');
  });

  test('at a bare cursor the URL becomes the text', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    placeCursor(editor, [0, 0], 5);

    insertLink(editor, 'https://example.com');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'Hello' },
          { type: 'link', url: 'https://example.com', children: [{ text: 'https://example.com' }] },
          { text: ' world' },
        ],
      },
    ]);
    expect(stored(editor)).toBe('Hello[https://example.com](https://example.com) world');
  });

  test('text of its own replaces what was selected', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    insertLink(editor, 'https://example.com', 'the docs');

    expect(stored(editor)).toBe('[the docs](https://example.com) world');
  });

  test('blank text falls back to the URL', () => {
    const editor = makeEditor([paragraph('Hello world')]);
    selectWithin(editor, [0, 0], 0, 5);

    insertLink(editor, 'https://example.com', '   ');

    expect(stored(editor)).toBe('[https://example.com](https://example.com) world');
  });

  test('a link is active inside it and not outside it', () => {
    const editor = makeEditor([linkParagraph()]);

    placeCursor(editor, [0, 1, 0], 1);
    expect(isLinkActive(editor)).toBe(true);

    placeCursor(editor, [0, 0], 1);
    expect(isLinkActive(editor)).toBe(false);
  });

  test('no link is active without a selection', () => {
    const editor = makeEditor([linkParagraph()]);

    expect(isLinkActive(editor)).toBe(false);
  });

  test('removing a link leaves its text behind', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 1, 0], 1);

    removeLink(editor);

    expect(isLinkActive(editor)).toBe(false);
    expect(blocks(editor)).toEqual([{ type: 'paragraph', children: [{ text: 'See the old docs now' }] }]);
    expect(stored(editor)).toBe('See the old docs now');
  });

  test('a link over an existing one replaces it rather than nesting', () => {
    const editor = makeEditor([linkParagraph()]);
    selectWithin(editor, [0, 1, 0], 0, 12);

    insertLink(editor, 'https://new.example.com', 'the new docs');

    expect(blocks(editor)).toEqual([
      {
        type: 'paragraph',
        children: [
          { text: 'See ' },
          { type: 'link', url: 'https://new.example.com', children: [{ text: 'the new docs' }] },
          { text: ' now' },
        ],
      },
    ]);
    expect(stored(editor)).toBe('See [the new docs](https://new.example.com) now');
  });

  test('replaces the whole link the cursor sits in, rather than splitting its text', () => {
    const editor = makeEditor([
      {
        type: 'paragraph',
        children: [
          { text: 'See ' },
          { type: 'link', url: 'https://old.example.com', children: [{ text: 'the old docs' }] },
          { text: ' now' },
        ],
      },
    ]);
    Transforms.select(editor, { path: [0, 1, 0], offset: 1 });

    insertLink(editor, 'https://new.example.com');

    expect(stored(editor)).toBe('See [the old docs](https://new.example.com) now');
  });

  test('a selection reaching past a link ends up as one link, not a link inside a link', () => {
    const editor = makeEditor([linkParagraph()]);
    selectAcross(editor, [[0, 0], 0], [[0, 2], 4]);

    insertLink(editor, 'https://new.example.com');

    expect(stored(editor)).toBe('[See the old docs now](https://new.example.com)');
  });

  test('a link set where one already sits keeps the old URL out of the document', () => {
    const editor = makeEditor([linkParagraph()]);
    placeCursor(editor, [0, 1, 0], 1);

    insertLink(editor, 'https://new.example.com');

    const markdown = stored(editor);
    expect(markdown).not.toContain('https://old.example.com');
    expect(markdown.match(/\]\(/g)).toHaveLength(1);
  });
});

describe('withLinks', () => {
  test('a link is inline and other elements are not', () => {
    const editor = makeEditor([]);

    expect(editor.isInline({ type: 'link', url: 'https://example.com', children: [{ text: 'a' }] })).toBe(true);
    expect(editor.isInline({ type: 'paragraph', children: [{ text: 'a' }] })).toBe(false);
    expect(editor.isInline({ type: 'bulleted-list', children: [] })).toBe(false);
    expect(editor.isInline({ type: 'list-item', children: [{ text: 'a' }] })).toBe(false);
  });

  test('an editor without it treats a link as a block', () => {
    const plain = withReact(createEditor());

    expect(plain.isInline({ type: 'link', url: 'https://example.com', children: [{ text: 'a' }] })).toBe(false);
  });

  test('it keeps whatever the editor already called inline', () => {
    const base = withReact(createEditor());
    base.isInline = (element) => element.type === 'variable';
    const editor = withLinks(base);

    expect(editor.isInline({ type: 'variable', children: [{ text: 'a' }] })).toBe(true);
    expect(editor.isInline({ type: 'link', url: 'https://example.com', children: [{ text: 'a' }] })).toBe(true);
    expect(editor.isInline({ type: 'paragraph', children: [{ text: 'a' }] })).toBe(false);
  });
});
