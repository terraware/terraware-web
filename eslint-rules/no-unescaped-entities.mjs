const alternatives = {
  '>': ['&gt;'],
  '"': ['&quot;', '&ldquo;', '&#34;', '&rdquo;'],
  "'": ['&apos;', '&lsquo;', '&#39;', '&rsquo;'],
  '}': ['&#125;'],
};

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    schema: [],
    hasSuggestions: true,
    messages: {
      unescaped: 'Escape `{{character}}` as {{alternatives}}.',
      replace: 'Replace with {{entity}}.',
    },
  },
  create(context) {
    const { sourceCode } = context;

    return {
      JSXText(node) {
        for (const { 0: character, index } of node.raw.matchAll(/[>"'}]/g)) {
          const start = node.range[0] + index;
          const end = start + 1;
          const entities = alternatives[character];

          context.report({
            node,
            loc: { start: sourceCode.getLocFromIndex(start), end: sourceCode.getLocFromIndex(end) },
            messageId: 'unescaped',
            data: { character, alternatives: entities.join(', ') },
            suggest: entities.map((entity) => ({
              messageId: 'replace',
              data: { entity },
              fix: (fixer) => fixer.replaceTextRange([start, end], entity),
            })),
          });
        }
      },
    };
  },
};
