import { type Token, type Tokens, marked } from 'marked';

import { type RichTextBlock, type RichTextLink, type RichTextText, headingOfDepth, isRichTextLink } from './types';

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
        nodes.push(textNode('\n', active));
        break;
      case 'text':
      case 'escape':
      case 'codespan': {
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
const listItemBlocks = (item: Tokens.ListItem): RichTextBlock[] => {
  const inline: Token[] = [];
  const nested: RichTextBlock[] = [];

  (item.tokens ?? []).forEach((token) => {
    if (token.type === 'list') {
      (token as Tokens.List).items.forEach((nestedItem) => nested.push(...listItemBlocks(nestedItem)));
    } else {
      inline.push(...((token as Tokens.Text).tokens ?? [token]));
    }
  });

  return [{ type: 'list-item', children: inlineNodes(inline) }, ...nested];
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
      return {
        type: list.ordered ? 'numbered-list' : 'bulleted-list',
        children: list.items.flatMap(listItemBlocks),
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

/** The stored Markdown as the blocks the editor works in. */
export const markdownToSlate = (markdown: string): RichTextBlock[] => {
  const blocks = marked
    .lexer(markdown ?? '')
    .flatMap((token) => blockFromToken(token) ?? [])
    .filter((block) => block.children.length > 0);

  return blocks.length > 0 ? blocks : [emptyParagraph()];
};
