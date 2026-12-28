import { defineConfig } from '@rstest/core';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const reactMapGlPath = require.resolve('react-map-gl/mapbox');
const mapboxPath = createRequire(reactMapGlPath).resolve('@vis.gl/react-mapbox');

export default defineConfig({
  testEnvironment: 'jsdom',
  // Playwright specs use a different `test` global and can't run here. The globs are recursive
  // because copies of the tree show up under agent worktrees and yalc links, and a bare 'playwright'
  // only matches the top-level directory.
  exclude: ['**/playwright/**', '**/.claude/**', '**/.yalc/**', '**/node_modules/**', '**/dist/**'],
  setupFiles: ['./src/test-utils/msw/fetchGlobals.ts', './src/setupTests.js'],
  resolve: {
    alias: {
      'react-map-gl/mapbox': reactMapGlPath,
      '@vis.gl/react-fiber/context': createRequire(mapboxPath).resolve('@vis.gl/react-fiber/context'),
    },
  },
  tools: {
    rspack: {
      module: {
        rules: [
          {
            // Components from @terraware/web-components import their own stylesheets. jsdom does
            // not apply styles, so compiling them would only cost time; load them as inert source
            // instead of letting the JS parser choke on the SCSS.
            test: /\.(css|scss|sass)$/,
            type: 'asset/source',
          },
        ],
      },
    },
    swc: {
      jsc: {
        transform: {
          react: {
            runtime: 'automatic',
          },
        },
      },
    },
  },
  globals: true,
  coverage: {
    reportsDirectory: 'docs/coverage',
  },
});
