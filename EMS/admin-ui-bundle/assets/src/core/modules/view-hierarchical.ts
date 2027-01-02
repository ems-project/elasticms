import type { EmsModule } from '../types/ems-module.ts'
import ChoicesAdapter from '../adapters/choices.ts'
import { dispatchEmsEvent } from '../helpers/events.ts'

const SELECTOR = '[data-hierarchical-item-url]'
const TREE_SELECTOR = '#root-list'
const ADD_ITEM_SELECTOR = 'select#reorganize_addItem_value'

class HierarchicalView {
    constructor(
        private readonly tree: HTMLElement,
        private readonly itemUrl: string,
        private readonly contentType: string
    ) {}

    async add(key: string): Promise<void> {
        if (this.isPresent(key)) {
            dispatchEmsEvent('ems:warning', ['This item is already present in this structure/menu'])
            return
        }

        try {
            const response = await fetch(this.itemUrl.replace('__key__', encodeURIComponent(key)))
            if (!response.ok) {
                throw new Error(`Unexpected response status ${response.status}`)
            }
            const template = document.createElement('template')
            template.innerHTML = (await response.text()).trim()
            const elements = Array.from(template.content.children) as HTMLElement[]

            this.tree.append(...elements)
            elements.forEach((element) => dispatchEmsEvent('ems:dom-added', { target: element }))
        } catch (error) {
            console.error('Error while adding hierarchical item :', error)
            dispatchEmsEvent('ems:out-of-sync', undefined)
        }
    }

    private isPresent(key: string): boolean {
        return (
            key.startsWith(`${this.contentType}:`) &&
            this.tree.querySelector(`li[data-id="${CSS.escape(key)}"]`) !== null
        )
    }
}

export default class ViewHierarchical implements EmsModule {
    private readonly views = new WeakSet<HTMLElement>()

    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(SELECTOR).forEach((view) => {
            if (!this.views.has(view)) {
                this.views.add(view)
                this.init(view)
            }
        })
    }

    private init(view: HTMLElement): void {
        const tree = view.querySelector<HTMLElement>(TREE_SELECTOR)
        const select = view.querySelector<HTMLSelectElement>(ADD_ITEM_SELECTOR)
        if (!tree || !select) {
            return
        }

        const hierarchy = new HierarchicalView(
            tree,
            view.dataset.hierarchicalItemUrl as string,
            view.dataset.contentType ?? ''
        )
        select.addEventListener('addItem', (event) => {
            void hierarchy.add((event as CustomEvent<{ value: string }>).detail.value)
            ChoicesAdapter.get(select)?.choices.removeActiveItems()
        })
    }
}
