import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarOptions, EventChangeInfo, EventSourceFuncInfo } from 'fullcalendar'

const mocks = vi.hoisted(() => ({
    render: vi.fn(),
    refetchEvents: vi.fn(),
    calls: [] as { element: HTMLElement; options: CalendarOptions }[]
}))

vi.mock('fullcalendar', () => ({
    Calendar: class {
        constructor(element: HTMLElement, options: CalendarOptions) {
            mocks.calls.push({ element, options })
        }
        render = mocks.render
        refetchEvents = mocks.refetchEvents
    }
}))
vi.mock('fullcalendar/daygrid', () => ({ default: { name: 'daygrid' } }))
vi.mock('fullcalendar/timegrid', () => ({ default: { name: 'timegrid' } }))
vi.mock('fullcalendar/interaction', () => ({ default: { name: 'interaction' } }))
vi.mock('fullcalendar/locales-all', () => ({ default: [{ code: 'fr' }] }))
vi.mock('fullcalendar/themes/classic', () => ({ default: { name: 'classic' } }))

import { createEventCalendar } from './fullcalendar.ts'
import type { EventCalendarOptions } from './fullcalendar.ts'

function setup(options: Partial<EventCalendarOptions> = {}) {
    const element = document.createElement('div')
    const fetchEvents = vi.fn().mockResolvedValue([])
    const onEventChange = vi.fn()
    const handle = createEventCalendar(element, { fetchEvents, onEventChange, ...options })
    const { options: calendarOptions } = mocks.calls[mocks.calls.length - 1]

    return { element, fetchEvents, onEventChange, calendarOptions, handle }
}

function changeInfo(event: Partial<EventChangeInfo['event']>): EventChangeInfo {
    return { event, revert: vi.fn() } as unknown as EventChangeInfo
}

describe('createEventCalendar', () => {
    beforeEach(() => {
        mocks.calls = []
        vi.clearAllMocks()
    })

    it('renders a calendar with month, week and day views', () => {
        const { element, calendarOptions } = setup()

        expect(mocks.calls[0].element).toBe(element)
        expect(mocks.render).toHaveBeenCalledOnce()
        expect(calendarOptions).toMatchObject({
            plugins: [
                { name: 'classic' },
                { name: 'daygrid' },
                { name: 'timegrid' },
                { name: 'interaction' }
            ],
            locales: [{ code: 'fr' }],
            initialView: 'dayGridMonth',
            headerToolbar: {
                start: 'prev,next today',
                center: 'title',
                end: 'dayGridMonth,timeGridWeek,timeGridDay'
            },
            height: 'auto',
            editable: true,
            nowIndicator: true,
            firstDay: 1,
            weekends: true
        })
        expect(calendarOptions).not.toHaveProperty('locale')
        expect(calendarOptions).not.toHaveProperty('slotDuration')
    })

    it('applies the view options', () => {
        const { calendarOptions } = setup({
            firstDay: 0,
            weekends: false,
            locale: 'fr',
            slotDuration: '00:15:00'
        })

        expect(calendarOptions).toMatchObject({
            firstDay: 0,
            weekends: false,
            locale: 'fr',
            slotDuration: '00:15:00'
        })
    })

    it('fetches the events of the visible range', async () => {
        const events = [{ id: '1', title: 'Event', start: null, end: null, allDay: true }]
        const { calendarOptions, fetchEvents } = setup()
        fetchEvents.mockResolvedValue(events)
        const start = new Date(2026, 11, 1)
        const end = new Date(2026, 11, 31)

        const source = calendarOptions.events as (info: EventSourceFuncInfo) => Promise<unknown>
        const result = await source({ start, end } as EventSourceFuncInfo)

        expect(fetchEvents).toHaveBeenCalledWith(start, end)
        expect(result).toBe(events)
    })

    it.each(['eventDrop', 'eventResize'] as const)('reports a %s change', (option) => {
        const { calendarOptions, onEventChange } = setup()
        const start = new Date(2026, 11, 2)
        const end = new Date(2026, 11, 3)
        const info = changeInfo({ id: 'ouuid', start, end, allDay: false })

        ;(calendarOptions[option] as (info: EventChangeInfo) => void)(info)

        expect(onEventChange).toHaveBeenCalledWith({
            id: 'ouuid',
            start,
            end,
            allDay: false,
            revert: info.revert
        })
        expect(info.revert).not.toHaveBeenCalled()
    })

    it('reverts a change without start date', () => {
        const { calendarOptions, onEventChange } = setup()
        const info = changeInfo({ id: 'ouuid', start: null })

        ;(calendarOptions.eventDrop as (info: EventChangeInfo) => void)(info)

        expect(info.revert).toHaveBeenCalledOnce()
        expect(onEventChange).not.toHaveBeenCalled()
    })

    it('refetches the events', () => {
        const { handle } = setup()

        handle.refetch()

        expect(mocks.refetchEvents).toHaveBeenCalledOnce()
    })
})
