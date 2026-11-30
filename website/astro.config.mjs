import { defineConfig } from 'astro/config';
export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  base: process.env.TILO_BASE || '/',
  devToolbar: { enabled: false },
});
