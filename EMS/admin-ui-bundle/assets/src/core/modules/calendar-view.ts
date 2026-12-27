import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = '[data-search-calendar-url]'

export default class CalendarViewModule implements EmsModule {
    async load(target: Document | HTMLElement): Promise<void> {
        const elements = target.querySelectorAll<HTMLElement>(SELECTOR)
        if (elements.length === 0) return

        const { default: CalendarView } = await import('../components/CalendarView.ts')

        for (const element of elements) {
            if (element.dataset.calendarViewInitialized) continue
            element.dataset.calendarViewInitialized = 'true'

            new CalendarView(element)
        }
    }
}
