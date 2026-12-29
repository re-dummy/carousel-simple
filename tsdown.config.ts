import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: 'src/index.ts',
  format: 'esm',
  dts: true,
  minify: true,
  platform: 'neutral',
  deps: { neverBundle: ['react', 'react-dom', 'react/jsx-runtime'] },
  banner: { js: "'use client';" }, // JS only: a statement in index.d.ts breaks consumers with skipLibCheck: false
});
