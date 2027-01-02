import { showModal, showToast } from '../adapters/bootstrap.ts'

type ToastLevel = 'info' | 'warning' | 'danger'

declare global {
    interface DocumentEventMap {
        'ems:activity:start': CustomEvent<void>
        'ems:activity:stop': CustomEvent<void>
        'ems:activity:messages': CustomEvent<string[]>
        'ems:notice': CustomEvent<string[]>
        'ems:warning': CustomEvent<string[]>
        'ems:error': CustomEvent<string[]>
        'ems:out-of-sync': CustomEvent<void>
    }
}

export default class Notifications {
    private counter = 0

    init(): void {
        document.querySelectorAll<HTMLElement>('.toast').forEach((el) => showToast(el))

        document.addEventListener('ems:activity:start', () => this.startActivity())
        document.addEventListener('ems:activity:stop', () => this.stopActivity())
        document.addEventListener('ems:activity:messages', (e) =>
            this.addActivityMessages(e.detail)
        )
        document.addEventListener('ems:notice', (e) =>
            this.addToasts(e.detail, 'Notice', 'info', 'fa-info', true)
        )
        document.addEventListener('ems:warning', (e) =>
            this.addToasts(e.detail, 'Warning', 'warning', 'fa-warning', true)
        )
        document.addEventListener('ems:error', (e) =>
            this.addToasts(e.detail, 'Error', 'danger', 'fa-ban', false)
        )
        document.addEventListener('ems:out-of-sync', () => this.outOfSync())
    }

    private startActivity(): void {
        this.counter++
        document.getElementById('ajax-activity')?.classList.add('fa-spin')
    }

    private stopActivity(): void {
        if (--this.counter <= 0) {
            this.counter = 0
            document.getElementById('ajax-activity')?.classList.remove('fa-spin')
        }
    }

    private addActivityMessages(messages: string[] | null): void {
        const activityList = document.getElementById('activity-log')
        if (!activityList || !Array.isArray(messages) || messages.length === 0) {
            return
        }
        for (const message of messages) {
            const li = document.createElement('li')
            li.innerHTML = message
            li.title = li.textContent as string
            activityList.append(li)
        }
        this.updateCounter()
    }

    private updateCounter(): void {
        const counter = document.getElementById('activity-counter')
        if (counter) {
            counter.textContent = String(document.querySelectorAll('ul#activity-log > li').length)
        }
    }

    private addToasts(
        messages: string[] | null,
        title: string,
        level: ToastLevel,
        icon: string,
        autohide: boolean
    ): void {
        if (!Array.isArray(messages)) {
            return
        }
        messages.forEach((message) => this.addToast(message, title, level, icon, autohide))
    }

    private addToast(
        message: string,
        title: string,
        level: ToastLevel,
        icon: string,
        autohide: boolean
    ): void {
        const toaster = document.getElementById('toaster')
        if (!toaster) {
            return
        }
        const div = document.createElement('div')
        div.className = `toast bg-${level}`
        div.setAttribute('role', 'alert')
        div.setAttribute('aria-live', 'assertive')
        div.setAttribute('aria-atomic', 'true')
        div.innerHTML = `
            <div class="toast-header">
                <span class="me-auto"><i class="icon fa ${icon}"></i>&nbsp;${title}</span>
                <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
            <div class="toast-body">${message}</div>
        `
        toaster.append(div)
        showToast(div, { animation: true, autohide, delay: 5000 })
    }

    private outOfSync(): void {
        const el = document.getElementById('data-out-of-sync')
        if (el) {
            showModal(el, { keyboard: false, backdrop: 'static' })
        }
    }
}
