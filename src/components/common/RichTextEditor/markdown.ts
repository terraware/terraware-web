import { type Token, type Tokens, marked } from 'marked';

import {
  type RichTextBlock,
  type RichTextLink,
  type RichTextText,
  headingDepth,
  headingOfDepth,
  isHeading,
  isRichTextLink,
} from './types';

type Marks = Omit<RichTextText, 'text'>;

const UNDERLINE_OPEN = /^<u>$/i;
const UNDERLINE_CLOSE = /^<\/u>$/i;

const emptyParagraph = (): RichTextBlock => ({ type: 'paragraph', children: [{ text: '' }] });

const textNode = (text: string, marks: Marks): RichTextText => ({ ...marks, text });

/**
 * The inline tokens of one block. Underline arrives as a pair of raw HTML tokens rather than as a
 * token of its own, since Markdown has no underline, so it is tracked across the run instead of
 * around it.
 */
const inlineNodes = (tokens: Token[] = [], marks: Marks = {}): (RichTextText | RichTextLink)[] => {
  const nodes: (RichTextText | RichTextLink)[] = [];
  let active = marks;

  tokens.forEach((token) => {
    switch (token.type) {
      case 'strong':
        nodes.push(...inlineNodes((token as Tokens.Strong).tokens, { ...active, bold: true }));
        break;
      case 'em':
        nodes.push(...inlineNodes((token as Tokens.Em).tokens, { ...active, italic: true }));
        break;
      case 'link': {
        const link = token as Tokens.Link;
        nodes.push({
          type: 'link',
          url: link.href,
          children: inlineNodes(link.tokens, active).filter((node): node is RichTextText => !isRichTextLink(node)),
        });
        break;
      }
      case 'html': {
        const raw = (token as Tokens.HTML).raw;
        if (UNDERLINE_OPEN.test(raw)) {
          active = { ...active, underline: true };
        } else if (UNDERLINE_CLOSE.test(raw)) {
          const without = { ...active };
          delete without.underline;
          active = without;
        } else {
          // every other tag becomes the text of the tag, so stored markup can't reach the page
          nodes.push(textNode(raw, active));
        }
        break;
      }
      case 'br':
        // a hard break is two spaces or a backslash before the newline; a bare one is only a space
        nodes.push({ ...textNode((token as Tokens.Br).raw, active), raw: true });
        break;
      case 'codespan':
        // the backticks are what keep the text inside them from being read as Markdown
        nodes.push({ ...textNode((token as Tokens.Codespan).raw, active), raw: true });
        break;
      case 'text':
      case 'escape': {
        const nested = (token as Tokens.Text).tokens;
        if (nested?.length) {
          nodes.push(...inlineNodes(nested, active));
        } else {
          nodes.push(textNode((token as Tokens.Text).text, active));
        }
        break;
      }
      default:
        // images and anything else the editor has no node for are carried through as written
        nodes.push({ ...textNode((token as Tokens.Generic).raw ?? '', active), raw: true });
    }
  });

  return nodes.length > 0 ? nodes : [{ text: '' }];
};

/**
 * One stored list item as the items it becomes. The editor has a single level of list, so an item
 * holding a nested one gives up the nesting and the inner items join the list around them.
 */
/**
 * One stored list item as the items it becomes, in the order it was written. The editor has a
 * single level of list, so an item holding a nested one gives up the nesting and the inner items
 * take their place in the list around them.
 *
 * An item holding something the editor has no block for at all, such as a heading or a quote,
 * cannot be shown as a list item without losing it, and gives back nothing so that the whole list
 * is kept as the text it was written as.
 */
const listItemBlocks = (item: Tokens.ListItem): RichTextBlock[] | undefined => {
  const items: RichTextBlock[] = [];
  let ownText: RichTextBlock | undefined;

  for (const token of item.tokens ?? []) {
    if (token.type === 'list') {
      for (const nestedItem of (token as Tokens.List).items) {
        const nested = listItemBlocks(nestedItem);
        if (!nested) {
          return undefined;
        }
        items.push(...nested);
      }
    } else if (token.type === 'text' || token.type === 'paragraph') {
      // An item is one line here. A second paragraph of its own, or one written after a nested
      // list, would have to become an item of its own, which would renumber everything under it.
      if (ownText || items.length > 0) {
        return undefined;
      }

      ownText = { type: 'list-item', children: inlineNodes((token as Tokens.Text).tokens ?? [token]) };
      items.push(ownText);
    } else if (token.type !== 'space') {
      return undefined;
    }
  }

  // an item written empty is still an item, and the editor needs somewhere to put the cursor
  return items.length > 0 ? items : [{ type: 'list-item', children: [{ text: '' }] }];
};

const blockFromToken = (token: Token): RichTextBlock | RichTextBlock[] | undefined => {
  switch (token.type) {
    case 'space':
      return undefined;
    case 'heading': {
      const heading = token as Tokens.Heading;
      // Markdown goes to six levels; the editor offers four, so the deeper ones come back as four
      return {
        type: headingOfDepth(Math.min(heading.depth, 4)) ?? 'heading-four',
        children: inlineNodes(heading.tokens),
      };
    }
    case 'paragraph':
      return { type: 'paragraph', children: inlineNodes((token as Tokens.Paragraph).tokens) };
    case 'html':
      return { type: 'paragraph', children: [{ text: (token as Tokens.HTML).raw.trimEnd() }] };
    case 'list': {
      const list = token as Tokens.List;
      const items = list.items.map(listItemBlocks);

      if (items.some((item) => item === undefined)) {
        return { type: 'paragraph', raw: true, children: [{ text: list.raw.trimEnd() }] };
      }

      return {
        type: list.ordered ? 'numbered-list' : 'bulleted-list',
        children: items.flatMap((item) => item ?? []),
      };
    }
    case 'text': {
      const text = token as Tokens.Text;
      return { type: 'paragraph', children: inlineNodes(text.tokens ?? [text]) };
    }
    default:
      // Tables, quotes, code and the rest have no block here. They are carried through exactly as
      // written, so opening a report in the editor and saving it leaves them rendering as they did.
      return { type: 'paragraph', raw: true, children: [{ text: (token as Tokens.Generic).raw?.trimEnd() ?? '' }] };
  }
};

const linksIn = (tokens: Token[] = []): string[] =>
  tokens.flatMap((token) => {
    const table = token.type === 'table' ? (token as Tokens.Table) : undefined;
    const cells = table ? [...table.header, ...table.rows.flat()] : [];

    return [
      ...(token.type === 'link' ? [(token as Tokens.Link).href] : []),
      ...linksIn((token as Tokens.Generic).tokens),
      ...((token as Tokens.List).items ?? []).flatMap((item) => linksIn(item.tokens)),
      ...cells.flatMap((cell) => linksIn(cell.tokens)),
    ];
  });

/**
 * Every address the text links to, in the order the links are written, including the links of
 * something the editor keeps as written, such as a quote or a table.
 */
export const markdownLinks = (markdown: string): string[] => linksIn(marked.lexer(markdown ?? ''));

/** The stored Markdown as the blocks the editor works in. */
export const markdownToSlate = (markdown: string): RichTextBlock[] => {
  const blocks = marked
    .lexer(markdown ?? '')
    .flatMap((token) => blockFromToken(token) ?? [])
    .filter((block) => block.children.length > 0);

  return blocks.length > 0 ? blocks : [emptyParagraph()];
};

const ESCAPED = /([\\`*_[\]<>])/g;
const BLOCK_START = /^(\s*)(?:([#>\-+])|(\d+)(\.))/;

/**
 * Keeps a line from reading as a list or a heading. Markdown only takes a backslash before
 * punctuation, so an ordered list's number is spared and its dot is escaped instead.
 */
const escapeBlockStart = (text: string): string =>
  text.replace(BLOCK_START, (_match, space: string, punctuation?: string, digits?: string, dot?: string) =>
    punctuation ? `${space}\\${punctuation}` : `${space}${digits}\\${dot}`
  );

const escapeText = (text: string): string => text.replace(ESCAPED, '\\$1');

/** Wraps a run of text in its markers, which Markdown won't read if they sit against a space. */
const withMarks = (text: string, node: RichTextText): string => {
  const [, leading = '', body = '', trailing = ''] = /^([\s]*)([\S\s]*?)([\s]*)$/.exec(text) ?? [];

  if (body === '') {
    return text;
  }

  let wrapped = body;
  if (node.italic) {
    wrapped = `*${wrapped}*`;
  }
  if (node.bold) {
    wrapped = `**${wrapped}**`;
  }
  if (node.underline) {
    wrapped = `<u>${wrapped}</u>`;
  }

  return `${leading}${wrapped}${trailing}`;
};

const serializeInline = (nodes: (RichTextText | RichTextLink)[]): string =>
  nodes
    .map((node) => {
      if (isRichTextLink(node)) {
        return `[${serializeInline(node.children)}](${node.url})`;
      }

      return node.raw ? node.text : withMarks(escapeText(node.text), node);
    })
    .join('');

const serializeBlock = (block: RichTextBlock): string => {
  const children = block.children as (RichTextText | RichTextLink)[];

  if (block.raw) {
    return children.map((child) => (isRichTextLink(child) ? child.url : child.text)).join('');
  }

  if (block.type === 'bulleted-list' || block.type === 'numbered-list') {
    const items = block.children as RichTextBlock[];
    return items
      .map((item, index) => {
        const bullet = block.type === 'numbered-list' ? `${index + 1}.` : '-';
        const line = serializeInline(item.children as (RichTextText | RichTextLink)[]);
        // an item with nothing in it is still an item, but it isn't a line with a space on the end
        return line === '' ? bullet : `${bullet} ${line}`;
      })
      .join('\n');
  }

  if (isHeading(block.type)) {
    return `${'#'.repeat(headingDepth(block.type))} ${serializeInline(children)}`;
  }

  // a line the author meant as text must not come back as a list or a heading
  return escapeBlockStart(serializeInline(children));
};

/** The blocks the editor works in as the Markdown that gets stored. */
export const slateToMarkdown = (blocks: RichTextBlock[]): string =>
  blocks
    .map(serializeBlock)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const plainInline = (nodes: (RichTextText | RichTextLink)[]): string =>
  nodes
    .map((node) => {
      if (isRichTextLink(node)) {
        const label = plainInline(node.children);
        // a spreadsheet can't be clicked, so a link has to say where it goes
        return label === node.url ? node.url : `${label} (${node.url})`;
      }

      return node.text;
    })
    .join('');

const plainBlock = (block: RichTextBlock): string => {
  const children = block.children as (RichTextText | RichTextLink)[];

  if (block.type === 'bulleted-list' || block.type === 'numbered-list') {
    return (block.children as RichTextBlock[])
      .map((item, index) => {
        const bullet = block.type === 'numbered-list' ? `${index + 1}.` : '-';
        return `${bullet} ${plainInline(item.children as (RichTextText | RichTextLink)[])}`;
      })
      .join('\n');
  }

  return plainInline(children);
};

/** Stored report text as the plain text an export carries, since a spreadsheet has no formatting. */
export const markdownToPlainText = (markdown: string): string =>
  markdownToSlate(markdown).map(plainBlock).join('\n\n').trim();
