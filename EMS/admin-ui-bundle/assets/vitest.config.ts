import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        environment: 'jsdom',
        include: ['src/**/*.test.ts'],
        coverage: {
            provider: 'v8',
            include: ['src/core/modules/**/*.ts'],
            reporter: ['text', 'html'],
            reportsDirectory: 'coverage',
        },
    },
})
