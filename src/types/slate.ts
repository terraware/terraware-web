import { BaseEditor } from 'slate';
import { ReactEditor } from 'slate-react';

import { RichTextBlockType } from 'src/components/common/RichTextEditor/types';

/**
 * Slate takes one node type for the whole application, so both editors' nodes are described here
 * together: the document producer's sections, which carry variables, and the rich text editor's
 * blocks, links and marks. Each editor keeps its own narrower types for its own code.
 */
export type AppText = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  raw?: boolean;
};

export type AppElement = {
  type?: 'text' | 'variable' | 'link' | RichTextBlockType;
  children: (AppElement | AppText)[];
  docId?: number;
  variableId?: number;
  reference?: boolean;
  url?: string;
  raw?: boolean;
};

declare module 'slate' {
  interface CustomTypes {
    Editor: BaseEditor & ReactEditor;
    Element: AppElement;
    Text: AppText;
  }
}
