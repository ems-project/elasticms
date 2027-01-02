import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ViewCalendar from './view-calendar.ts'
import { postRequest } from '../helpers/request.ts'
import { createEventCalendar } from '../adapters/fullcalendar.ts'
import type { CalendarEventChange, EventCalendarOptions } from '../adapters/fullcalendar.ts'
import { formatDate } from '../adapters/date-fns.ts'

vi.mock('../helpers/request.ts', () => ({ postRequest: vi.fn() }))

const { refetch } = vi.hoisted(() => ({ refetch: vi.fn() }))

vi.mock('../adapters/fullcalendar.ts', () => ({
    createEventCalendar: vi.fn(() => ({ refetch }))
}))

const ISO_PATTERN = "yyyy-MM-dd'T'HH:mm:ssxxx"
const CALENDAR = `
    <div id="calendar"
         data-search-calendar-url="/calendar/search/1.json"
         data-replan-calendar-url="/calendar/replan/1.json"
         data-calendar-first-day="1"
         data-calendar-weekends="1"
         data-calendar-locale="fr"
         data-calendar-slot-duration="00:15:00"></div>
`
const SEARCH_FORM = `
    <form name="search_form">
        <input name="search_form[filters][0][pattern]" value="news">
        <input type="file" name="upload">
        <button type="submit">Apply</button>
    </form>
`

function iso(date: Date): string {
    return formatDate(date, ISO_PATTERN)
}

function calendarOptions(): EventCalendarOptions {
    return vi.mocked(createEventCalendar).mock.calls[0][1]
}

function jsonResponse(body: unknown, ok = true, status = 200): Response {
    return { ok, status, json: () => Promise.resolve(body) } as Response
}

function change(overrides: Partial<CalendarEventChange> = {}): CalendarEventChange {
    return {
        id: 'ouuid',
        start: new Date(2026, 11, 2, 10, 30),
        end: new Date(2026, 11, 2, 12, 0),
        allDay: false,
        revert: vi.fn(),
        ...overrides
    }
}

describe('ViewCalendar', () => {
    let fetchMock: ReturnType<typeof vi.fn>

    beforeEach(() => {
        fetchMock = vi.fn().mockResolvedValue(jsonResponse({ events: [] }))
        vi.stubGlobal('fetch', fetchMock)
        vi.mocked(postRequest).mockResolvedValue({ success: true })
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    it('does not create a calendar without calendar elements', async () => {
        await new ViewCalendar().load(document)

        expect(createEventCalendar).not.toHaveBeenCalled()
    })

    it('creates the calendar once with the view options', async () => {
        document.body.innerHTML = CALENDAR
        const module = new ViewCalendar()

        await module.load(document)
        await module.load(document)

        expect(createEventCalendar).toHaveBeenCalledOnce()
        expect(createEventCalendar).toHaveBeenCalledWith(
            document.getElementById('calendar'),
            expect.objectContaining({
                firstDay: 1,
                weekends: true,
                locale: 'fr',
                slotDuration: '00:15:00'
            })
        )
        expect(document.getElementById('calendar')?.dataset.calendarViewInitialized).toBe('true')
    })

    it('falls back to defaults for missing view options', async () => {
        document.body.innerHTML = '<div data-search-calendar-url="/search"></div>'

        await new ViewCalendar().load(document)

        expect(calendarOptions()).toMatchObject({
            firstDay: 0,
            weekends: false,
            locale: undefined,
            slotDuration: undefined
        })
    })

    it('refetches the events when the search form is submitted', async () => {
        document.body.innerHTML = SEARCH_FORM + CALENDAR
        await new ViewCalendar().load(document)
        const event = new Event('submit', { cancelable: true })

        document.querySelector('form')?.dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(refetch).toHaveBeenCalledOnce()
    })

    it('searches with the form filters and the visible range', async () => {
        document.body.innerHTML = SEARCH_FORM + CALENDAR
        await new ViewCalendar().load(document)
        const start = new Date(2026, 10, 30)
        const end = new Date(2027, 0, 11)

        await calendarOptions().fetchEvents(start, end)

        const [url, init] = fetchMock.mock.calls[0]
        const [path, query] = (url as string).split('?')
        const params = new URLSearchParams(query)
        expect(path).toBe('/calendar/search/1.json')
        expect(init).toEqual({ headers: { Accept: 'application/json' } })
        expect(params.get('search_form[filters][0][pattern]')).toBe('news')
        expect(params.has('upload')).toBe(false)
        expect(params.get('from')).toBe(iso(start))
        expect(params.get('to')).toBe(iso(end))
    })

    it('searches with only the range without search form', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        const start = new Date(2026, 10, 30)
        const end = new Date(2027, 0, 11)

        await calendarOptions().fetchEvents(start, end)

        const query = (fetchMock.mock.calls[0][0] as string).split('?')[1]
        expect([...new URLSearchParams(query).keys()]).toEqual(['from', 'to'])
    })

    it('maps the found events to calendar events', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        fetchMock.mockResolvedValue(
            jsonResponse({
                events: [
                    {
                        id: 'timed',
                        title: 'Timed',
                        url: '/data/revisions/news:timed',
                        start: '2026-12-02T10:30:00+01:00',
                        end: '2026-12-02T12:00:00+01:00',
                        allDay: false,
                        backgroundColor: '#ff0000',
                        textColor: '#ffffff'
                    },
                    {
                        id: 'all-day',
                        title: 'All day',
                        url: '/data/revisions/news:all-day',
                        start: '2026-12-01T00:00:00',
                        end: '2026-12-03T23:59:00',
                        allDay: true
                    },
                    {
                        id: 'no-end',
                        title: 'No end',
                        url: '/data/revisions/news:no-end',
                        start: '2026-12-05T00:00:00',
                        end: null,
                        allDay: true
                    }
                ]
            })
        )

        const events = await calendarOptions().fetchEvents(new Date(), new Date())

        expect(events).toEqual([
            {
                id: 'timed',
                title: 'Timed',
                url: '/data/revisions/news:timed',
                start: '2026-12-02T10:30:00+01:00',
                end: '2026-12-02T12:00:00+01:00',
                allDay: false,
                color: '#ff0000',
                contrastColor: '#ffffff'
            },
            {
                id: 'all-day',
                title: 'All day',
                url: '/data/revisions/news:all-day',
                start: '2026-12-01T00:00:00',
                end: iso(new Date(2026, 11, 4)),
                allDay: true
            },
            {
                id: 'no-end',
                title: 'No end',
                url: '/data/revisions/news:no-end',
                start: '2026-12-05T00:00:00',
                end: null,
                allDay: true
            }
        ])
    })

    it('returns no events when the response has none', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        fetchMock.mockResolvedValue(jsonResponse({ success: true }))

        await expect(calendarOptions().fetchEvents(new Date(), new Date())).resolves.toEqual([])
    })

    it('rejects when the search request fails', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        fetchMock.mockResolvedValue(jsonResponse({}, false, 500))

        await expect(calendarOptions().fetchEvents(new Date(), new Date())).rejects.toThrow(
            'Calendar search failed with status 500'
        )
    })

    it('replans a timed event', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        const timed = change()

        calendarOptions().onEventChange(timed)

        expect(postRequest).toHaveBeenCalledWith('/calendar/replan/1.json', {
            ouuid: 'ouuid',
            start: iso(timed.start),
            end: iso(timed.end as Date)
        })
    })

    it('replans an all-day event until the end of its last day', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)

        calendarOptions().onEventChange(
            change({
                start: new Date(2026, 11, 2),
                end: new Date(2026, 11, 5),
                allDay: true
            })
        )

        expect(postRequest).toHaveBeenCalledWith('/calendar/replan/1.json', {
            ouuid: 'ouuid',
            start: iso(new Date(2026, 11, 2)),
            end: iso(new Date(2026, 11, 4, 23, 59))
        })
    })

    it('replans an event without end', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        const withoutEnd = change({ end: null })

        calendarOptions().onEventChange(withoutEnd)

        expect(postRequest).toHaveBeenCalledWith('/calendar/replan/1.json', {
            ouuid: 'ouuid',
            start: iso(withoutEnd.start)
        })
    })

    it('reverts the change when replanning fails', async () => {
        document.body.innerHTML = CALENDAR
        await new ViewCalendar().load(document)
        const saved = change()
        const failed = change()

        calendarOptions().onEventChange(saved)
        vi.mocked(postRequest).mockResolvedValue({ success: false })
        calendarOptions().onEventChange(failed)

        await vi.waitFor(() => expect(failed.revert).toHaveBeenCalledOnce())
        expect(saved.revert).not.toHaveBeenCalled()
    })
})
