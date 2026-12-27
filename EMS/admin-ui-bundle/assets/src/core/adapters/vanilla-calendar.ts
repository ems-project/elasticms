import { Calendar, months, weeks } from 'vanilla-calendar-pro'
import type { Options } from 'vanilla-calendar-pro'

export type DateSelectionMode = 'single' | 'multiple' | 'range'

export interface TimeOptions {
    withSeconds: boolean
    step: number
    min?: string
    max?: string
    labels: [string, string]
}

export interface CalendarOptions {
    mode: DateSelectionMode
    firstWeekday?: number
    disabledWeekdays?: number[]
    highlightedWeekdays?: number[]
    highlightToday?: boolean
    weekNumbers?: boolean
    locale?: string
    selected?: Date[]
    time?: TimeOptions
    onChange(dates: Date[]): void
}

export interface CalendarHandle {
    setSelected(dates: Date[]): void
}

const SELECTION_MODES: Record<DateSelectionMode, Options['selectionDatesMode']> = {
    single: 'single',
    multiple: 'multiple',
    range: 'multiple-ranged'
}

export function createCalendar(input: HTMLInputElement, options: CalendarOptions): CalendarHandle {
    const selected = options.selected ?? []
    const timeInputs = options.time
        ? createTimeInputs(input, options.time, options.mode, selected)
        : []
    let dates = selected.map(startOfDay)

    const emit = (): void => {
        if (options.mode === 'range' && dates.length === 1) {
            return
        }
        options.onChange(
            dates.map((date, index) => applyTime(date, timeInputs, options.mode, index))
        )
    }

    timeInputs.forEach((timeInput) => timeInput.addEventListener('change', emit))

    const calendar = new Calendar(input, {
        ...toCalendarOptions(options),
        onInit: (self) => {
            if (timeInputs.length > 0) {
                attachTimeInputs(self.context.mainElement, timeInputs)
            }
        },
        onChangeToInput: (self) => {
            const sorted = [...self.context.selectedDates].sort()
            const picked =
                options.mode === 'range' && sorted.length > 1
                    ? [sorted[0], sorted[sorted.length - 1]]
                    : sorted

            dates = picked.map(fromIso)
            emit()
        }
    })
    calendar.init()

    return {
        setSelected: (next) => {
            dates = next.map(startOfDay)
            if (options.time) {
                syncTimeInputs(timeInputs, next, options.mode, options.time.withSeconds)
            }
            calendar.set({ selectedDates: toSelectedDates(next, options.mode) })
        }
    }
}

function toCalendarOptions(options: CalendarOptions): Options {
    const result: Options = {
        inputMode: true,
        enableJumpToSelectedDate: true,
        extensions: [months, weeks],
        selectedTheme: 'system',
        themeAttrDetect: 'html[data-bs-theme]',
        selectedWeekends: (options.highlightedWeekdays ?? []) as Options['selectedWeekends'],
        selectionDatesMode: SELECTION_MODES[options.mode],
        firstWeekday: (options.firstWeekday ?? 1) as Options['firstWeekday']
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
    if (options.disabledWeekdays) {
        result.disableWeekdays = options.disabledWeekdays as Options['disableWeekdays']
    }
    if (options.weekNumbers) {
        result.enableWeekNumbers = true
    }
    if (options.locale) {
        result.locale = options.locale
    }
    if (options.selected?.length) {
        result.selectedDates = toSelectedDates(options.selected, options.mode)
    }

    return result
}

function timeSources(selected: Date[], mode: DateSelectionMode): (Date | undefined)[] {
    return mode === 'range' ? [selected[0], selected[selected.length - 1]] : [selected[0]]
}

function createTimeInputs(
    input: HTMLInputElement,
    time: TimeOptions,
    mode: DateSelectionMode,
    selected: Date[]
): HTMLInputElement[] {
    return timeSources(selected, mode).map((source, index) => {
        const timeInput = document.createElement('input')
        timeInput.type = 'time'
        timeInput.step = String(time.step)
        timeInput.value = source ? toTimeValue(source, time.withSeconds) : ''
        timeInput.disabled = input.disabled
        timeInput.setAttribute('aria-label', time.labels[index])
        timeInput.addEventListener('wheel', () => timeInput.blur(), { passive: true })
        if (time.min) {
            timeInput.min = time.min
        }
        if (time.max) {
            timeInput.max = time.max
        }
        return timeInput
    })
}

function syncTimeInputs(
    timeInputs: HTMLInputElement[],
    selected: Date[],
    mode: DateSelectionMode,
    withSeconds: boolean
): void {
    const sources = timeSources(selected, mode)
    timeInputs.forEach((timeInput, index) => {
        const source = sources[index]
        if (source) {
            timeInput.value = toTimeValue(source, withSeconds)
        }
    })
}

function attachTimeInputs(mainElement: HTMLElement, timeInputs: HTMLInputElement[]): void {
    const container = document.createElement('div')
    container.dataset.vcEmsTime = ''
    container.append(...timeInputs)
    mainElement.appendChild(container)

    new MutationObserver(() => {
        if (!mainElement.contains(container)) {
            mainElement.appendChild(container)
        }
    }).observe(mainElement, { childList: true })
}

function applyTime(
    date: Date,
    timeInputs: HTMLInputElement[],
    mode: DateSelectionMode,
    index: number
): Date {
    const timeInput = timeInputs[mode === 'range' && index > 0 ? 1 : 0]
    const [hours = 0, minutes = 0, seconds = 0] = (timeInput?.value ?? '').split(':').map(Number)
    const result = new Date(date)
    result.setHours(hours, minutes, seconds, 0)

    return result
}

function toTimeValue(date: Date, withSeconds: boolean): string {
    const value = `${pad(date.getHours())}:${pad(date.getMinutes())}`

    return withSeconds ? `${value}:${pad(date.getSeconds())}` : value
}

function toSelectedDates(selected: Date[], mode: DateSelectionMode): Options['selectedDates'] {
    const isoDates = selected.map(toIso)

    return mode === 'range' && isoDates.length > 1
        ? [`${isoDates[0]}:${isoDates[isoDates.length - 1]}` as const]
        : isoDates
}

function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate())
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
