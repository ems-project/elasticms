import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        environment: 'jsdom',
        include: ['src/**/*.test.ts'],
        coverage: {
            provider: 'v8',
            include: [
                'src/core/helpers/**/*.ts',
                'src/core/modules/**/*.ts',
                'src/core/services/**/*.ts'
            ],
            reporter: ['text', 'html'],
            reportsDirectory: 'coverage',
        },
    },
})
