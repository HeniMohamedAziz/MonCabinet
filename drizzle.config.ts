import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './electron/lib/schema.ts',
  out: './drizzle',
});
