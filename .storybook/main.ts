import { mergeRsbuildConfig } from '@rsbuild/core';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { StorybookConfig } from 'storybook-react-rsbuild';

const require = createRequire(import.meta.url);
const getAbsolutePath = (value: string): string => {
  let dir = dirname(require.resolve(value));
  while (!existsSync(join(dir, 'package.json'))) {
    dir = dirname(dir);
  }
  return dir;
};

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|ts|tsx)'],
  addons: [
    getAbsolutePath('@storybook/addon-links'),
    getAbsolutePath('@storybook/addon-docs'),
    getAbsolutePath('msw-storybook-addon'),
  ],
  framework: {
    name: getAbsolutePath('storybook-react-rsbuild'),
    options: {},
  },
  staticDirs: ['../public', './public'],
  // Storybook serves the app's rsbuild.config.ts, which opens its own browser window on start.
  rsbuildFinal: (rsbuildConfig) => mergeRsbuildConfig(rsbuildConfig, { server: { open: false } }),
};
export default config;
