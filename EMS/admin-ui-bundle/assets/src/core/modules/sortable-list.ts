import Sortable from 'sortablejs'
import type { EmsModule } from '../types/ems-module'

export default class SortableList implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('ul.sortable').forEach((list) => {
            if (Sortable.get(list)) return
            Sortable.create(list, {
                animation: 150,
                forceFallback: true,
                fallbackOnBody: true,
                ghostClass: 'sortable-placeholder',
                chosenClass: 'sortable-chosen',
                dragClass: 'sortable-drag'
            })
        })
    }
}