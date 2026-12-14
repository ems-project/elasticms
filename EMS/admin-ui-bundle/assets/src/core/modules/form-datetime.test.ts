import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarOptions } from '../adapters/vanilla-calendar.ts'

const createCalendar = vi.hoisted(() => vi.fn())

vi.mock('../adapters/vanilla-calendar.ts', () => ({ createCalendar }))

import Datetime from './form-datetime.ts'

describe('form datetime', () => {
    beforeEach(() => {
        document.body.innerHTML = ''
        createCalendar.mockClear()
    })

    it.each([
        ['false', 'single'],
        ['true', 'multiple']
    ] as const)('uses multidate mode for %s', (multidate, mode) => {
        document.body.innerHTML = `<input class="datepicker" data-multidate="${multidate}">`

        new Datetime().load(document)

        expect(createCalendar).toHaveBeenCalledOnce()
        expect((createCalendar.mock.calls[0][1] as CalendarOptions).mode).toBe(mode)
    })
})
