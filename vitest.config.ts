import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    hookTimeout: 90000,
    testTimeout: 90000,
  },
  resolve: {
    alias: {
      '@payload-config': path.resolve(__dirname, 'src/payload-test.config.ts'),
    },
  },
})
