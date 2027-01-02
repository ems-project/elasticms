import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Options } from 'vanilla-calendar-pro'

const mocks = vi.hoisted(() => ({
    init: vi.fn(),
    set: vi.fn(),
    calls: [] as { input: HTMLInputElement; options: Options }[],
    mutations: [] as MutationCallback[]
}))

vi.mock('vanilla-calendar-pro', () => ({
    months: { name: 'months' },
    weeks: { name: 'weeks' },
    Calendar: class {
        constructor(input: HTMLInputElement, options: Options) {
            mocks.calls.push({ input, options })
        }
        init = mocks.init
        set = mocks.set
    }
}))

vi.stubGlobal(
    'MutationObserver',
    class {
        constructor(callback: MutationCallback) {
            mocks.mutations.push(callback)
        }
        observe = vi.fn()
    }
)

import { createCalendar } from './vanilla-calendar.ts'
import type { CalendarOptions, TimeOptions } from './vanilla-calendar.ts'

function setup(options: Partial<CalendarOptions> = {}) {
    const input = document.createElement('input')
    const mainElement = document.createElement('div')
    const onChange = vi.fn()
    const handle = createCalendar(input, { mode: 'single', onChange, ...options })
    const { options: calendarOptions } = mocks.calls[mocks.calls.length - 1]
    const init = () => calendarOptions.onInit?.({ context: { mainElement } } as never)
    const change = (selectedDates: string[]) =>
        calendarOptions.onChangeToInput?.(
            { context: { selectedDates } } as never,
            new Event('change') as never
        )

    return { input, mainElement, onChange, calendarOptions, init, change, handle }
}

function timeOptions(overrides: Partial<TimeOptions> = {}): TimeOptions {
    return {
        withSeconds: false,
        step: 300,
        labels: ['Start time', 'End time'],
        ...overrides
    }
}

describe('vanilla-calendar adapter', () => {
    beforeEach(() => {
        mocks.calls.length = 0
        mocks.mutations.length = 0
        mocks.init.mockClear()
        mocks.set.mockClear()
    })

    it('creates and initialises a calendar with defaults', () => {
        const { input, calendarOptions, init } = setup()
        const today = document.createElement('span')
        today.setAttribute('data-vc-date-today', '')

        calendarOptions.onCreateDateEls?.({} as never, today as never)

        expect(mocks.calls[0].input).toBe(input)
        expect(mocks.init).toHaveBeenCalledOnce()
        expect(calendarOptions).toMatchObject({
            inputMode: true,
            enableJumpToSelectedDate: true,
            selectedTheme: 'system',
            themeAttrDetect: 'html[data-bs-theme]',
            selectedWeekends: [],
            selectionDatesMode: 'single',
            firstWeekday: 1
        })
        expect(calendarOptions.selectedDates).toBeUndefined()
        expect(today.hasAttribute('data-vc-date-today')).toBe(false)
        init()
    })

    it('maps all optional settings', () => {
        const selected = [new Date(2026, 0, 5), new Date(2026, 11, 11)]
        const { calendarOptions } = setup({
            mode: 'multiple',
            firstWeekday: 0,
            disabledWeekdays: [0, 6],
            highlightedWeekdays: [1, 3],
            highlightToday: true,
            weekNumbers: true,
            locale: 'nl-BE',
            selected
        })

        expect(calendarOptions).toMatchObject({
            selectionDatesMode: 'multiple',
            firstWeekday: 0,
            selectedWeekends: [1, 3],
            disableWeekdays: [0, 6],
            enableWeekNumbers: true,
            locale: 'nl-BE',
            selectedDates: ['2026-01-05', '2026-12-11']
        })
        expect(calendarOptions.onCreateDateEls).toBeUndefined()
        expect(calendarOptions.type).toBeUndefined()
        expect(calendarOptions.displayMonthsCount).toBeUndefined()
        expect(calendarOptions.monthsToSwitch).toBeUndefined()
    })

    it('configures a range from its selected edges', () => {
        const { calendarOptions } = setup({
            mode: 'range',
            selected: [new Date(2026, 11, 11), new Date(2026, 11, 5), new Date(2026, 11, 20)]
        })

        expect(calendarOptions).toMatchObject({
            type: 'multiple',
            displayMonthsCount: 2,
            monthsToSwitch: 1,
            selectionDatesMode: 'multiple-ranged',
            selectedDates: ['2026-12-11:2026-12-20']
        })
    })

    it('keeps a single selected range date ungrouped', () => {
        const { calendarOptions } = setup({
            mode: 'range',
            selected: [new Date(2026, 11, 1)]
        })

        expect(calendarOptions.selectedDates).toEqual(['2026-12-01'])
    })

    it('reports sorted calendar dates without time', () => {
        const { onChange, change } = setup({ mode: 'multiple' })

        change(['2026-12-11', '2026-01-05'])

        expect(onChange).toHaveBeenCalledWith([new Date(2026, 0, 5), new Date(2026, 11, 11)])
    })

    it('reports an empty calendar selection', () => {
        const { onChange, change } = setup()

        change([])

        expect(onChange).toHaveBeenCalledWith([])
    })

    it('updates calendar dates through the returned handle', () => {
        const { handle } = setup()

        handle.setSelected([new Date(2026, 11, 13, 15, 30)])

        expect(mocks.set).toHaveBeenCalledWith({ selectedDates: ['2026-12-13'] })
    })

    it('reports only the edges of a range', () => {
        const { onChange, change } = setup({ mode: 'range' })

        change(['2026-12-03', '2026-12-01', '2026-12-02'])

        expect(onChange).toHaveBeenCalledWith([new Date(2026, 11, 1), new Date(2026, 11, 3)])
    })

    it('creates, configures and attaches one time input', () => {
        const { input, mainElement, init } = setup({
            selected: [new Date(2026, 11, 11, 15, 4)],
            time: timeOptions({ min: '08:00', max: '18:59' })
        })
        input.disabled = true
        init()
        const timeInput = mainElement.querySelector<HTMLInputElement>('input[type="time"]')!

        expect(timeInput.value).toBe('15:04')
        expect(timeInput.step).toBe('300')
        expect(timeInput.min).toBe('08:00')
        expect(timeInput.max).toBe('18:59')
        expect(timeInput.getAttribute('aria-label')).toBe('Start time')
        expect(timeInput.disabled).toBe(false)
    })

    it('copies disabled state and seconds into a time input and blurs on wheel', () => {
        const input = document.createElement('input')
        input.disabled = true
        const onChange = vi.fn()
        createCalendar(input, {
            mode: 'single',
            selected: [new Date(2026, 11, 11, 15, 4, 27)],
            time: timeOptions({ withSeconds: true, step: 1 }),
            onChange
        })
        const calendarOptions = mocks.calls[mocks.calls.length - 1].options
        const mainElement = document.createElement('div')
        calendarOptions.onInit?.({ context: { mainElement } } as never)
        const timeInput = mainElement.querySelector<HTMLInputElement>('input[type="time"]')!
        const blur = vi.spyOn(timeInput, 'blur')

        timeInput.dispatchEvent(new WheelEvent('wheel'))

        expect(timeInput.value).toBe('15:04:27')
        expect(timeInput.disabled).toBe(true)
        expect(blur).toHaveBeenCalledOnce()
    })

    it('uses an empty value when no date was preselected', () => {
        const { mainElement, init } = setup({ time: timeOptions() })

        init()

        expect(mainElement.querySelector<HTMLInputElement>('input[type="time"]')?.value).toBe('')
    })

    it('applies a changed time to the selected date', () => {
        const { mainElement, onChange, init, change } = setup({ time: timeOptions() })
        init()
        change(['2026-12-11'])
        const timeInput = mainElement.querySelector<HTMLInputElement>('input[type="time"]')!
        timeInput.value = '15:45:12'

        timeInput.dispatchEvent(new Event('change'))

        expect(onChange).toHaveBeenLastCalledWith([new Date(2026, 11, 11, 15, 45, 12)])
    })

    it('synchronizes time inputs and emits dates updated through the handle', () => {
        const { mainElement, onChange, init, handle } = setup({
            time: timeOptions({ withSeconds: true })
        })
        init()

        handle.setSelected([new Date(2026, 11, 14, 16, 17, 18)])
        const timeInput = mainElement.querySelector<HTMLInputElement>('input[type="time"]')!
        timeInput.dispatchEvent(new Event('change'))

        expect(timeInput.value).toBe('16:17:18')
        expect(mocks.set).toHaveBeenCalledWith({ selectedDates: ['2026-12-14'] })
        expect(onChange).toHaveBeenLastCalledWith([new Date(2026, 11, 14, 16, 17, 18)])
    })

    it('leaves range time inputs unchanged when the synchronized selection is empty', () => {
        const { mainElement, init, handle } = setup({
            mode: 'range',
            selected: [new Date(2026, 11, 1, 8, 15), new Date(2026, 11, 3, 17, 30)],
            time: timeOptions()
        })
        init()

        handle.setSelected([])

        expect(
            [...mainElement.querySelectorAll<HTMLInputElement>('input[type="time"]')].map(
                (input) => input.value
            )
        ).toEqual(['08:15', '17:30'])
        expect(mocks.set).toHaveBeenCalledWith({ selectedDates: [] })
    })

    it('applies separate times to range endpoints', () => {
        const { mainElement, onChange, init, change } = setup({
            mode: 'range',
            selected: [new Date(2026, 11, 1, 8, 15), new Date(2026, 11, 3, 17, 30)],
            time: timeOptions()
        })
        init()
        const [start, end] = [
            ...mainElement.querySelectorAll<HTMLInputElement>('input[type="time"]')
        ]
        change(['2026-12-01', '2026-12-02', '2026-12-03'])
        start.value = '09:20'
        end.value = '18:40'

        end.dispatchEvent(new Event('change'))

        expect(onChange).toHaveBeenLastCalledWith([
            new Date(2026, 11, 1, 9, 20),
            new Date(2026, 11, 3, 18, 40)
        ])
    })

    it('does not emit a range until both endpoints are selected', () => {
        const { mainElement, onChange, init, change } = setup({
            mode: 'range',
            time: timeOptions()
        })
        init()
        change(['2026-12-01'])

        expect(onChange).not.toHaveBeenCalled()

        mainElement
            .querySelector<HTMLInputElement>('input[type="time"]')!
            .dispatchEvent(new Event('change'))
        expect(onChange).not.toHaveBeenCalled()
    })

    it('reattaches the time container if the calendar removes it', () => {
        const { mainElement, init } = setup({ time: timeOptions() })
        init()
        const container = mainElement.firstElementChild!
        mainElement.removeChild(container)

        mocks.mutations[0]([], mocks.mutations[0] as never)

        expect(mainElement.firstElementChild).toBe(container)

        mocks.mutations[0]([], mocks.mutations[0] as never)
        expect(mainElement.childElementCount).toBe(1)
    })
})
