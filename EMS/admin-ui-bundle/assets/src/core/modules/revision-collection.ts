import type { EmsModule } from '../types/ems-module.ts'
import SortableAdapter from '../adapters/sortable.ts'
import { createCollapse } from '../adapters/bootstrap.ts'
import { dispatchChangeEvent, dispatchEmsEvent } from '../helpers/events.ts'

export function collectionItems(panel: Element): HTMLElement[] {
    const container = panel.querySelector('.collection-panel-container')
    return container
        ? Array.from(container.querySelectorAll<HTMLElement>(':scope > .collection-item-panel'))
        : []
}

export default class RevisionCollection implements EmsModule {
    public load(target: Document | HTMLElement): void {
        this.initLabels(target)
        this.initSortable(target)
        this.addAddButtonListeners(target)
        this.addRemoveButtonListeners(target)
        this.addCollapsibleListeners(target)
    }

    private initLabels(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLElement>('.collection-panel[data-label-field]')
            .forEach((panel) => {
                this.updateLabels(panel)
                panel.addEventListener('ems:change', () => this.updateLabels(panel))
            })
    }

    private updateLabels(panel: HTMLElement): void {
        const field = panel.dataset.labelField
        if (!field) {
            return
        }
        collectionItems(panel).forEach((item) => {
            const input = Array.from(item.querySelectorAll<HTMLInputElement>('input[name]')).find(
                (element) => element.name.includes(field)
            )
            const label = item.querySelector('.collection-label-field')
            if (input && label) {
                label.textContent = ` | ${input.value}`
            }
        })
    }

    private initSortable(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('.ems-sortable > div').forEach((element) => {
            new SortableAdapter(element, { handle: '.ems-handle' })
        })
    }

    private addAddButtonListeners(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('.add-content-button').forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                const panel = button.closest<HTMLElement>('.collection-panel')
                if (!panel) {
                    return
                }
                this.addItem(panel)
                dispatchChangeEvent(button)
            })
        })
    }

    private addItem(panel: HTMLElement): void {
        const { prototype = '', prototypeName = '', prototypeLabel = '' } = panel.dataset
        const index = parseInt(panel.dataset.index ?? '0', 10)

        const template = document.createElement('template')
        template.innerHTML = prototype
            .replace(new RegExp(prototypeLabel, 'g'), String(index + 1))
            .replace(new RegExp(prototypeName, 'g'), String(index))
            .trim()

        panel.dataset.index = String(index + 1)

        const newItem = template.content.firstElementChild
        panel.querySelector('.collection-panel-container')?.append(template.content)

        if (newItem instanceof HTMLElement) {
            dispatchEmsEvent('ems:dom-added', { target: newItem })
        }
    }

    private addRemoveButtonListeners(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('.remove-content-button').forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                const panel = button.closest<HTMLElement>('.collection-item-panel')
                if (!panel) {
                    return
                }
                panel
                    .querySelectorAll<HTMLInputElement>('input._ems_internal_deleted')
                    .forEach((input) => (input.value = 'deleted'))
                panel.style.display = 'none'
                dispatchChangeEvent(button)
            })
        })
    }

    private addCollapsibleListeners(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>('.collapsible-collection').forEach((collection) => {
            collection.addEventListener('click', (event) => {
                const button = (event.target as Element).closest<HTMLElement>(
                    '.button-collapse, .button-collapse-all'
                )
                if (!button || button.closest('.collapsible-collection') !== collection) {
                    return
                }
                if (button.classList.contains('button-collapse-all')) {
                    this.toggleAll(button)
                } else {
                    this.toggleOne(button)
                }
            })
        })
    }

    private toggleOne(button: HTMLElement): void {
        const expanded = this.isExpanded(button)
        this.setExpanded(button.parentElement?.querySelectorAll('button'), !expanded)

        const collapse = button.closest('.card')?.querySelector('.collapse')
        if (collapse) {
            this.collapse(collapse).toggle()
        }
    }

    private toggleAll(button: HTMLElement): void {
        const expanded = this.isExpanded(button)
        this.setExpanded(button.parentElement?.querySelectorAll('button'), !expanded)

        const panel = button.closest('.card')
        if (!panel) {
            return
        }
        this.setExpanded(
            panel.querySelectorAll('.button-collapse, .button-collapse-all'),
            !expanded
        )
        panel.querySelectorAll('.collapse').forEach((element) => {
            const collapse = this.collapse(element)
            if (expanded) {
                collapse.hide()
            } else {
                collapse.show()
            }
        })
    }

    private collapse(element: Element): ReturnType<typeof createCollapse> {
        return createCollapse(element)
    }

    private isExpanded(button: HTMLElement): boolean {
        return button.getAttribute('aria-expanded') === 'true'
    }

    private setExpanded(elements: NodeListOf<Element> | undefined, expanded: boolean): void {
        elements?.forEach((element) => element.setAttribute('aria-expanded', String(expanded)))
    }
}
