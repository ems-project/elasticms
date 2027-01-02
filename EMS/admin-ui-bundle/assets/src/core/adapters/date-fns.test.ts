import { describe, expect, it } from 'vitest'
import { formatDate, parseDate } from './date-fns.ts'

describe('date-fns adapter', () => {
    it('formats a date with the given pattern', () => {
        expect(formatDate(new Date(2026, 11, 11, 9, 5), 'dd/MM/yyyy HH:mm')).toBe(
            '11/12/2026 09:05'
        )
    })

    it('parses a value with the given pattern', () => {
        expect(parseDate(' 11/12/2026 ', 'dd/MM/yyyy')).toEqual(new Date(2026, 11, 11))
    })

    it('returns null for an invalid value', () => {
        expect(parseDate('not a date', 'dd/MM/yyyy')).toBeNull()
    })
})
