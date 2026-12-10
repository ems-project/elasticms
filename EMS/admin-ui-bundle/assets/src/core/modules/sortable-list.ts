import type { EmsModule } from '../types/ems-module'
import SortableAdapter from '../adapters/sortable'

export default class SortableList implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('ul.sortable').forEach((list) => {
            new SortableAdapter(list, { fallbackOnBody: true })
        })
    }
}
