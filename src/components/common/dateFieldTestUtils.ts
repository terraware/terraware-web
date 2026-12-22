import { within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';

export const selectDateField = async (user: UserEvent, field: HTMLElement) => {
  await user.click(within(field).getByRole('spinbutton', { name: 'Year' }));
  await user.keyboard('{Control>}a{/Control}');
};

export const pasteDate = async (user: UserEvent, field: HTMLElement, date: string) => {
  await selectDateField(user, field);
  await user.paste(date);
};

export const dateFieldText = (field: HTMLElement) => {
  const sections = within(field).queryAllByRole('spinbutton');
  return sections.length
    ? sections.map((section) => section.textContent).join('-')
    : field.querySelector('[contenteditable="true"]')?.textContent;
};
