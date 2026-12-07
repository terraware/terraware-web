import React, { type JSX } from 'react';

import { Textfield } from '@terraware/web-components';
import { type TruncateConfig } from '@terraware/web-components/components/Textfield/Textfield';

import RichTextEditor from 'src/components/common/RichTextEditor';
import { useFeatureEnabled } from 'src/features';

const textAreaStyles = { textarea: { height: '120px' } };

export type ReportTextFieldProps = {
  editing: boolean;
  id: string;
  onChange: (value: string) => void;
  value?: string;
  /** Collapses long text behind a "show more" link while the field is being read. */
  truncateConfig?: TruncateConfig;
};

/**
 * One of a report's narrative fields. Being edited it is a rich text editor, so an author can
 * format the text without writing Markdown; the rest of the time it is the text as it reads.
 */
const ReportTextField = ({ editing, id, onChange, truncateConfig, value }: ReportTextFieldProps): JSX.Element => {
  const richTextEnabled = useFeatureEnabled('Report Rich Text');

  if (editing && richTextEnabled) {
    return <RichTextEditor id={id} onChange={onChange} value={value ?? ''} />;
  }

  return (
    <Textfield
      display={!editing}
      id={id}
      label=''
      markdown
      onChange={(updated) => onChange(String(updated ?? ''))}
      preserveNewlines
      styles={textAreaStyles}
      truncateConfig={editing ? undefined : truncateConfig}
      type='textarea'
      value={value}
    />
  );
};

export default ReportTextField;
