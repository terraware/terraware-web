import React, { type JSX, useCallback, useEffect, useRef, useState } from 'react';

import { Box, useTheme } from '@mui/material';
import { isHotkey } from 'is-hotkey';
import { Descendant, Editor, Transforms, createEditor } from 'slate';
import { Editable, type RenderElementProps, type RenderLeafProps, Slate, withReact } from 'slate-react';

import { toggleMark, withLinks } from './commands';
import { markdownToSlate, slateToMarkdown } from './markdown';
import { type RichTextBlock, type RichTextMark, headingDepth, isHeading, isRichTextLink } from './types';

const SHORTCUTS: Record<string, RichTextMark> = {
  'mod+b': 'bold',
  'mod+i': 'italic',
  'mod+u': 'underline',
};

export type RichTextEditorProps = {
  id: string;
  value: string;
  onChange: (markdown: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Rendered above the text, where the formatting controls belong. */
  toolbar?: React.ReactNode;
};

const Element = ({ attributes, children, element }: RenderElementProps): JSX.Element => {
  if (isRichTextLink(element)) {
    return (
      <a {...attributes} href={element.url}>
        {children}
      </a>
    );
  }

  const block = element as RichTextBlock;

  if (isHeading(block.type)) {
    return React.createElement(`h${headingDepth(block.type)}`, attributes, children);
  }

  switch (block.type) {
    case 'bulleted-list':
      return <ul {...attributes}>{children}</ul>;
    case 'numbered-list':
      return <ol {...attributes}>{children}</ol>;
    case 'list-item':
      return <li {...attributes}>{children}</li>;
    default:
      return <p {...attributes}>{children}</p>;
  }
};

const Leaf = ({ attributes, children, leaf }: RenderLeafProps): JSX.Element => {
  let content = children;

  if (leaf.bold) {
    content = <strong>{content}</strong>;
  }
  if (leaf.italic) {
    content = <em>{content}</em>;
  }
  if (leaf.underline) {
    content = <u>{content}</u>;
  }

  return <span {...attributes}>{content}</span>;
};

/**
 * Writes one of a report's narrative fields. The text is stored as Markdown, which is what the
 * rest of the product reads, so an author can format it without having to write any.
 */
const RichTextEditor = ({ id, value, onChange, disabled, placeholder, toolbar }: RichTextEditorProps): JSX.Element => {
  const theme = useTheme();
  // Slate keeps the document inside the editor, so both of these are read once and then owned by it
  const [editor] = useState(() => withLinks(withReact(createEditor())));
  const [initialValue] = useState<Descendant[]>(() => markdownToSlate(value) as Descendant[]);

  // What the editor last handed back. Anything else arriving in `value` came from outside it — a
  // different report, or a save that was undone — and replaces what is on screen.
  const emitted = useRef(value);

  useEffect(() => {
    if (value === emitted.current) {
      return;
    }

    emitted.current = value;

    Editor.withoutNormalizing(editor, () => {
      // the cursor belongs to text that is about to go, so it is given up first
      Transforms.deselect(editor);

      const replaced = editor.children.length;
      Transforms.insertNodes(editor, markdownToSlate(value) as Descendant[], { at: [replaced] });

      for (let index = replaced - 1; index >= 0; index -= 1) {
        Transforms.removeNodes(editor, { at: [index] });
      }
    });
  }, [editor, value]);

  const handleChange = useCallback(
    (nodes: Descendant[]) => {
      // moving the cursor is a change to Slate, but not one the report needs to hear about
      if (!editor.operations.some((operation) => operation.type !== 'set_selection')) {
        return;
      }

      const markdown = slateToMarkdown(nodes as RichTextBlock[]);
      emitted.current = markdown;
      onChange(markdown);
    },
    [editor, onChange]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      Object.entries(SHORTCUTS).forEach(([hotkey, mark]) => {
        if (isHotkey(hotkey, event.nativeEvent)) {
          event.preventDefault();
          toggleMark(editor, mark);
        }
      });
    },
    [editor]
  );

  return (
    <Slate editor={editor} initialValue={initialValue} onChange={handleChange}>
      <Box
        border={`1px solid ${theme.palette.TwClrBrdrSecondary}`}
        borderRadius={theme.spacing(1)}
        sx={{ '&:focus-within': { borderColor: theme.palette.TwClrBrdrHover } }}
      >
        {toolbar}

        <Box padding={theme.spacing(1, 2)} sx={{ '& h1, & h2, & h3, & h4': { margin: theme.spacing(1, 0) } }}>
          <Editable
            data-testid={id}
            id={id}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            readOnly={disabled}
            renderElement={Element}
            renderLeaf={Leaf}
            style={{ minHeight: '120px', outline: 'none' }}
          />
        </Box>
      </Box>
    </Slate>
  );
};

export default RichTextEditor;
