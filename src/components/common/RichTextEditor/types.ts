import { BaseEditor } from 'slate';
import { ReactEditor } from 'slate-react';

export const HEADING_TYPES = ['heading-one', 'heading-two', 'heading-three', 'heading-four'] as const;

export type HeadingType = (typeof HEADING_TYPES)[number];

export type RichTextBlockType = 'paragraph' | HeadingType | 'bulleted-list' | 'numbered-list' | 'list-item';

export type RichTextMark = 'bold' | 'italic' | 'underline';

export type RichTextText = {
  text: string;
  /** Set on text holding Markdown the editor has no node for, which is stored as it came. */
  raw?: boolean;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

export type RichTextLink = {
  type: 'link';
  url: string;
  children: RichTextText[];
};

export type RichTextBlock = {
  type: RichTextBlockType;
  /** Set on a block holding Markdown the editor has no block for, which is stored as it came. */
  raw?: boolean;
  children: (RichTextText | RichTextLink | RichTextBlock)[];
};

export type RichTextElement = RichTextBlock | RichTextLink;

export type RichTextEditorType = BaseEditor & ReactEditor;

export const isRichTextLink = (node: unknown): node is RichTextLink =>
  typeof node === 'object' && node !== null && (node as RichTextLink).type === 'link';

export const isHeading = (type: RichTextBlockType): type is HeadingType =>
  (HEADING_TYPES as readonly string[]).includes(type);

export const headingDepth = (type: HeadingType): number => HEADING_TYPES.indexOf(type) + 1;

export const headingOfDepth = (depth: number): HeadingType | undefined => HEADING_TYPES[depth - 1];
