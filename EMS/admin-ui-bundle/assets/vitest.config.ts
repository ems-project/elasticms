import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        environment: 'jsdom',
        pool: 'vmThreads',
        include: ['src/**/*.test.ts'],
        coverage: {
            provider: 'v8',
            thresholds: { 100: true },
            include: [
                'src/core/helpers/**/*.ts',
                'src/core/modules/**/*.ts',
                'src/core/services/**/*.ts',
                'src/core/adapters/**/*.ts'
            ],
            reporter: ['text', 'html'],
            reportsDirectory: 'coverage'
        }
    }
})
