import { describe, expect, test } from '@rstest/core';

import { markdownToSlate, slateToMarkdown } from 'src/components/common/RichTextEditor/markdown';
import { RichTextBlock } from 'src/components/common/RichTextEditor/types';

const roundTrip = (markdown: string): string => slateToMarkdown(markdownToSlate(markdown));

const paragraph = (...children: RichTextBlock['children']): RichTextBlock => ({ type: 'paragraph', children });

describe('round trips', () => {
  test('keeps a plain sentence', () => {
    expect(roundTrip('A plain sentence.')).toBe('A plain sentence.');
  });

  test('keeps bold', () => {
    expect(roundTrip('Some **bold** words.')).toBe('Some **bold** words.');
  });

  test('keeps italic', () => {
    expect(roundTrip('Some *italic* words.')).toBe('Some *italic* words.');
  });

  test('keeps underline, which has no Markdown syntax of its own', () => {
    expect(roundTrip('Some <u>underlined</u> words.')).toBe('Some <u>underlined</u> words.');
  });

  test('keeps all three marks on one run', () => {
    expect(roundTrip('A ***bold italic*** and <u>under</u> mix.')).toBe('A ***bold italic*** and <u>under</u> mix.');
  });

  test('keeps a link', () => {
    expect(roundTrip('See [the docs](https://example.com/docs) now.')).toBe(
      'See [the docs](https://example.com/docs) now.'
    );
  });

  test.each([['# Heading one'], ['## Heading two'], ['### Heading three'], ['#### Heading four']])(
    'keeps %s',
    (markdown: string) => {
      expect(roundTrip(markdown)).toBe(markdown);
    }
  );

  test('keeps a bulleted list', () => {
    expect(roundTrip('- one\n- two\n- three')).toBe('- one\n- two\n- three');
  });

  test('keeps a numbered list', () => {
    expect(roundTrip('1. one\n2. two\n3. three')).toBe('1. one\n2. two\n3. three');
  });

  test('keeps a single newline inside a paragraph', () => {
    expect(roundTrip('first line\nsecond line')).toBe('first line\nsecond line');
  });

  test('keeps several blocks together', () => {
    const markdown = '# Title\n\nA paragraph.\n\n- a\n- b\n\nAnother paragraph.';
    expect(roundTrip(markdown)).toBe(markdown);
  });

  test('keeps text that is already escaped', () => {
    const markdown = 'star \\* under \\_ bracket \\[ close \\] tick \\` slash \\\\';
    expect(roundTrip(markdown)).toBe(markdown);
  });
});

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

describe('slateToMarkdown', () => {
  test('gives an empty string for no blocks', () => {
    expect(slateToMarkdown([])).toBe('');
  });

  test('separates blocks with a blank line', () => {
    expect(
      slateToMarkdown([paragraph({ text: 'one' }), paragraph({ text: 'two' }), paragraph({ text: 'three' })])
    ).toBe('one\n\ntwo\n\nthree');
  });

  test('keeps a trailing space outside the markers', () => {
    expect(slateToMarkdown([paragraph({ text: 'a ' }, { text: 'bold ', bold: true }, { text: 'tail' })])).toBe(
      'a **bold** tail'
    );
  });

  test('keeps a leading space outside the markers', () => {
    expect(slateToMarkdown([paragraph({ text: 'a' }, { text: ' bold', bold: true }, { text: ' tail' })])).toBe(
      'a **bold** tail'
    );
  });

  test('keeps spaces outside all three markers at once', () => {
    expect(slateToMarkdown([paragraph({ text: ' marked ', bold: true, italic: true, underline: true })])).toBe(
      '<u>***marked***</u>'
    );
  });

  test('leaves a whitespace-only run unmarked', () => {
    expect(slateToMarkdown([paragraph({ text: '   ', bold: true }), paragraph({ text: 'after' })])).toBe('after');
  });

  test('renumbers a numbered list from 1', () => {
    expect(
      slateToMarkdown([
        {
          type: 'numbered-list',
          children: [
            { type: 'list-item', children: [{ text: 'a' }] },
            { type: 'list-item', children: [{ text: 'b' }] },
            { type: 'list-item', children: [{ text: 'c' }] },
          ],
        },
      ])
    ).toBe('1. a\n2. b\n3. c');
  });

  test.each([
    ['*', 'star \\* here'],
    ['_', 'under \\_ here'],
    ['[', 'open \\[ here'],
    [']', 'close \\] here'],
    ['`', 'tick \\` here'],
    ['\\', 'slash \\\\ here'],
  ])('escapes a literal %s typed as text', (character: string, expected: string) => {
    const label = { '*': 'star', _: 'under', '[': 'open', ']': 'close', '`': 'tick', '\\': 'slash' }[character];
    expect(slateToMarkdown([paragraph({ text: `${label} ${character} here` })])).toBe(expected);
  });

  test('escapes a leading dash so a paragraph does not become a list', () => {
    expect(slateToMarkdown([paragraph({ text: '- not a list' })])).toBe('\\- not a list');
  });

  test('escapes a leading hash so a paragraph does not become a heading', () => {
    expect(slateToMarkdown([paragraph({ text: '# not a heading' })])).toBe('\\# not a heading');
  });

  test('moves marks inside the link text', () => {
    expect(
      slateToMarkdown([paragraph({ type: 'link', url: 'https://example.com', children: [{ text: 'go', bold: true }] })])
    ).toBe('[**go**](https://example.com)');
  });
});

describe('stored text a save must keep', () => {
  test.each([
    ['a hard break written with two spaces', 'Planted: 410 ha  \nSurvival: 92%'],
    ['a hard break written with a backslash', 'Planted: 410 ha\\\nSurvival: 92%'],
    ['inline code, backticks and all', 'Use `&amp;` for an ampersand.'],
    ['a list whose item holds a heading', '- ### Budget\n  Approved'],
    [
      'a list whose item holds a second paragraph',
      '1. Inspect seedlings\n\n   Check the roots first.\n2. Record losses',
    ],
    ['a list whose item holds a paragraph after a nested list', '- First\n  - Second\n\n  Third'],
    ['a list with an item written empty', '1.\n2. Record losses'],
  ])('leaves %s exactly as it was', (_name, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  // the nesting goes, since the editor has one level of list, but nothing may change places
  test('brings the items of a nested list up into the list around them', () => {
    expect(roundTrip('- outer\n  - inner')).toBe('- outer\n- inner');
  });
});

describe('text that would read as Markdown', () => {
  const serialize = (text: string) => slateToMarkdown([{ type: 'paragraph', children: [{ text }] }]);

  test.each([
    ['an ordered list', '1. not a list', '1\\. not a list'],
    ['a bulleted list', '- not a bullet', '\\- not a bullet'],
    ['a heading', '# not a heading', '\\# not a heading'],
    ['a blockquote', '> not a quote', '\\> not a quote'],
  ])('escapes a paragraph that would read as %s', (_name, text, expected) => {
    expect(serialize(text)).toBe(expected);
    // the escape has to survive a save of its own, or a backslash piles up on every one
    expect(roundTrip(expected)).toBe(expected);
  });
});

describe('deliberately lossy round trips', () => {
  test('normalizes a literal < to an escaped \\< so author text cannot become raw HTML', () => {
    expect(roundTrip('a < b and 3 > 2')).toBe('a \\< b and 3 \\> 2');
  });

  test('normalizes a typed HTML tag to escaped text rather than letting it through', () => {
    expect(roundTrip('a <span>span</span> b')).toBe('a \\<span\\>span\\</span\\> b');
  });

  test('collapses a level five heading to heading-four', () => {
    expect(markdownToSlate('##### Heading five')[0].type).toBe('heading-four');
    expect(roundTrip('##### Heading five')).toBe('#### Heading five');
  });

  test('collapses a level six heading to heading-four', () => {
    expect(markdownToSlate('###### Heading six')[0].type).toBe('heading-four');
    expect(roundTrip('###### Heading six')).toBe('#### Heading six');
  });

  test('normalizes a numbered list that does not start at 1', () => {
    expect(roundTrip('3. one\n4. two')).toBe('1. one\n2. two');
  });

  test('normalizes markers outside a link to markers inside it', () => {
    expect(roundTrip('**[linked](https://example.com)**')).toBe('[**linked**](https://example.com)');
  });

  test('normalizes literal markdown specials to their escaped form', () => {
    expect(roundTrip('star * under _ bracket [ close ] tick ` slash \\')).toBe(
      'star \\* under \\_ bracket \\[ close \\] tick \\` slash \\\\'
    );
  });

  test('normalizes a link title away', () => {
    expect(roundTrip('[x](https://example.com "title")')).toBe('[x](https://example.com)');
  });

  test('normalizes a bare URL to an explicit link', () => {
    expect(roundTrip('visit https://example.com now')).toBe('visit [https://example.com](https://example.com) now');
  });

  test('normalizes a run of blank lines to one blank line', () => {
    expect(roundTrip('one\n\n\n\ntwo')).toBe('one\n\ntwo');
  });
});

describe('content the editor has no block for', () => {
  test.each([
    ['a table', '| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['a blockquote', '> quoted text'],
    ['a fenced code block', '```js\nconst x = 1;\n```'],
    ['an image', '![alt text](https://example.com/i.png)'],
    ['a horizontal rule', 'a\n\n---\n\nb'],
  ])('keeps %s as it was written', (_name, markdown) => {
    expect(roundTrip(markdown)).toBe(markdown);
    expect(roundTrip(roundTrip(markdown))).toBe(markdown);
  });

  test('keeps the text of a table in a block of its own', () => {
    const table = '| a | b |\n| --- | --- |\n| 1 | 2 |';
    expect(markdownToSlate(table)).toEqual([{ type: 'paragraph', raw: true, children: [{ text: table }] }]);
  });

  // stored markup is the one thing that doesn't come back as it was: it is text, and stays text
  test('turns a stored HTML tag into the text of the tag', () => {
    expect(roundTrip('<div onclick="alert(1)">hi</div>')).toBe('\\<div onclick="alert(1)"\\>hi\\</div\\>');
  });
});

describe('stability across repeated saves', () => {
  test.each([
    ['a < b'],
    ['> quoted text'],
    ['##### Heading five'],
    ['star * under _ bracket [ close ] tick ` slash \\'],
    ['**[linked](https://example.com)**'],
    ['| a | b |\n| --- | --- |\n| 1 | 2 |'],
    ['# Title\n\nA paragraph.\n\n- a\n- b\n\nAnother paragraph.'],
  ])('a second pass over %j changes nothing more', (markdown: string) => {
    const once = roundTrip(markdown);
    expect(roundTrip(once)).toBe(once);
  });
});
