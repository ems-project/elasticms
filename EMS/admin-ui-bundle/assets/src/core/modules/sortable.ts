import type { EmsModule } from '../types/ems-module'
import SortableAdapter, { NestedSortableAdapter } from '../adapters/sortable'

interface TreeItem {
    id: string
    children: TreeItem[]
}

export default class Sortable implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('ul.sortable').forEach((list) => {
            new SortableAdapter(list, { fallbackOnBody: true })
        })
        target.querySelectorAll<HTMLElement>('ol.sortable-tree').forEach((tree) => {
            this.loadTree(tree)
        })
    }

    private loadTree(tree: HTMLElement): void {
        const sortable = new NestedSortableAdapter(tree, { draggable: '>li' })
        const form = tree.closest('form')
        const input = form?.querySelector<HTMLInputElement>('input.reorder-items')
        if (!form || !input) {
            return
        }

        form.addEventListener('submit', () => {
            const hierarchy = sortable.toHierarchy<TreeItem>((item, children) => ({
                id: item.dataset.id ?? item.id,
                children
            }))
            input.value = JSON.stringify(hierarchy)
        })
    }
}
