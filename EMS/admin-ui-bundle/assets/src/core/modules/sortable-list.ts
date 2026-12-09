import type { EmsModule } from '../types/ems-module'
import SortableWidget from '../widgets/sortable'

export default class SortableList implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('ul.sortable').forEach((list) => {
            new SortableWidget(list, { fallbackOnBody: true })
        })
    }
}
