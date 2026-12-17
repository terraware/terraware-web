import tsParser from '@typescript-eslint/parser';
import { Linter } from 'eslint';

import rule from './no-unescaped-entities.mjs';

const lint = (code) =>
  new Linter().verify(
    code,
    {
      files: ['**/*.tsx'],
      languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { local: { rules: { 'no-unescaped-entities': rule } } },
      rules: { 'local/no-unescaped-entities': 'error' },
    },
    { filename: 'fixture.tsx' }
  );

describe('no-unescaped-entities', () => {
  it('reports raw quotes and suggests replacing only the offending character', () => {
    const [apostrophe, doubleQuote] = lint(`<span>
  It's "quoted
</span>`);

    expect(apostrophe).toMatchObject({ ruleId: 'local/no-unescaped-entities', line: 2, column: 5 });
    expect(doubleQuote).toMatchObject({ ruleId: 'local/no-unescaped-entities', line: 2, column: 8 });
    expect(apostrophe.suggestions.map(({ fix }) => fix.text)).toEqual(['&apos;', '&lsquo;', '&#39;', '&rsquo;']);
    expect(doubleQuote.suggestions.map(({ fix }) => fix.text)).toEqual(['&quot;', '&ldquo;', '&#34;', '&rdquo;']);
    expect(apostrophe.suggestions[0].fix.range).toEqual([11, 12]);
  });

  it('reports raw angle and brace characters if the parser emits them as JSX text', () => {
    // The TypeScript parser rejects these characters before rules run, so supply the text node directly.
    const reports = [];
    const context = {
      sourceCode: { getLocFromIndex: (column) => ({ line: 1, column }) },
      report: (report) => reports.push(report),
    };

    rule.create(context).JSXText({ raw: '>}', range: [6, 8] });

    expect(reports.map(({ data }) => data)).toEqual([
      { character: '>', alternatives: '&gt;' },
      { character: '}', alternatives: '&#125;' },
    ]);
    expect(reports.map(({ suggest }) => suggest[0].data.entity)).toEqual(['&gt;', '&#125;']);
  });

  it('accepts escaped entities, ordinary text, empty JSX, and JavaScript string expressions', () => {
    expect(lint(`<><span>Plain &apos; &quot; &gt; &#39; &#125;{"'"}</span><span /></>`)).toEqual([]);
  });
});
