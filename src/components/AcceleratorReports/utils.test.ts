import { describe, expect, test } from '@rstest/core';

import {
  ProgressIndicator,
  achievementsAsText,
  compareRefIds,
  getFunderVisibleIndicators,
  getIndicatorCumulativeValue,
  getProgressIndicators,
  getPublishedProgressIndicators,
  getReportName,
  reportExportPrefix,
  reportReviewDiffers,
  reportValuesDiffer,
  textAsAchievements,
  unpublishedPropertyList,
} from 'src/components/AcceleratorReports/utils';
import { markdownLinks, markdownToSlate } from 'src/components/common/RichTextEditor/markdown';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';
import { ILocalizedStrings } from 'src/strings';
import { strings as english } from 'src/strings/strings-en';

// these helpers only read keys, so the app's half of the table stands in for the whole thing
const strings = english as unknown as ILocalizedStrings;

const indicator = (overrides: Partial<ProgressIndicator> = {}): ProgressIndicator => ({
  classId: 'Not Cumulative',
  name: 'Trees Planted',
  refId: '1.1',
  ...overrides,
});

const acceleratorReport = (overrides: Partial<AcceleratorReportPayload> = {}) =>
  ({
    autoCalculatedIndicators: [],
    commonIndicators: [],
    endDate: '2026-06-30',
    projectIndicators: [],
    quarter: 'Q2',
    startDate: '2026-04-01',
    ...overrides,
  }) as AcceleratorReportPayload;

const publishedReport = (overrides: Partial<PublishedReportPayload> = {}) =>
  ({
    autoCalculatedIndicators: [],
    commonIndicators: [],
    endDate: '2026-06-30',
    projectIndicators: [],
    quarter: 'Q2',
    startDate: '2026-04-01',
    ...overrides,
  }) as PublishedReportPayload;

describe('getReportName', () => {
  test('joins the year and the quarter', () => {
    expect(getReportName(acceleratorReport())).toBe('2026-Q2');
  });

  test('falls back to the year alone for an annual report', () => {
    expect(getReportName(acceleratorReport({ quarter: undefined }))).toBe('2026');
  });
});

describe('reportExportPrefix', () => {
  test('labels the export of the console reports view as internal', () => {
    expect(reportExportPrefix(true, false)).toBe('INTERNAL_');
  });

  test('labels the export of a funder report previewed or published from the console as external', () => {
    expect(reportExportPrefix(true, true)).toBe('EXTERNAL_');
  });

  test('leaves an export from the project view unlabelled', () => {
    expect(reportExportPrefix(false, false)).toBe('');
  });

  test('leaves an export from the funder portal unlabelled', () => {
    expect(reportExportPrefix(false, true)).toBe('');
  });
});

describe('compareRefIds', () => {
  test('compares each segment as a number rather than as text', () => {
    expect(compareRefIds('11.2', '11.10')).toBeLessThan(0);
    expect(compareRefIds('11.10', '11.2')).toBeGreaterThan(0);
    expect(compareRefIds('2.1', '11.1')).toBeLessThan(0);
  });

  test('treats equal ids as equal, and a missing segment as zero', () => {
    expect(compareRefIds('3.4', '3.4')).toBe(0);
    expect(compareRefIds('3', '3.1')).toBeLessThan(0);
  });

  test('sorts a list the way the progress section renders it', () => {
    expect(['11.10', '2.1', '11.2', '1.1'].sort(compareRefIds)).toEqual(['1.1', '2.1', '11.2', '11.10']);
  });
});

describe('getProgressIndicators', () => {
  test('tags each indicator with the class it came from', () => {
    const report = acceleratorReport({
      autoCalculatedIndicators: [{ indicator: 'Trees Planted', refId: '1.3', systemValue: 40 }],
      commonIndicators: [{ name: 'Standard one', refId: '1.1' }],
      projectIndicators: [{ name: 'Project one', refId: '1.2' }],
    } as unknown as Partial<AcceleratorReportPayload>);

    expect(getProgressIndicators(report).map(({ name, type }) => ({ name, type }))).toEqual([
      { name: 'Standard one', type: 'common' },
      { name: 'Project one', type: 'project' },
      { name: 'Trees Planted', type: 'autoCalculated' },
    ]);
  });

  test('names an auto-calculated indicator after the tracking value it reads', () => {
    const report = acceleratorReport({
      autoCalculatedIndicators: [{ indicator: 'Seeds Collected', refId: '1.1', systemValue: 10 }],
    } as unknown as Partial<AcceleratorReportPayload>);

    expect(getProgressIndicators(report)[0].name).toBe('Seeds Collected');
  });

  test('prefers a console override over the Terraware value', () => {
    const report = acceleratorReport({
      autoCalculatedIndicators: [{ indicator: 'Trees Planted', overrideValue: 12, refId: '1.1', systemValue: 40 }],
    } as unknown as Partial<AcceleratorReportPayload>);

    expect(getProgressIndicators(report)[0].value).toBe(12);
  });

  test('falls back to the Terraware value when nothing was overridden', () => {
    const report = acceleratorReport({
      autoCalculatedIndicators: [{ indicator: 'Trees Planted', refId: '1.1', systemValue: 40 }],
    } as unknown as Partial<AcceleratorReportPayload>);

    expect(getProgressIndicators(report)[0].value).toBe(40);
  });

  test('orders by reference id numerically, whichever array an indicator came from, with unreferenced ones last in arrival order', () => {
    const report = acceleratorReport({
      autoCalculatedIndicators: [{ indicator: 'Auto', refId: '2.1' }],
      commonIndicators: [{ name: 'Unreferenced standard' }, { name: 'Standard', refId: '11.10' }],
      projectIndicators: [{ name: 'Project', refId: '11.2' }, { name: 'Unreferenced project' }],
    } as unknown as Partial<AcceleratorReportPayload>);

    expect(getProgressIndicators(report).map(({ name }) => name)).toEqual([
      'Auto',
      'Project',
      'Standard',
      'Unreferenced standard',
      'Unreferenced project',
    ]);
  });

  test('returns nothing for a report that has not loaded', () => {
    expect(getProgressIndicators(undefined)).toEqual([]);
  });
});

describe('getPublishedProgressIndicators', () => {
  test('tags each indicator with the array it arrived in', () => {
    const report = publishedReport({
      autoCalculatedIndicators: [{ name: 'Trees Planted', refId: '1.3', value: 40 }],
      commonIndicators: [{ name: 'Standard one', refId: '1.1' }],
      projectIndicators: [{ name: 'Project one', refId: '1.2' }],
    } as unknown as Partial<PublishedReportPayload>);

    expect(getPublishedProgressIndicators(report).map(({ name, type }) => ({ name, type }))).toEqual([
      { name: 'Standard one', type: 'common' },
      { name: 'Project one', type: 'project' },
      { name: 'Trees Planted', type: 'autoCalculated' },
    ]);
  });

  test('orders by reference id numerically, whichever array an indicator came from, with unreferenced ones last in arrival order', () => {
    const report = publishedReport({
      autoCalculatedIndicators: [{ name: 'Auto', refId: '2.1' }],
      commonIndicators: [{ name: 'Unreferenced standard' }, { name: 'Standard', refId: '11.10' }],
      projectIndicators: [{ name: 'Project', refId: '11.2' }, { name: 'Unreferenced project' }],
    } as unknown as Partial<PublishedReportPayload>);

    expect(getPublishedProgressIndicators(report).map(({ name }) => name)).toEqual([
      'Auto',
      'Project',
      'Standard',
      'Unreferenced standard',
      'Unreferenced project',
    ]);
  });

  test('returns nothing for a report that has not loaded', () => {
    expect(getPublishedProgressIndicators(undefined)).toEqual([]);
  });
});

describe('getFunderVisibleIndicators', () => {
  test('drops the indicators that never reach funders', () => {
    const report = acceleratorReport({
      commonIndicators: [
        { isPublishable: true, name: 'Shared', refId: '1.1' },
        { isPublishable: false, name: 'Internal', refId: '1.2' },
      ],
    } as unknown as Partial<AcceleratorReportPayload>);

    expect(getFunderVisibleIndicators(report).map(({ name }) => name)).toEqual(['Shared']);
  });
});

describe('getIndicatorCumulativeValue', () => {
  test('returns the quarter value for a non-cumulative indicator', () => {
    expect(getIndicatorCumulativeValue(indicator({ value: 12 }))).toBe(12);
  });

  test('accumulates a yearly indicator from zero, ignoring the baseline and prior total', () => {
    const yearly = indicator({
      baseline: 100,
      classId: 'Yearly Cumulative',
      currentYearProgress: [
        { quarter: 'Q1', value: 10 },
        { quarter: 'Q2', value: 15 },
      ],
      previousYearCumulativeTotal: 500,
      value: 15,
    });

    expect(getIndicatorCumulativeValue(yearly)).toBe(25);
  });

  test('falls back to the quarter value when a yearly indicator has no quarterly breakdown', () => {
    expect(getIndicatorCumulativeValue(indicator({ classId: 'Yearly Cumulative', value: 15 }))).toBe(15);
  });

  test('accumulates a lifetime indicator on top of the previous year total', () => {
    const lifetime = indicator({
      baseline: 100,
      classId: 'Lifetime Cumulative',
      currentYearProgress: [{ quarter: 'Q1', value: 10 }],
      previousYearCumulativeTotal: 500,
      value: 10,
    });

    expect(getIndicatorCumulativeValue(lifetime)).toBe(510);
  });

  test('falls back to the baseline when a lifetime indicator has no previous year total', () => {
    const lifetime = indicator({
      baseline: 100,
      classId: 'Lifetime Cumulative',
      currentYearProgress: [{ quarter: 'Q1', value: 10 }],
      value: 10,
    });

    expect(getIndicatorCumulativeValue(lifetime)).toBe(110);
  });

  test('starts a lifetime indicator at zero when it has neither', () => {
    const lifetime = indicator({
      classId: 'Lifetime Cumulative',
      currentYearProgress: [{ quarter: 'Q1', value: 10 }],
      value: 10,
    });

    expect(getIndicatorCumulativeValue(lifetime)).toBe(10);
  });

  test('substitutes the progress it is handed, so an editor can preview the value being typed', () => {
    const yearly = indicator({
      classId: 'Yearly Cumulative',
      currentYearProgress: [{ quarter: 'Q1', value: 10 }],
      value: 10,
    });

    expect(
      getIndicatorCumulativeValue(yearly, [
        { quarter: 'Q1', value: 10 },
        { quarter: 'Q2', value: 99 },
      ])
    ).toBe(109);
  });
});

describe('unpublishedPropertyList', () => {
  test('names each unpublished section', () => {
    expect(unpublishedPropertyList(['highlights', 'challenges'], strings)).toBe(
      `${strings.HIGHLIGHTS}, ${strings.CHALLENGES}`
    );
  });

  test('falls back to the raw property when a new one has no label yet', () => {
    expect(unpublishedPropertyList(['somethingNew'], strings)).toBe('somethingNew');
  });

  test('is empty when nothing is unpublished', () => {
    expect(unpublishedPropertyList([], strings)).toBe('');
  });
});

describe('reportValuesDiffer and reportReviewDiffers', () => {
  const autoCalculated = (overrides: Record<string, unknown> = {}) => ({
    category: 'Climate',
    classId: 'Not Cumulative',
    indicator: 'Trees Planted',
    isPublishable: true,
    level: 'Output',
    precision: 0,
    unit: 'Trees',
    ...overrides,
  });

  const saved = acceleratorReport({
    achievements: ['Nursery opened'],
    challenges: [{ challenge: 'Late rains', mitigationPlan: 'Irrigate' }],
    highlights: 'Old highlights',
    internalComment: 'Looks fine',
    status: 'Needs Update',
  });

  const edited = (overrides: Partial<AcceleratorReportPayload>) => ({ ...saved, ...overrides });

  test('is false before anything is edited', () => {
    expect(reportValuesDiffer(saved, edited({}))).toBe(false);
    expect(reportReviewDiffers(saved, edited({}))).toBe(false);
  });

  test('is true for a field the form changed', () => {
    expect(reportValuesDiffer(saved, edited({ highlights: 'New highlights' }))).toBe(true);
    expect(reportReviewDiffers(saved, edited({ highlights: 'New highlights' }))).toBe(true);
  });

  // the form rebuilds these lists on every keystroke, so a fresh list of unchanged entries is not an edit
  test('is false for a rebuilt list whose entries still match the report', () => {
    const rebuilt = edited({ challenges: [{ challenge: 'Late rains', mitigationPlan: 'Irrigate' }] });

    expect(reportValuesDiffer(saved, rebuilt)).toBe(false);
    expect(reportReviewDiffers(saved, rebuilt)).toBe(false);
  });

  test('is true when an entry inside a list differs', () => {
    const changed = edited({ challenges: [{ challenge: 'Late rains', mitigationPlan: 'Drill a well' }] });

    expect(reportValuesDiffer(saved, changed)).toBe(true);
    expect(reportReviewDiffers(saved, changed)).toBe(true);
  });

  // the payloads trim this text, so the save would send what the report already holds
  test('is false for whitespace the saved payload trims away', () => {
    const padded = edited({
      achievements: ['Nursery opened  '],
      challenges: [{ challenge: 'Late rains ', mitigationPlan: ' Irrigate' }],
    });

    expect(reportValuesDiffer(saved, padded)).toBe(false);
    expect(reportReviewDiffers(saved, padded)).toBe(false);
  });

  // resetting an override writes the field as undefined, where the report never had the field at all
  test('is false for an override reset to the value the report was given', () => {
    const withIndicator = { ...saved, autoCalculatedIndicators: [autoCalculated()] } as AcceleratorReportPayload;
    const reset = {
      ...withIndicator,
      autoCalculatedIndicators: [autoCalculated({ overrideValue: undefined })],
    } as AcceleratorReportPayload;

    expect(reportValuesDiffer(withIndicator, reset)).toBe(false);
    expect(reportReviewDiffers(withIndicator, reset)).toBe(false);
  });

  test('is true for an override the report does not hold', () => {
    const withIndicator = { ...saved, autoCalculatedIndicators: [autoCalculated()] } as AcceleratorReportPayload;
    const overridden = {
      ...withIndicator,
      autoCalculatedIndicators: [autoCalculated({ overrideValue: 45 })],
    } as AcceleratorReportPayload;

    expect(reportValuesDiffer(withIndicator, overridden)).toBe(true);
    expect(reportReviewDiffers(withIndicator, overridden)).toBe(true);
  });

  // only a reviewer saves these, so only their half of the comparison looks at them
  test('counts a changed internal comment or status as a review edit alone', () => {
    const reviewed = edited({ internalComment: 'Needs another look', status: 'Approved' });

    expect(reportReviewDiffers(saved, reviewed)).toBe(true);
    expect(reportValuesDiffer(saved, reviewed)).toBe(false);
  });

  test('is false while the report has not loaded, since there is nothing to compare against', () => {
    expect(reportValuesDiffer(undefined, edited({ highlights: 'New highlights' }))).toBe(false);
    expect(reportReviewDiffers(undefined, edited({ highlights: 'New highlights' }))).toBe(false);
  });
});

describe('achievements as one field', () => {
  test('gives each achievement a bullet of its own', () => {
    expect(achievementsAsText(['Nursery opened', '410 ha restored'])).toBe('- Nursery opened\n- 410 ha restored');
  });

  test('leaves an achievement already written as one block exactly as it is', () => {
    expect(achievementsAsText(['Nursery opened in March.'])).toBe('Nursery opened in March.');
  });

  // a report written when each achievement was its own box can hold several paragraphs in one
  test('keeps an achievement written over two paragraphs inside its own bullet', () => {
    const text = achievementsAsText(['Opened the nursery.\n\nIt now holds 500 trays.', 'Restored 410 ha.']);

    expect(text).toBe('- Opened the nursery.  \n  It now holds 500 trays.\n- Restored 410 ha.');
    expect(markdownToSlate(text)).toHaveLength(1);
    expect(markdownToSlate(text)[0].children).toHaveLength(2);
  });

  // a bullet holds prose; an achievement carrying a heading or a list of its own would take the
  // whole list down with it, so it keeps its own place instead
  test('leaves an achievement holding a heading at the top level', () => {
    const text = achievementsAsText([
      'Nursery opened.\n\n## Staff training\nTrained 12 volunteers.',
      'Restored 410 ha.',
    ]);

    expect(text).toBe('Nursery opened.\n\n## Staff training\nTrained 12 volunteers.\n\n- Restored 410 ha.');
    expect(markdownToSlate(text).map((block) => block.type)).toEqual([
      'paragraph',
      'heading-two',
      'paragraph',
      'bulleted-list',
    ]);
    expect(markdownToSlate(text).some((block) => block.raw)).toBe(false);
  });

  test('leaves an achievement holding a numbered list numbered', () => {
    const text = achievementsAsText(['Nursery opened.\n\n1. First\n2. Second', 'Restored 410 ha.']);

    expect(text).toContain('1. First\n2. Second');
    expect(markdownToSlate(text).map((block) => block.type)).toEqual(['paragraph', 'numbered-list', 'bulleted-list']);
  });

  // an achievement is stored text, and only a link that would otherwise lead elsewhere is rewritten
  test.each([
    [
      'a procedure that carries on counting',
      'Linked to [notes][a].\n\n5. Inspect the seed beds\n6. Record findings\n\n[a]: https://example.com/notes',
    ],
    ['a list within a list', 'Linked to [notes][a].\n\n- one\n- two\n  - nested\n\n[a]: https://example.com/notes'],
  ])('leaves %s as it was written', (_name, achievement) => {
    const text = achievementsAsText([achievement, 'Restored 410 ha.']);

    expect(text).toContain(achievement);
  });

  const addressesIn = (text: string): string[] => markdownLinks(text);

  // Markdown reads a name the same however it is spaced, and finds one defined inside a quote
  test.each([
    [
      'spaced differently',
      'See [notes][field notes]\n\n[field notes]: https://one.example',
      'See [notes][field  notes]\n\n[field  notes]: https://two.example',
    ],
    [
      'defined inside a quote',
      '> See [notes][a]\n>\n> [a]: https://one.example',
      'See [notes][a]\n\n[a]: https://two.example',
    ],
  ])('keeps the links of achievements naming an address %s apart', (_name, first, second) => {
    expect(addressesIn(achievementsAsText([first, second]))).toEqual(['https://one.example', 'https://two.example']);
  });

  // only the achievement that answers for the difference is written out; the rest are as they were
  test('leaves an achievement that counts its steps where it started counting', () => {
    const steps = 'Nursery check:\n\n5. Inspect the nursery\n6. Record findings';
    const first = 'See [the notes][notes]\n\n[notes]: https://one.example/notes';

    const text = achievementsAsText([first, 'See [the notes][notes]\n\n[notes]: https://two.example/notes', steps]);

    expect(text).toContain(steps);
    expect(text).toContain(first);
    expect(addressesIn(text)).toEqual(['https://one.example/notes', 'https://two.example/notes']);
  });

  // [notes] with nothing naming it is text, and stays text next to an achievement that names it
  test('leaves bracketed text that another achievement would answer as text', () => {
    const text = achievementsAsText([
      'See [checklist][check]. Recorded the [notes].\n\n[check]: https://one.example',
      'See [notes][notes].\n\n[notes]: https://two.example',
    ]);

    expect(addressesIn(text)).toEqual(['https://one.example', 'https://two.example']);
  });

  // the field is one Markdown document, where the first definition of a reference answers them all
  test("keeps each achievement's links pointing where they were written to", () => {
    const text = achievementsAsText([
      'See [docs][a]\n\n[a]: https://one.example',
      'See [docs][a]\n\n[a]: https://two.example',
    ]);

    const urls = markdownToSlate(text)
      .flatMap((block) => block.children)
      .flatMap((node) => ('url' in node ? [node.url] : []));

    expect(urls).toEqual(['https://one.example', 'https://two.example']);
  });

  test.each([
    ['nothing at all', ''],
    ['a bullet with no words', '-'],
    ['a numbered item with no words', '1.'],
    ['whitespace', '   \n  '],
  ])('saves no achievements for %s', (_name, text) => {
    expect(textAsAchievements(text)).toEqual([]);
  });

  test('saves the text as the one achievement it is', () => {
    expect(textAsAchievements('- Nursery opened\n- 410 ha restored')).toEqual(['- Nursery opened\n- 410 ha restored']);
  });
});
