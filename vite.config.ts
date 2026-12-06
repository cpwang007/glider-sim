import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so GitHub project pages (…/glider-sim/) and local preview both work.
  base: './',
  build: { target: 'es2022' },
  server: { host: '0.0.0.0', port: 5173 },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
