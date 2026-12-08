module.exports = {
  trailingComma: 'es5',
  semi: true,
  singleQuote: true,
  jsxSingleQuote: true,
  tabWidth: 2,
  printWidth: 120,
  plugins: [require.resolve('@trivago/prettier-plugin-sort-imports')],
  importOrder: ['Mocks', '^react(.*)', '<THIRD_PARTY_MODULES>', '@/(.*)', '^src/(.*)$', '^[./]'],
  importOrderSeparation: true,
  importOrderSortSpecifiers: true,
};
