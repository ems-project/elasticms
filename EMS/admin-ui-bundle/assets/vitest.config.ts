import { resolve } from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    resolve: {
        alias: {
            '@css': resolve('./css')
        }
    },
    test: {
        environment: 'jsdom',
        pool: 'vmThreads',
        include: ['src/**/*.test.ts'],
        coverage: {
            provider: 'v8',
            thresholds: { 100: true },
            include: [
                'src/core/components/json-menu-nested.ts',
                'src/core/{helpers,modules,services,adapters}/**/*.ts'
            ],
            reporter: ['text', 'html'],
            reportsDirectory: 'coverage'
        }
    }
})
