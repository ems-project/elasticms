import type { EmsModule } from '../types/ems-module.ts'
import SortableAdapter from '../adapters/sortable.ts'

export default class Sortable implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('ul.sortable, ol.sortable').forEach((list) => {
            const handle = list.dataset.sortableHandle
            new SortableAdapter(list, { fallbackOnBody: true, ...(handle ? { handle } : {}) })
        })
    }
}
