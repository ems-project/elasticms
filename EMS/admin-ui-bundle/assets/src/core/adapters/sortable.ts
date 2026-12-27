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

export interface NestedSortableOptions extends Options {
    listSelector?: string
}

const nestedDefaults: Options = {
    fallbackOnBody: true,
    swapThreshold: 0.65
}

let instances = 0

export class NestedSortableAdapter {
    readonly root: HTMLElement
    private readonly listSelector: string
    private readonly options: Options

    constructor(root: HTMLElement, options: NestedSortableOptions = {}) {
        const { listSelector = 'ol', ...sortableOptions } = options
        this.root = root
        this.listSelector = listSelector
        this.options = {
            ...nestedDefaults,
            group: `ems-nested-sortable-${++instances}`,
            ...sortableOptions
        }
        this.refresh()
    }

    refresh(): void {
        this.lists().forEach((list) => new SortableAdapter(list, this.options))
    }

    childList(item: HTMLElement): HTMLElement | null {
        return item.querySelector<HTMLElement>(`:scope > ${this.listSelector}`)
    }

    items(list: HTMLElement = this.root): HTMLElement[] {
        const selector = (this.options.draggable ?? '*').replace(/^>\s*/, '') || '*'
        return Array.from(list.children).filter(
            (element): element is HTMLElement =>
                element instanceof HTMLElement && element.matches(selector)
        )
    }

    toHierarchy<T>(map: (item: HTMLElement, children: T[]) => T, list = this.root): T[] {
        return this.items(list).map((item) => {
            const childList = this.childList(item)
            return map(item, childList ? this.toHierarchy(map, childList) : [])
        })
    }

    private lists(): HTMLElement[] {
        return [this.root, ...this.root.querySelectorAll<HTMLElement>(this.listSelector)]
    }
}
