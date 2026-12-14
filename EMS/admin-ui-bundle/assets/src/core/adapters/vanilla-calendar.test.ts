import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Options } from 'vanilla-calendar-pro'

const mocks = vi.hoisted(() => ({
    init: vi.fn(),
    calls: [] as { input: HTMLInputElement; options: Options }[]
}))

vi.mock('vanilla-calendar-pro', () => ({
    time: { name: 'time' },
    weeks: { name: 'weeks' },
    Calendar: class {
        constructor(input: HTMLInputElement, options: Options) {
            mocks.calls.push({ input, options })
        }
        init = mocks.init
    }
}))

vi.mock('vanilla-calendar-pro/styles/index.css', () => ({}))

import { createCalendar } from './vanilla-calendar'
import type { CalendarOptions } from './vanilla-calendar'

interface Context {
    selectedDates: string[]
    selectedHours: string
    selectedMinutes: string
    selectedKeeping: 'AM' | 'PM' | null
}

function setup(options: Partial<CalendarOptions> = {}) {
    const input = document.createElement('input')
    const onChange = vi.fn()
    createCalendar(input, { mode: 'single', onChange, ...options })
    const { options: calendarOptions } = mocks.calls[mocks.calls.length - 1]
    const change = (context: Partial<Context>) =>
        calendarOptions.onChangeToInput?.(
            {
                context: {
                    selectedDates: [],
                    selectedHours: '00',
                    selectedMinutes: '00',
                    selectedKeeping: null,
                    ...context
                }
            } as never,
            new Event('change') as never
        )

    return { input, onChange, calendarOptions, change }
}

describe('vanilla-calendar adapter', () => {
    beforeEach(() => {
        mocks.calls.length = 0
        mocks.init.mockClear()
    })

    it('creates and initialises a calendar on the input with defaults', () => {
        const { input, calendarOptions } = setup()

        expect(mocks.calls[0].input).toBe(input)
        expect(mocks.init).toHaveBeenCalledOnce()
        expect(calendarOptions).toMatchObject({
            inputMode: true,
            enableJumpToSelectedDate: true,
            selectionDatesMode: 'single',
            firstWeekday: 1,
            timeStepMinute: 1
        })
        expect(calendarOptions.selectionTimeMode).toBeUndefined()
        expect(calendarOptions.selectedDates).toBeUndefined()
    })

    it('maps all optional settings', () => {
        const { calendarOptions } = setup({
            mode: 'multiple',
            hourCycle: 24,
            firstWeekday: 0,
            disabledWeekdays: [0, 6],
            minHour: 8,
            maxHour: 18,
            minuteStep: 15,
            weekNumbers: true,
            locale: 'nl-BE'
        })

        expect(calendarOptions).toMatchObject({
            selectionDatesMode: 'multiple',
            selectionTimeMode: 24,
            firstWeekday: 0,
            disableWeekdays: [0, 6],
            timeMinHour: 8,
            timeMaxHour: 18,
            timeStepMinute: 15,
            enableWeekNumbers: true,
            locale: 'nl-BE'
        })
    })

    it('preselects dates', () => {
        const { calendarOptions } = setup({
            mode: 'multiple',
            selected: [new Date(2026, 0, 5), new Date(2026, 11, 11)]
        })

        expect(calendarOptions.selectedDates).toEqual(['2026-01-05', '2026-12-11'])
        expect(calendarOptions.selectedTime).toBeUndefined()
    })

    it('preselects a range', () => {
        const { calendarOptions } = setup({
            mode: 'range',
            selected: [new Date(2026, 11, 1), new Date(2026, 11, 11)]
        })

        expect(calendarOptions.selectionDatesMode).toBe('multiple-ranged')
        expect(calendarOptions.selectedDates).toEqual(['2026-12-01:2026-12-11'])
    })

    it('preselects a single day range', () => {
        const { calendarOptions } = setup({ mode: 'range', selected: [new Date(2026, 11, 1)] })

        expect(calendarOptions.selectedDates).toEqual(['2026-12-01'])
    })

    it.each([
        [24, new Date(2026, 11, 11, 15, 4), '15:04'],
        [12, new Date(2026, 11, 11, 15, 4), '03:04 PM'],
        [12, new Date(2026, 11, 11, 0, 30), '12:30 AM']
    ] as const)('preselects the time in %s hour mode', (hourCycle, date, expected) => {
        const { calendarOptions } = setup({ hourCycle, selected: [date] })

        expect(calendarOptions.selectedTime).toBe(expected)
    })

    it('ignores an empty selection', () => {
        const { calendarOptions } = setup({ selected: [] })

        expect(calendarOptions.selectedDates).toBeUndefined()
    })

    it('reports sorted dates without time', () => {
        const { onChange, change } = setup({ mode: 'multiple' })

        change({ selectedDates: ['2026-12-11', '2026-01-05'] })

        expect(onChange).toHaveBeenCalledWith([new Date(2026, 0, 5), new Date(2026, 11, 11)])
    })

    it('reports an empty selection', () => {
        const { onChange, change } = setup()

        change({})

        expect(onChange).toHaveBeenCalledWith([])
    })

    it('reports the edges of a range', () => {
        const { onChange, change } = setup({ mode: 'range' })

        change({ selectedDates: ['2026-12-03', '2026-12-01', '2026-12-02'] })

        expect(onChange).toHaveBeenCalledWith([new Date(2026, 11, 1), new Date(2026, 11, 3)])
    })

    it('reports a single day range', () => {
        const { onChange, change } = setup({ mode: 'range' })

        change({ selectedDates: ['2026-12-01'] })

        expect(onChange).toHaveBeenCalledWith([new Date(2026, 11, 1)])
    })

    it.each([
        [24, '15', null, 15],
        [12, '03', 'PM', 15],
        [12, '12', 'PM', 12],
        [12, '12', 'AM', 0],
        [12, '09', 'AM', 9]
    ] as const)(
        'applies the time in %s hour mode (%s %s)',
        (hourCycle, hours, keeping, expected) => {
            const { onChange, change } = setup({ hourCycle })

            change({
                selectedDates: ['2026-12-11'],
                selectedHours: hours,
                selectedMinutes: '45',
                selectedKeeping: keeping
            })

            expect(onChange).toHaveBeenCalledWith([new Date(2026, 11, 11, expected, 45)])
        }
    )
})
