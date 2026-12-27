import { Calendar } from 'fullcalendar'
import type {
    CalendarOptions,
    EventChangeInfo,
    EventInput,
    EventSourceFuncInfo
} from 'fullcalendar'
import dayGridPlugin from 'fullcalendar/daygrid'
import timeGridPlugin from 'fullcalendar/timegrid'
import interactionPlugin from 'fullcalendar/interaction'
import allLocales from 'fullcalendar/locales-all'
import classicThemePlugin from 'fullcalendar/themes/classic'

import 'fullcalendar/skeleton.css'
import 'fullcalendar/themes/classic/theme.css'
import '@css/core/adapters/_fullcalendar.scss'

export interface CalendarEventInput {
    id: string
    title: string
    url?: string
    start: string | null
    end: string | null
    allDay: boolean
    color?: string
    contrastColor?: string
}

export interface CalendarEventChange {
    id: string
    start: Date
    end: Date | null
    allDay: boolean
    revert(): void
}

export interface EventCalendarOptions {
    firstDay?: number
    weekends?: boolean
    locale?: string
    slotDuration?: string
    fetchEvents(start: Date, end: Date): Promise<CalendarEventInput[]>
    onEventChange(change: CalendarEventChange): void
}

export interface EventCalendarHandle {
    refetch(): void
}

export function createEventCalendar(
    element: HTMLElement,
    options: EventCalendarOptions
): EventCalendarHandle {
    const onChange = ({ event, revert }: EventChangeInfo): void => {
        if (!event.start) {
            revert()
            return
        }
        options.onEventChange({
            id: event.id,
            start: event.start,
            end: event.end,
            allDay: event.allDay,
            revert
        })
    }

    const calendarOptions: CalendarOptions = {
        plugins: [classicThemePlugin, dayGridPlugin, timeGridPlugin, interactionPlugin],
        locales: allLocales,
        initialView: 'dayGridMonth',
        headerToolbar: {
            start: 'prev,next today',
            center: 'title',
            end: 'dayGridMonth,timeGridWeek,timeGridDay'
        },
        height: 'auto',
        editable: true,
        nowIndicator: true,
        firstDay: options.firstDay ?? 1,
        weekends: options.weekends ?? true,
        events: (info: EventSourceFuncInfo) =>
            options.fetchEvents(info.start, info.end) as Promise<EventInput[]>,
        eventDrop: onChange,
        eventResize: onChange
    }
    if (options.locale) {
        calendarOptions.locale = options.locale
    }
    if (options.slotDuration) {
        calendarOptions.slotDuration = options.slotDuration
    }

    const calendar = new Calendar(element, calendarOptions)
    calendar.render()

    return {
        refetch: () => calendar.refetchEvents()
    }
}
