import type { EmsModule } from '../types/ems-module.ts'
import { NestedSortableAdapter } from '../adapters/sortable.ts'
import { createCollapse } from '../adapters/bootstrap.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'

interface JsonMenuItem {
    id: string
    label: string
    contentType: string
    type: string
    children?: JsonMenuItem[]
}

type Prototype = 'prototypeItem' | 'prototypeNode'

const HTML_ESCAPES: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}

const escapeHtml = (value: string): string =>
    value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])

class JsonMenuEditor {
    private readonly sortable: NestedSortableAdapter

    constructor(
        private readonly input: HTMLInputElement | null,
        private readonly widget: HTMLElement,
        list: HTMLElement
    ) {
        this.sortable = new NestedSortableAdapter(list, {
            handle: '.sortable-handle',
            draggable: '>li',
            onEnd: () => this.relocate()
        })
        list.querySelectorAll<HTMLElement>('ol').forEach((element) =>
            element.classList.add('collapse', 'show')
        )
        widget.addEventListener('click', (event) => this.onClick(event))
        widget.addEventListener('input', (event) => this.onInput(event))
        this.updateCollapseButtons()
    }

    private onClick(event: MouseEvent): void {
        const target = event.target as Element
        const button = target.closest<HTMLElement>(
            '.json_menu_sortable_remove_button, .json_menu_sortable_add_item_button, .json_menu_sortable_add_node_button, .button-collapse, .button-collapse-all'
        )
        if (!button || !this.widget.contains(button)) {
            return
        }
        event.preventDefault()

        if (button.classList.contains('json_menu_sortable_remove_button')) {
            button.closest('li.nestedSortable')?.remove()
            this.relocate()
        } else if (button.classList.contains('json_menu_sortable_add_item_button')) {
            this.addItem(button, 'prototypeItem')
        } else if (button.classList.contains('json_menu_sortable_add_node_button')) {
            this.addItem(button, 'prototypeNode')
        } else if (button.classList.contains('button-collapse-all')) {
            this.toggleAll(button)
        } else {
            this.toggle(button)
        }
    }

    private onInput(event: Event): void {
        const input = event.target
        if (!(input instanceof HTMLInputElement) || !input.classList.contains('itemLabel')) {
            return
        }
        const item = input.closest<HTMLElement>('li.nestedSortable')
        if (item) {
            item.dataset.label = input.value
            this.relocate()
        }
    }

    private addItem(button: HTMLElement, prototype: Prototype): void {
        const id = crypto.randomUUID()
        let html = (this.widget.dataset[prototype] ?? '').replace(/%uuid%/g, id)
        for (const [key, value] of Object.entries(button.dataset)) {
            html = html.replace(new RegExp(`%${key}%`, 'g'), () => escapeHtml(value ?? ''))
        }

        const template = document.createElement('template')
        template.innerHTML = html.trim()
        const item = template.content.querySelector<HTMLElement>('li')
        if (!item) {
            return
        }

        const parent = button.closest('.nestedSortable')?.closest<HTMLElement>('li.nestedSortable')
        this.listOf(parent).append(item)
        if (parent) {
            this.setExpanded(parent, true)
        }

        this.sortable.refresh()
        this.relocate()
        item.querySelector<HTMLInputElement>('input')?.focus()
    }

    private listOf(parent: HTMLElement | null | undefined): HTMLElement {
        if (!parent) {
            return this.sortable.root
        }
        let list = this.sortable.childList(parent)
        if (!list) {
            list = document.createElement('ol')
            list.dataset.parentId = parent.id
            list.className = 'json-menu-list collapse show'
            parent.append(list)
        }
        return list
    }

    private toggle(button: HTMLElement): void {
        const item = button.closest<HTMLElement>('li.nestedSortable')
        if (item) {
            this.setExpanded(item, button.getAttribute('aria-expanded') !== 'true')
        }
    }

    private toggleAll(button: HTMLElement): void {
        const expanded = button.getAttribute('aria-expanded') !== 'true'
        button.setAttribute('aria-expanded', String(expanded))
        this.widget
            .querySelectorAll<HTMLElement>('li.nestedSortable')
            .forEach((item) => this.setExpanded(item, expanded))
    }

    private setExpanded(item: HTMLElement, expanded: boolean): void {
        item.querySelector(':scope > div .button-collapse')?.setAttribute(
            'aria-expanded',
            String(expanded)
        )
        const list = this.sortable.childList(item)
        if (list) {
            const collapse = createCollapse(list)
            if (expanded) {
                collapse.show()
            } else {
                collapse.hide()
            }
        }
    }

    private updateCollapseButtons(): void {
        this.widget.querySelectorAll<HTMLElement>('li.nestedSortable').forEach((item) => {
            const button = item.querySelector<HTMLElement>(':scope > div .button-collapse')
            if (!button) {
                return
            }
            const list = this.sortable.childList(item)
            const hasChildren = list !== null && this.sortable.items(list).length > 0
            button.style.display = hasChildren ? '' : 'none'
        })
    }

    private relocate(): void {
        this.updateCollapseButtons()
        if (!this.input) {
            return
        }

        const hierarchy = this.sortable.toHierarchy<JsonMenuItem>((item, children) => ({
            id: item.id,
            label: item.dataset.label ?? '',
            contentType: item.dataset.contentType ?? '',
            type: item.dataset.type ?? '',
            ...(children.length > 0 ? { children } : {})
        }))

        this.input.value = JSON.stringify(hierarchy)
        this.input.dispatchEvent(new Event('input', { bubbles: true }))
        this.input.dispatchEvent(new Event('change', { bubbles: true }))
        dispatchChangeEvent(this.input)
    }
}

export default class RevisionJsonMenu implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('.json_menu_editor_fieldtype').forEach((row) => {
            const widget = row.querySelector<HTMLElement>('.json_menu_editor_fieldtype_widget')
            const list = widget?.querySelector<HTMLElement>('ol.json_menu_sortable')
            if (!widget || !list || row.dataset.jsonMenuInitialized) {
                return
            }
            row.dataset.jsonMenuInitialized = 'true'
            new JsonMenuEditor(row.querySelector<HTMLInputElement>('input'), widget, list)
        })
    }
}
