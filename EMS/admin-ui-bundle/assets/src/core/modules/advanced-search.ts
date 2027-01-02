import { dispatchEmsEvent } from '../helpers/events.ts'
import type { EmsModule } from '../types/ems-module.ts'

export default class AdvancedSearch implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('#add-search-filter-button').forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                this.addFilter()
            })
        })

        target.querySelectorAll<HTMLElement>('.remove-filter').forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                button.closest('.filter-container')?.remove()
            })
        })
    }

    private addFilter(): void {
        const list = document.getElementById('list-of-search-filters')
        if (!list) return

        const index = Number(list.dataset.index ?? 0)
        const template = document.createElement('template')
        template.innerHTML = (list.dataset.prototype ?? '').replace(/__name__/g, String(index))

        const filter = template.content.firstElementChild
        if (!(filter instanceof HTMLElement)) return

        list.dataset.index = String(index + 1)
        list.append(filter)
        dispatchEmsEvent('ems:dom-added', { target: filter })
    }
}
