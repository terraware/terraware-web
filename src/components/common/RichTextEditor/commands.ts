import { Editor, Range, Element as SlateElement, Transforms } from 'slate';

import {
  type HeadingType,
  type RichTextBlock,
  type RichTextBlockType,
  type RichTextEditorType,
  type RichTextLink,
  type RichTextMark,
  isHeading,
  isRichTextLink,
} from './types';

const LIST_TYPES: RichTextBlockType[] = ['bulleted-list', 'numbered-list'];

const isList = (type: RichTextBlockType): boolean => LIST_TYPES.includes(type);

export const isMarkActive = (editor: RichTextEditorType, mark: RichTextMark): boolean =>
  Editor.marks(editor)?.[mark] === true;

export const toggleMark = (editor: RichTextEditorType, mark: RichTextMark): void => {
  if (isMarkActive(editor, mark)) {
    Editor.removeMark(editor, mark);
  } else {
    Editor.addMark(editor, mark, true);
  }
};

/** The type of the block the cursor sits in, reading a list item as the list it belongs to. */
export const currentBlockType = (editor: RichTextEditorType): RichTextBlockType => {
  const [entry] = Editor.nodes(editor, {
    match: (node) =>
      !Editor.isEditor(node) && SlateElement.isElement(node) && !isRichTextLink(node) && node.type !== 'list-item',
    mode: 'lowest',
  });

  const block = entry?.[0] as RichTextBlock | undefined;
  return block?.type ?? 'paragraph';
};

export const toggleBlock = (editor: RichTextEditorType, type: RichTextBlockType): void => {
  const active = currentBlockType(editor) === type;
  const nextType: RichTextBlockType = active ? 'paragraph' : type;

  Transforms.unwrapNodes(editor, {
    match: (node) => !Editor.isEditor(node) && SlateElement.isElement(node) && isList((node as RichTextBlock).type),
    split: true,
  });

  if (isList(nextType)) {
    Transforms.setNodes(editor, { type: 'list-item' } as Partial<SlateElement>);
    Transforms.wrapNodes(editor, { type: nextType, children: [] } as SlateElement);
  } else {
    Transforms.setNodes(editor, { type: nextType } as Partial<SlateElement>);
  }
};

export const setBlockType = (editor: RichTextEditorType, type: 'paragraph' | HeadingType): void => {
  Transforms.unwrapNodes(editor, {
    match: (node) => !Editor.isEditor(node) && SlateElement.isElement(node) && isList((node as RichTextBlock).type),
    split: true,
  });
  Transforms.setNodes(editor, { type } as Partial<SlateElement>);
};

/** The style the dropdown shows: a heading when the cursor is in one, plain text otherwise. */
export const currentTextStyle = (editor: RichTextEditorType): 'paragraph' | HeadingType => {
  const type = currentBlockType(editor);
  return isHeading(type) ? type : 'paragraph';
};

export const isLinkActive = (editor: RichTextEditorType): boolean => {
  const [link] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });
  return !!link;
};

/** The link the cursor is in, for a dialog that offers to change where it points. */
export const linkAtCursor = (editor: RichTextEditorType): RichTextLink | undefined => {
  const [entry] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });
  return entry?.[0] as RichTextLink | undefined;
};

export const removeLink = (editor: RichTextEditorType): void => {
  Transforms.unwrapNodes(editor, { match: (node) => isRichTextLink(node) });
};

export const insertLink = (editor: RichTextEditorType, url: string, text?: string): void => {
  const [existing] = Editor.nodes(editor, { match: (node) => isRichTextLink(node) });

  if (existing) {
    // A cursor sitting in a link means that link, not the gap between two of its characters, so
    // the whole of it is replaced. A selection of the author's own is left exactly as they made it.
    if (!editor.selection || Range.isCollapsed(editor.selection)) {
      Transforms.select(editor, existing[1]);
    }

    removeLink(editor);
  }

  const { selection } = editor;
  const collapsed = !selection || Range.isCollapsed(selection);
  const label = text?.trim() || url;

  if (collapsed || text !== undefined) {
    if (!collapsed) {
      // the dialog was given text of its own, which stands in for what was selected
      Transforms.delete(editor);
    }

    Transforms.insertNodes(editor, { type: 'link', url, children: [{ text: label }] } as SlateElement);
    return;
  }

  Transforms.wrapNodes(editor, { type: 'link', url, children: [] } as SlateElement, { split: true });
  Transforms.collapse(editor, { edge: 'end' });
};

/** Links sit inside a line of text rather than standing on their own as a block. */
export const withLinks = (editor: RichTextEditorType): RichTextEditorType => {
  const { isInline } = editor;

  editor.isInline = (element) => isRichTextLink(element) || isInline(element);

  return editor;
};
