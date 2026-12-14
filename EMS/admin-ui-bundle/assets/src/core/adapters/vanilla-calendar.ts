import { Calendar, months, time, weeks } from 'vanilla-calendar-pro'
import type { Options } from 'vanilla-calendar-pro'

export type HourCycle = 12 | 24
export type DateSelectionMode = 'single' | 'multiple' | 'range'

export interface CalendarOptions {
    mode: DateSelectionMode
    hourCycle?: HourCycle
    firstWeekday?: number
    disabledWeekdays?: number[]
    highlightedWeekdays?: number[]
    highlightToday?: boolean
    minHour?: number
    maxHour?: number
    minuteStep?: number
    weekNumbers?: boolean
    locale?: string
    selected?: Date[]
    onChange(dates: Date[]): void
}

const SELECTION_MODES: Record<DateSelectionMode, Options['selectionDatesMode']> = {
    single: 'single',
    multiple: 'multiple',
    range: 'multiple-ranged'
}

export function createCalendar(input: HTMLInputElement, options: CalendarOptions): void {
    const calendar = new Calendar(input, {
        ...toCalendarOptions(options),
        onChangeToInput: (self) => {
            const { selectedDates, selectedHours, selectedMinutes, selectedKeeping } = self.context
            const dates = [...selectedDates].sort()
            if (options.mode === 'range' && dates.length === 1) {
                return
            }
            const picked =
                options.mode === 'range' && dates.length > 1
                    ? [dates[0], dates[dates.length - 1]]
                    : dates

            options.onChange(
                picked.map((iso) => {
                    const date = fromIso(iso)
                    if (options.hourCycle) {
                        date.setHours(
                            to24Hour(Number(selectedHours), selectedKeeping),
                            Number(selectedMinutes)
                        )
                    }
                    return date
                })
            )
        }
    })
    calendar.init()
}

function toCalendarOptions(options: CalendarOptions): Options {
    const result: Options = {
        inputMode: true,
        enableJumpToSelectedDate: true,
        extensions: [months, time, weeks],
        selectedTheme: 'system',
        themeAttrDetect: 'html[data-bs-theme]',
        selectedWeekends: (options.highlightedWeekdays ?? []) as Options['selectedWeekends'],
        selectionDatesMode: SELECTION_MODES[options.mode],
        firstWeekday: (options.firstWeekday ?? 1) as Options['firstWeekday'],
        timeStepMinute: options.minuteStep ?? 1
    }

    if (!options.highlightToday) {
        result.onCreateDateEls = (_, dateEl) => {
            dateEl.removeAttribute('data-vc-date-today')
        }
    }
    if (options.mode === 'range') {
        result.type = 'multiple'
        result.displayMonthsCount = 2
        result.monthsToSwitch = 1
    }
    if (options.hourCycle) {
        result.selectionTimeMode = options.hourCycle
    }
    if (options.disabledWeekdays) {
        result.disableWeekdays = options.disabledWeekdays as Options['disableWeekdays']
    }
    if (options.minHour !== undefined) {
        result.timeMinHour = options.minHour as Options['timeMinHour']
    }
    if (options.maxHour !== undefined) {
        result.timeMaxHour = options.maxHour as Options['timeMaxHour']
    }
    if (options.weekNumbers) {
        result.enableWeekNumbers = true
    }
    if (options.locale) {
        result.locale = options.locale
    }
    if (options.selected?.length) {
        Object.assign(result, toSelection(options.selected, options))
    }

    return result
}

function toSelection(selected: Date[], options: CalendarOptions): Partial<Options> {
    const isoDates = selected.map(toIso)
    const selection: Partial<Options> = {
        selectedDates:
            options.mode === 'range' && isoDates.length > 1
                ? [`${isoDates[0]}:${isoDates[isoDates.length - 1]}` as const]
                : isoDates
    }

    if (options.hourCycle) {
        selection.selectedTime = toTime(selected[0], options.hourCycle)
    }

    return selection
}

function to24Hour(hours: number, keeping: 'AM' | 'PM' | null): number {
    if (keeping === 'PM') {
        return (hours % 12) + 12
    }
    if (keeping === 'AM') {
        return hours % 12
    }

    return hours
}

function toTime(date: Date, hourCycle: HourCycle): string {
    const minutes = pad(date.getMinutes())
    if (hourCycle === 24) {
        return `${pad(date.getHours())}:${minutes}`
    }
    const hours = date.getHours() % 12 || 12

    return `${pad(hours)}:${minutes} ${date.getHours() < 12 ? 'AM' : 'PM'}`
}

function toIso(date: Date): `${number}-${number}-${number}` {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` as `${number}-${number}-${number}`
}

function fromIso(iso: string): Date {
    const [year, month, day] = iso.split('-').map(Number)

    return new Date(year, month - 1, day)
}

function pad(value: number): string {
    return String(value).padStart(2, '0')
}
