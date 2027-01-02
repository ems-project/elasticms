import { defineConfig } from 'vitest/config'

export default defineConfig({
    resolve: {
        alias: {
            '@css': new URL('./css', import.meta.url).pathname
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
                'src/core/core.ts',
                'src/core/components/json-menu-nested.ts',
                'src/core/{helpers,modules,services,adapters}/**/*.ts'
            ],
            reporter: ['text', 'html'],
            reportsDirectory: 'coverage'
        }
    }
})
