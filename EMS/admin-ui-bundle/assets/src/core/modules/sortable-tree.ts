import type { EmsModule } from '../types/ems-module.ts'
import { NestedSortableAdapter } from '../adapters/sortable.ts'
import { createCollapse } from '../adapters/bootstrap.ts'

interface TreeItem {
    id: string
    children: TreeItem[]
}

class Tree {
    private readonly sortable: NestedSortableAdapter
    private readonly maxDepth: number

    constructor(private readonly tree: HTMLElement) {
        this.maxDepth = Number.parseInt(tree.dataset.sortableMaxDepth ?? '') || Infinity
        this.sortable = new NestedSortableAdapter(tree, {
            draggable: '>li',
            onMove: (event) =>
                this.depth(event.to) + this.height(event.dragged) - 1 <= this.maxDepth
        })
        this.prepareLists()
        tree.addEventListener('click', (event) => this.onClick(event))

        const form = tree.closest('form')
        const input = form?.querySelector<HTMLInputElement>('input.reorder-items')
        if (form && input) {
            form.addEventListener('submit', () => {
                input.value = JSON.stringify(this.hierarchy())
            })
        }
    }

    refresh(): void {
        this.sortable.refresh()
        this.prepareLists()
    }

    hierarchy(): TreeItem[] {
        return this.sortable.toHierarchy<TreeItem>((item, children) => ({
            id: item.dataset.id ?? item.id,
            children
        }))
    }

    private prepareLists(): void {
        this.tree.querySelectorAll('ol').forEach((list) => {
            if (!list.classList.contains('collapse')) {
                list.classList.add('collapse', 'show')
            }
        })
    }

    private depth(list: HTMLElement): number {
        let depth = 1
        for (let current = list; current !== this.tree; depth++) {
            current = current.parentElement!.closest<HTMLElement>('ol')!
        }
        return depth
    }

    private height(item: HTMLElement): number {
        const list = this.sortable.childList(item)
        const children = list ? this.sortable.items(list) : []
        return 1 + Math.max(0, ...children.map((child) => this.height(child)))
    }

    private onClick(event: MouseEvent): void {
        const button = (event.target as Element).closest<HTMLElement>(
            '.button-collapse, .button-collapse-all'
        )
        const item = button?.closest<HTMLElement>('li')
        if (!button || !item || !this.tree.contains(item)) {
            return
        }
        event.preventDefault()

        const expanded = button.getAttribute('aria-expanded') !== 'true'
        const items = button.classList.contains('button-collapse-all')
            ? [item, ...item.querySelectorAll<HTMLElement>('li')]
            : [item]
        items.forEach((element) => this.setExpanded(element, expanded))
    }

    private setExpanded(item: HTMLElement, expanded: boolean): void {
        const list = this.sortable.childList(item)
        if (!list) {
            return
        }
        item.querySelectorAll<HTMLElement>('.button-collapse, .button-collapse-all').forEach(
            (button) => {
                if (button.closest('li') === item) {
                    button.setAttribute('aria-expanded', String(expanded))
                }
            }
        )
        const collapse = createCollapse(list)
        if (expanded) {
            collapse.show()
        } else {
            collapse.hide()
        }
    }
}

export default class SortableTree implements EmsModule {
    private readonly trees = new WeakMap<HTMLElement, Tree>()

    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('ol.sortable-tree').forEach((tree) => {
            if (!this.trees.has(tree)) {
                this.trees.set(tree, new Tree(tree))
            }
        })

        const parentTree = target instanceof HTMLElement ? target.closest('ol.sortable-tree') : null
        if (parentTree instanceof HTMLElement) {
            this.trees.get(parentTree)?.refresh()
        }
    }
}
