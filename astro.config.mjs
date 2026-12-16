import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://www.elcicsltdtt.com',
  output: 'static',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});
