import Sortable from 'sortablejs'
import type { Options } from 'sortablejs'

const defaults: Options = {
    animation: 150,
    forceFallback: true,
    ghostClass: 'sortable-placeholder',
    chosenClass: 'sortable-chosen',
    dragClass: 'sortable-drag'
}

export default class SortableAdapter {
    readonly sortable: Sortable

    constructor(element: HTMLElement, options: Options = {}) {
        this.sortable =
            Sortable.get(element) ?? Sortable.create(element, { ...defaults, ...options })
    }
}
