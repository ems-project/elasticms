import type { EmsModule } from '../types/ems-module.ts'
import SortableAdapter from '../adapters/sortable.ts'
import ajaxModal from '../helpers/ajax-modal.ts'

const CONTAINER_SELECTOR = '#revision-tasks'
const CONTENT_SELECTOR = '#revision-tasks-content'
const LOADING_SELECTOR = '#revision-tasks-loading'
const TAB_SELECTOR = '#tab_tasks'
const APPROVED_LIST_SELECTOR = 'ul#revision-tasks-approved'
const PLANNED_LIST_SELECTOR = '#revision-tasks-planned-list'
const PLANNED_ITEM_SELECTOR = '.tasks-item'
const REORDER_SELECTOR = '#btn-tasks-reorder'
const REORDER_SAVE_SELECTOR = '#btn-tasks-reorder-save'
const REORDER_CANCEL_SELECTOR = '#btn-tasks-reorder-cancel'

interface TasksResponse {
    success?: boolean
    tab?: string
}

export default class RevisionTasks implements EmsModule {
    private container: HTMLElement | null = null

    private readonly actions: [selector: string, action: (element: HTMLElement) => unknown][] = [
        ['.task-modal, .tasks-item-view', (link) => this.openModal(link)],
        ['.btn-task-modal, #btn-task-delete', (button) => this.openEditModal(button)],
        ['.btn-task-handle', (button) => this.handle(button)],
        ['#btn-tasks-approved', (link) => this.toggleApproved(link)],
        [REORDER_SELECTOR, (link) => this.startReorder(link)],
        [REORDER_SAVE_SELECTOR, (button) => this.saveReorder(button)],
        [REORDER_CANCEL_SELECTOR, () => this.stopReorder()]
    ]

    constructor() {
        document.addEventListener('click', this.onClick)
    }

    async load(target: Document | HTMLElement): Promise<void> {
        const container = target.querySelector<HTMLElement>(CONTAINER_SELECTOR)
        if (!container) return

        this.container = container
        await this.loadTasks()
    }

    private readonly onClick = (event: MouseEvent): void => {
        for (const [selector, action] of this.actions) {
            const element = (event.target as HTMLElement).closest<HTMLElement>(selector)
            if (!element) continue

            event.preventDefault()
            action(element)
            return
        }
    }

    private openModal({ dataset }: HTMLElement): void {
        ajaxModal?.load({ url: dataset.url!, title: dataset.title })
    }

    private openEditModal({ dataset }: HTMLElement): void {
        ajaxModal?.load({ url: dataset.url!, title: dataset.title }, (json) => {
            if (json.modalSuccess) void this.loadTasks()
        })
    }

    private loadTasks(): Promise<void> {
        return this.request({ headers: { 'Content-Type': 'application/json' } })
    }

    private async handle(button: HTMLElement): Promise<void> {
        const body = new FormData(button.closest('form')!)
        body.set('handle', button.dataset.type!)

        await this.request({ method: 'POST', body })
    }

    private async request(options: RequestInit): Promise<void> {
        try {
            const response = await fetch(this.container!.dataset.url!, options)
            if (!response.ok) throw new Error(`Request failed with status ${response.status}`)

            const { success, tab } = (await response.json()) as TasksResponse
            if (tab !== undefined) this.showTab(tab)
            if (success) await this.loadTasks()
        } catch (error) {
            console.error(error)
        }
    }

    private showTab(html: string): void {
        this.find(CONTENT_SELECTOR).outerHTML = html
        this.find(CONTENT_SELECTOR).style.display = 'block'
        this.find(LOADING_SELECTOR).style.display = 'none'
    }

    private toggleApproved(link: HTMLElement): void {
        const { style } = this.find(APPROVED_LIST_SELECTOR)
        const text = link.textContent

        style.display = style.display === 'none' ? 'block' : 'none'
        link.textContent = link.dataset.toggleText!
        link.dataset.toggleText = text
    }

    private startReorder(link: HTMLElement): void {
        this.toggleReorder(true)
        link.style.display = 'none'
        this.find(REORDER_SAVE_SELECTOR).style.display = 'inline-block'
        this.find(REORDER_CANCEL_SELECTOR).style.display = 'inline-block'

        new SortableAdapter(this.find(PLANNED_LIST_SELECTOR), { fallbackTolerance: 3 })
    }

    private async saveReorder(button: HTMLElement): Promise<void> {
        const items =
            this.find(PLANNED_LIST_SELECTOR).querySelectorAll<HTMLElement>(PLANNED_ITEM_SELECTOR)
        const taskIds = Array.from(items, (item) => item.dataset.id)

        await fetch(button.dataset.url!, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ taskIds })
        }).catch(console.error)
        await this.stopReorder()
    }

    private async stopReorder(): Promise<void> {
        await this.loadTasks()
        this.toggleReorder(false)
    }

    private toggleReorder(active: boolean): void {
        this.container!.closest(TAB_SELECTOR)!.classList.toggle('reorder', active)
    }

    private find(selector: string): HTMLElement {
        return this.container!.querySelector<HTMLElement>(selector)!
    }
}
