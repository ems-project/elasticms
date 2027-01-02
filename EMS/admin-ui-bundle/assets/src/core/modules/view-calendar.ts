import type { EmsModule } from '../types/ems-module.ts'
import { postRequest } from '../helpers/request.ts'
import type {
    CalendarEventChange,
    CalendarEventInput,
    EventCalendarHandle,
    createEventCalendar
} from '../adapters/fullcalendar.ts'
import { formatDate } from '../adapters/date-fns.ts'

const SELECTOR = '[data-search-calendar-url]'
const SEARCH_FORM_SELECTOR = 'form[name=search_form]'
const ISO_PATTERN = "yyyy-MM-dd'T'HH:mm:ssxxx"
const ALL_DAY_END_OFFSET = 60_000

interface CalendarEvent {
    id: string
    title: string
    url: string
    start: string | null
    end: string | null
    allDay: boolean
    backgroundColor?: string
    textColor?: string
}

interface SearchResponse {
    events?: CalendarEvent[]
}

class CalendarView {
    private readonly searchUrl: string
    private readonly replanUrl: string
    private readonly form: HTMLFormElement | null
    private readonly calendar: EventCalendarHandle

    constructor(element: HTMLElement, createCalendar: typeof createEventCalendar) {
        const { dataset } = element

        this.searchUrl = dataset.searchCalendarUrl as string
        this.replanUrl = dataset.replanCalendarUrl as string
        this.form = document.querySelector<HTMLFormElement>(SEARCH_FORM_SELECTOR)
        this.form?.addEventListener('submit', (event) => {
            event.preventDefault()
            this.calendar.refetch()
        })

        this.calendar = createCalendar(element, {
            firstDay: Number.parseInt(dataset.calendarFirstDay ?? '') || 0,
            weekends: Boolean(dataset.calendarWeekends),
            locale: dataset.calendarLocale || undefined,
            slotDuration: dataset.calendarSlotDuration || undefined,
            fetchEvents: (start, end) => this.fetchEvents(start, end),
            onEventChange: (change) => void this.replan(change)
        })
    }

    private async fetchEvents(start: Date, end: Date): Promise<CalendarEventInput[]> {
        const params = new URLSearchParams()
        if (this.form) {
            new FormData(this.form).forEach((value, key) => {
                if (typeof value === 'string') {
                    params.append(key, value)
                }
            })
        }
        params.set('from', formatDate(start, ISO_PATTERN))
        params.set('to', formatDate(end, ISO_PATTERN))

        const response = await fetch(`${this.searchUrl}?${params.toString()}`, {
            headers: { Accept: 'application/json' }
        })
        if (!response.ok) {
            throw new Error(`Calendar search failed with status ${response.status}`)
        }
        const data = (await response.json()) as SearchResponse

        return (data.events ?? []).map((event) => this.toInput(event))
    }

    private toInput(event: CalendarEvent): CalendarEventInput {
        const input: CalendarEventInput = {
            id: event.id,
            title: event.title,
            url: event.url,
            start: event.start,
            end: event.allDay && event.end ? this.nextMidnight(event.end) : event.end,
            allDay: event.allDay
        }
        if (event.backgroundColor) {
            input.color = event.backgroundColor
        }
        if (event.textColor) {
            input.contrastColor = event.textColor
        }

        return input
    }

    private async replan(change: CalendarEventChange): Promise<void> {
        const data: Record<string, string> = {
            ouuid: change.id,
            start: formatDate(change.start, ISO_PATTERN)
        }
        if (change.end) {
            const end = change.allDay
                ? new Date(change.end.getTime() - ALL_DAY_END_OFFSET)
                : change.end
            data.end = formatDate(end, ISO_PATTERN)
        }

        const { success } = await postRequest(this.replanUrl, data)
        if (!success) {
            change.revert()
        }
    }

    private nextMidnight(value: string): string {
        const date = new Date(value)
        date.setHours(24, 0, 0, 0)

        return formatDate(date, ISO_PATTERN)
    }
}

export default class ViewCalendar implements EmsModule {
    async load(target: Document | HTMLElement): Promise<void> {
        const elements = target.querySelectorAll<HTMLElement>(SELECTOR)
        if (elements.length === 0) return

        const { createEventCalendar } = await import('../adapters/fullcalendar.ts')

        for (const element of elements) {
            if (element.dataset.calendarViewInitialized) continue
            element.dataset.calendarViewInitialized = 'true'

            new CalendarView(element, createEventCalendar)
        }
    }
}
