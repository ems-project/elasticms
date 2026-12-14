import { format, isValid, parse } from 'date-fns'

export function formatDate(date: Date, pattern: string): string {
    return format(date, pattern)
}

export function parseDate(value: string, pattern: string): Date | null {
    const date = parse(value.trim(), pattern, new Date())

    return isValid(date) ? date : null
}
