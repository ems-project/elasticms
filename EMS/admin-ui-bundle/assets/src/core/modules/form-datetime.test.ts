import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarOptions } from '../adapters/vanilla-calendar.ts'

const mocks = vi.hoisted(() => ({
    setSelected: vi.fn(),
    createCalendar: vi.fn(),
    dispatchChangeEvent: vi.fn(),
    formatDate: vi.fn((date: Date, pattern: string) => {
        if (pattern === 'HH:mm:ss') return '10:11:12'
        if (pattern === 'HH:mm') return '10:11'
        return `formatted-${date.getHours()}`
    }),
    parseDate: vi.fn((value: string) => {
        if (value === '') return null
        if (value === 'invalid') throw new Error('invalid date')
        if (value === 'null') return null
        return new Date(2026, 11, 11, 10, 11, 12)
    })
}))

vi.mock('../adapters/vanilla-calendar.ts', () => ({
    createCalendar: mocks.createCalendar
}))
vi.mock('../adapters/date-fns.ts', () => ({
    formatDate: mocks.formatDate,
    parseDate: mocks.parseDate
}))
vi.mock('../helpers/events.ts', () => ({
    dispatchChangeEvent: mocks.dispatchChangeEvent
}))

import Datetime from './form-datetime.ts'

function load(html: string, target: Document | HTMLElement = document) {
    document.body.innerHTML = html
    new Datetime().load(target)

    return document.querySelector<HTMLInputElement>('input')!
}

function calendarOptions(call = 0): CalendarOptions {
    return mocks.createCalendar.mock.calls[call][1] as CalendarOptions
}

describe('form datetime', () => {
    beforeEach(() => {
        document.body.innerHTML = ''
        mocks.createCalendar.mockClear()
        mocks.createCalendar.mockReturnValue({ setSelected: mocks.setSelected })
        mocks.setSelected.mockClear()
        mocks.dispatchChangeEvent.mockClear()
        mocks.formatDate.mockClear()
        mocks.parseDate.mockClear()
    })

    it.each([
        ['false', 'single'],
        ['true', 'multiple']
    ] as const)('uses multidate mode for %s', (multidate, mode) => {
        load(`<input class="datepicker" data-multidate="${multidate}">`)

        expect(mocks.createCalendar).toHaveBeenCalledOnce()
        expect(calendarOptions().mode).toBe(mode)
        expect(calendarOptions().selected).toEqual([])
        expect(calendarOptions().time).toBeUndefined()
    })

    it('loads a range and only initializes each input once', () => {
        const datetime = new Datetime()
        document.body.innerHTML = '<input class="ems_daterangepicker" value="start - end">'

        datetime.load(document)
        datetime.load(document)

        expect(mocks.createCalendar).toHaveBeenCalledOnce()
        expect(calendarOptions()).toMatchObject({ mode: 'range' })
        expect(calendarOptions().selected).toHaveLength(2)
    })

    it('searches only inside the supplied target and supports datetime defaults', () => {
        document.body.innerHTML = `
            <div id="target"><input class="datetime-picker"></div>
            <input class="datepicker">
        `

        new Datetime().load(document.querySelector<HTMLElement>('#target')!)

        expect(mocks.createCalendar).toHaveBeenCalledOnce()
        expect(calendarOptions().time).toEqual({
            withSeconds: false,
            step: 60,
            min: undefined,
            max: undefined,
            labels: ['Start time', 'End time']
        })
    })

    it('maps all date attributes from the current names', () => {
        load(`
            <input
                class="datepicker"
                data-week-start="0"
                data-date-format="yyyy-MM-dd words"
                data-date-days-of-week-disabled="[0, 6, 7, -1, null, , 2]"
                data-date-days-of-week-highlighted="[1, 3]"
                data-date-today-highlight="true"
                data-date-disabled-hours='[0,1,2,22,23]'
                data-minute-step='"15"'
                data-date-locale="nl-BE"
            >
        `)

        expect(calendarOptions()).toMatchObject({
            firstWeekday: 0,
            disabledWeekdays: [0, 6, 2],
            highlightedWeekdays: [1, 3],
            highlightToday: true,
            locale: 'nl-BE'
        })
        expect(mocks.parseDate).not.toHaveBeenCalled()
    })

    it('maps legacy weekday attributes and a disabled today highlight', () => {
        load(`
            <input
                class="datepicker"
                data-days-of-week-disabled="[2]"
                data-days-of-week-highlighted="[4]"
                data-today-highlight="false"
            >
        `)

        expect(calendarOptions()).toMatchObject({
            disabledWeekdays: [2],
            highlightedWeekdays: [4],
            highlightToday: false
        })
    })

    it.each([
        ['true', ':ss', 'h:mm:ss a'],
        ['false', '', 'H:mm']
    ])('configures meridian %s with seconds data %s', (showMeridian, seconds, expected) => {
        load(
            `<input class="datetime-picker" data-show-meridian="${showMeridian}" data-show-seconds="${seconds}">`
        )

        expect(calendarOptions().time?.withSeconds).toBe(seconds !== '')
        expect(mocks.formatDate.mock.calls).toEqual([])
        calendarOptions().onChange([new Date(2026, 11, 11, 10)])
        expect(mocks.formatDate).toHaveBeenLastCalledWith(expect.any(Date), expected)
    })

    it('applies every display option', () => {
        load(`
            <input
                class="datetime-picker"
                data-date-format="DD/MM/YYYY"
                data-display-option='{"locale":{"firstDay":2,"format":"YYYY-MM-DD HH:mm:ss"},"timePicker":true,"showWeekNumbers":true,"timePickerIncrement":5}'
            >
        `)

        expect(calendarOptions()).toMatchObject({
            firstWeekday: 2,
            weekNumbers: true,
            time: {
                withSeconds: true,
                step: 1
            }
        })
    })

    it('supports partial display options', () => {
        load('<input class="datepicker" data-display-option="{}">')

        expect(calendarOptions()).toMatchObject({
            firstWeekday: 1,
            weekNumbers: false,
            time: undefined
        })
    })

    it('normalizes moment and datepicker formats while quoting unknown words', () => {
        load('<input class="datepicker" data-date-format="yyyy-MM-dd unknown">')
        load('<input class="datetime-picker" data-date-format="YYYY-MM-DD T custom">')

        calendarOptions(0).onChange([new Date()])
        calendarOptions(1).onChange([new Date()])

        expect(mocks.formatDate).toHaveBeenNthCalledWith(
            1,
            expect.any(Date),
            "yyyy-MMMM-dd 'unknown'"
        )
        expect(mocks.formatDate).toHaveBeenNthCalledWith(
            2,
            expect.any(Date),
            "yyyy-MM-dd a 'custom'"
        )
    })

    it('uses allowed hour bounds and custom time labels', () => {
        load(`
            <input
                class="datetime-picker"
                data-date-disabled-hours="[0,1,2,20,21,22,23]"
                data-time-start-label="From"
                data-time-end-label="Until"
            >
        `)

        expect(calendarOptions().time).toEqual({
            withSeconds: false,
            step: 60,
            min: '03:00',
            max: '19:59',
            labels: ['From', 'Until']
        })
    })

    it('ignores a fully disabled hours configuration and default time bounds', () => {
        const hours = JSON.stringify(Array.from({ length: 24 }, (_, hour) => hour))
        load(`<input class="datetime-picker" data-date-disabled-hours='${hours}'>`)

        expect(calendarOptions().time?.min).toBeUndefined()
        expect(calendarOptions().time?.max).toBeUndefined()
    })

    it('updates a changed calendar value and dispatches the change event', () => {
        const input = load('<input class="datepicker" value="old">')

        calendarOptions().onChange([new Date(2026, 11, 11, 10)])

        expect(input.value).toBe('formatted-10')
        expect(mocks.dispatchChangeEvent).toHaveBeenCalledWith(input)
    })

    it('does not update or notify for an unchanged calendar value', () => {
        const input = load('<input class="datepicker">')
        mocks.formatDate.mockReturnValueOnce(input.value)

        calendarOptions().onChange([new Date()])

        expect(input.value).toBe('')
        expect(mocks.dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('synchronizes externally changed values with the calendar only once', () => {
        const input = load('<input class="datepicker" value="old">')

        input.dispatchEvent(new Event('change'))
        expect(mocks.setSelected).not.toHaveBeenCalled()

        input.value = '2026-12-14'
        input.dispatchEvent(new Event('change'))
        input.dispatchEvent(new Event('change'))

        expect(mocks.setSelected).toHaveBeenCalledOnce()
        expect(mocks.setSelected).toHaveBeenCalledWith([new Date(2026, 11, 11, 10, 11, 12)])
    })

    it('does not notify when calendar updates are ignored', () => {
        const input = load('<input class="datepicker ignore-ems-update">')

        calendarOptions().onChange([new Date(2026, 11, 11)])

        expect(input.value).toBe('formatted-0')
        expect(mocks.dispatchChangeEvent).not.toHaveBeenCalled()
    })

    it('creates a native time input with the current value and attributes', () => {
        const input = load(`
            <input
                id="time"
                class="timepicker custom"
                value="10:11"
                disabled
                required
                data-minute-step="5"
            >
        `)
        const native = document.querySelector<HTMLInputElement>('input[type="time"]')!

        expect(input.type).toBe('hidden')
        expect(input.id).toBe('')
        expect(native).toMatchObject({
            id: 'time',
            step: '300',
            value: '10:11',
            disabled: true,
            required: true,
            className: 'custom'
        })
    })

    it('creates an empty native time input without an id and preserves seconds', () => {
        load(
            '<input class="timepicker" value="10:11:12" data-show-meridian="false" data-show-seconds="true">'
        )
        const native = document.querySelector<HTMLInputElement>('input[type="time"]')!

        expect(native.id).toBe('')
        expect(native.step).toBe('1')
        expect(native.value).toBe('10:11:12')
    })

    it.each([
        ['10:11:12', '10:11'],
        ['invalid', '']
    ])('updates a native time value %s', (value, expected) => {
        const input = load('<input class="timepicker">')
        const native = document.querySelector<HTMLInputElement>('input[type="time"]')!
        native.value = value

        native.dispatchEvent(new Event('change'))

        expect(input.value).toBe(expected)
        expect(mocks.dispatchChangeEvent).toHaveBeenCalledWith(input)
    })

    it('filters invalid parsed calendar values', () => {
        load('<input class="datepicker" value="null,invalid,valid">')

        expect(calendarOptions().selected).toHaveLength(1)
    })
})
