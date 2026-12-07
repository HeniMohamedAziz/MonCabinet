import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron'
import renderer from 'vite-plugin-electron-renderer'
import { builtinModules } from 'module'
import pkg from './package.json'

const externalPackages = [
  'electron',
  ...builtinModules,
  ...builtinModules.map((m: string) => `node:${m}`),
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys((pkg as any).devDependencies || {})
];

export default defineConfig({
  plugins: [
    react(),
    electron([
      {
        entry: 'electron/main.ts',
        vite: {
          build: {
            rollupOptions: {
              external: externalPackages,
              output: { format: 'cjs' }
            }
          }
        }
      },
      {
        entry: 'electron/preload.ts',
        onstart(options) {
          options.reload()
        },
        vite: {
          build: {
            rollupOptions: {
              external: externalPackages,
              output: { format: 'cjs' }
            }
          }
        }
      }
    ]),
    renderer(),
  ],
})
