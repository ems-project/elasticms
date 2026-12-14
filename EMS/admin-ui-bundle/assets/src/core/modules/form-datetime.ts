import { createCalendar } from '../adapters/vanilla-calendar.ts'
import type { CalendarOptions, DateSelectionMode, HourCycle } from '../adapters/vanilla-calendar.ts'
import { formatDate, parseDate } from '../adapters/date-fns.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'
import type { EmsModule } from '../types/ems-module.ts'

type PickerKind = 'datetime' | 'date' | 'range' | 'time'

interface PickerConfig {
    mode: DateSelectionMode
    format: string
    separator: string
    withTime: boolean
    withSeconds: boolean
    hourCycle: HourCycle
    minuteStep: number
    firstWeekday: number
    disabledWeekdays?: number[]
    highlightedWeekdays: number[]
    highlightToday: boolean
    minHour?: number
    maxHour?: number
    weekNumbers: boolean
    locale?: string
}

interface DisplayOption {
    locale?: { firstDay?: number; format?: string }
    timePicker?: boolean
    timePicker24Hour?: boolean
    showWeekNumbers?: boolean
    timePickerIncrement?: number
}

const SELECTORS: Record<PickerKind, string> = {
    datetime: '.datetime-picker',
    date: '.datepicker',
    range: '.ems_daterangepicker',
    time: '.timepicker'
}

const DEFAULT_FORMATS: Record<PickerKind, string> = {
    datetime: 'dd/MM/yyyy HH:mm',
    date: 'dd/MM/yyyy',
    range: 'dd/MM/yyyy',
    time: 'HH:mm'
}

const MOMENT_TOKENS: Record<string, string> = {
    YYYY: 'yyyy',
    YY: 'yy',
    MMMM: 'MMMM',
    MMM: 'MMM',
    MM: 'MM',
    M: 'M',
    DD: 'dd',
    D: 'd',
    dddd: 'EEEE',
    ddd: 'EEE',
    HH: 'HH',
    H: 'H',
    hh: 'hh',
    h: 'h',
    mm: 'mm',
    m: 'm',
    ss: 'ss',
    s: 's',
    A: 'a',
    T: 'a'
}

const DATEPICKER_TOKENS: Record<string, string> = {
    yyyy: 'yyyy',
    yy: 'yy',
    MM: 'MMMM',
    M: 'MMM',
    mm: 'MM',
    m: 'M',
    DD: 'EEEE',
    D: 'EEE',
    dd: 'dd',
    d: 'd'
}

export default class Datetime implements EmsModule {
    private readonly loaded = new WeakSet<HTMLInputElement>()

    public load(target: Document | HTMLElement): void {
        ;(Object.keys(SELECTORS) as PickerKind[]).forEach((kind) => {
            target.querySelectorAll<HTMLInputElement>(SELECTORS[kind]).forEach((input) => {
                if (this.loaded.has(input)) {
                    return
                }
                this.loaded.add(input)
                this.loadPicker(input, kind)
            })
        })
    }

    private loadPicker(input: HTMLInputElement, kind: PickerKind): void {
        const config = this.buildConfig(input, kind)

        if (kind === 'time') {
            this.loadTimeInput(input, config)
            return
        }

        const options: CalendarOptions = {
            mode: config.mode,
            hourCycle: config.withTime ? config.hourCycle : undefined,
            firstWeekday: config.firstWeekday,
            disabledWeekdays: config.disabledWeekdays,
            highlightedWeekdays: config.highlightedWeekdays,
            highlightToday: config.highlightToday,
            minHour: config.minHour,
            maxHour: config.maxHour,
            minuteStep: config.minuteStep,
            weekNumbers: config.weekNumbers,
            locale: config.locale,
            selected: this.parseValue(input.value, config),
            onChange: (dates) => {
                const value = dates
                    .map((date) => formatDate(date, config.format))
                    .join(config.separator)
                if (value === input.value) {
                    return
                }
                input.value = value
                this.notify(input)
            }
        }

        createCalendar(input, options)
    }

    private buildConfig(input: HTMLInputElement, kind: PickerKind): PickerConfig {
        const data = input.dataset
        const config: PickerConfig = {
            mode: kind === 'range' ? 'range' : 'single',
            format: DEFAULT_FORMATS[kind],
            separator: kind === 'range' ? ' - ' : ',',
            withTime: kind === 'datetime' || kind === 'time',
            withSeconds: false,
            hourCycle: 24,
            minuteStep: 1,
            firstWeekday: 1,
            highlightedWeekdays: [],
            highlightToday: false,
            weekNumbers: false
        }

        if (data.multidate === 'true') {
            config.mode = 'multiple'
        }
        if (data.weekStart) {
            config.firstWeekday = Number(data.weekStart)
        }
        if (data.dateFormat) {
            config.format = this.normalizeFormat(
                data.dateFormat,
                kind === 'date' ? DATEPICKER_TOKENS : MOMENT_TOKENS
            )
        }
        const disabledWeekdays = data.dateDaysOfWeekDisabled ?? data.daysOfWeekDisabled
        if (disabledWeekdays) {
            config.disabledWeekdays = this.parseWeekdays(disabledWeekdays)
        }
        const highlightedWeekdays = data.dateDaysOfWeekHighlighted ?? data.daysOfWeekHighlighted
        if (highlightedWeekdays) {
            config.highlightedWeekdays = this.parseWeekdays(highlightedWeekdays)
        }
        const todayHighlight = data.dateTodayHighlight ?? data.todayHighlight
        if (todayHighlight !== undefined) {
            config.highlightToday = todayHighlight !== 'false'
        }
        if (data.dateDisabledHours) {
            this.applyDisabledHours(config, JSON.parse(data.dateDisabledHours))
        }
        if (data.showMeridian !== undefined) {
            const meridian = data.showMeridian === 'true'
            config.hourCycle = meridian ? 12 : 24
            config.withSeconds = Boolean(data.showSeconds)
            config.format = [
                meridian ? 'h:mm' : 'H:mm',
                config.withSeconds ? ':ss' : '',
                meridian ? ' a' : ''
            ].join('')
        }
        if (data.displayOption) {
            this.applyDisplayOption(config, JSON.parse(data.displayOption) as DisplayOption)
        }
        if (data.minuteStep) {
            config.minuteStep = Number(JSON.parse(data.minuteStep))
        }
        if (data.dateLocale) {
            config.locale = data.dateLocale
        }

        return config
    }

    private applyDisplayOption(config: PickerConfig, display: DisplayOption): void {
        if (display.locale?.firstDay !== undefined) {
            config.firstWeekday = display.locale.firstDay
        }
        if (display.locale?.format !== undefined) {
            config.format = this.normalizeFormat(display.locale.format, MOMENT_TOKENS)
        }
        if (display.timePicker !== undefined) {
            config.withTime = display.timePicker
        }
        config.hourCycle = display.timePicker24Hour ? 24 : 12
        if (display.showWeekNumbers) {
            config.weekNumbers = true
        }
        if (display.timePickerIncrement !== undefined) {
            config.minuteStep = display.timePickerIncrement
        }
    }

    private applyDisabledHours(config: PickerConfig, disabled: number[]): void {
        const allowed = Array.from({ length: 24 }, (_, hour) => hour).filter(
            (hour) => !disabled.includes(hour)
        )
        if (allowed.length === 0) {
            return
        }
        config.minHour = Math.min(...allowed)
        config.maxHour = Math.max(...allowed)
    }

    private loadTimeInput(input: HTMLInputElement, config: PickerConfig): void {
        const nativeFormat = config.withSeconds ? 'HH:mm:ss' : 'HH:mm'
        const native = document.createElement('input')
        const [current] = this.parseValue(input.value, config)

        native.type = 'time'
        native.step = String(config.withSeconds ? 1 : config.minuteStep * 60)
        native.value = current ? formatDate(current, nativeFormat) : ''
        native.disabled = input.disabled
        native.required = input.required
        native.className = input.className
        native.classList.remove('timepicker')
        if (input.id) {
            native.id = input.id
            input.removeAttribute('id')
        }

        input.type = 'hidden'
        input.after(native)

        native.addEventListener('change', () => {
            const date = parseDate(native.value, 'HH:mm:ss') ?? parseDate(native.value, 'HH:mm')
            input.value = date ? formatDate(date, config.format) : ''
            this.notify(input)
        })
    }

    private parseValue(value: string, config: PickerConfig): Date[] {
        if (value.trim() === '') {
            return []
        }

        return value
            .split(config.separator)
            .map((part) => this.safeParse(part, config.format))
            .filter((date): date is Date => date !== null)
    }

    private safeParse(value: string, format: string): Date | null {
        try {
            return parseDate(value, format)
        } catch {
            return null
        }
    }

    private parseWeekdays(source: string): number[] {
        return source
            .replace(/[[\]\s]/g, '')
            .split(',')
            .filter((part) => part !== '')
            .map(Number)
            .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    }

    private normalizeFormat(source: string, map: Record<string, string>): string {
        const tokens = Object.keys(map).sort((a, b) => b.length - a.length)
        const regex = new RegExp([...tokens, '[A-Za-z]+'].join('|'), 'g')

        return source.replace(regex, (match) => map[match] ?? `'${match}'`)
    }

    private notify(input: HTMLInputElement): void {
        if (input.classList.contains('ignore-ems-update')) {
            return
        }
        dispatchChangeEvent(input)
    }
}
