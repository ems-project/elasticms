import type { EmsModule } from '../types/ems-module.ts'

interface StatusResponse {
    status: string
    title: string
}

const REFRESH_INTERVAL = 180000

export default class StatusRefresh implements EmsModule {
    private initialized = false

    public load(target: Document | HTMLElement): void {
        if (this.initialized || !(target instanceof Document)) {
            return
        }

        const updateUrl = target.body.dataset.statusUrl
        if (!updateUrl) {
            return
        }

        this.initialized = true
        window.setInterval(() => void this.updateStatus(updateUrl), REFRESH_INTERVAL)
    }

    private async updateStatus(updateUrl: string): Promise<void> {
        const statusLink = document.getElementById('status-overview')
        if (!statusLink || document.visibilityState === 'hidden') {
            return
        }

        try {
            const response = await fetch(updateUrl, { headers: { Accept: 'application/json' } })
            if (!response.ok) {
                this.render(statusLink, 'red', `Error ${response.status}`)
                return
            }

            const { status, title } = (await response.json()) as StatusResponse
            this.render(
                statusLink,
                status,
                statusLink.getAttribute(`data-title-${status}`) ?? title
            )
        } catch {
            this.render(statusLink, 'red', 'Error 0')
        }
    }

    private render(statusLink: HTMLElement, status: string, title: string): void {
        const dot = statusLink.querySelector<HTMLElement>('[data-status-dot]')
        if (dot) {
            const classes = Array.from(dot.attributes)
                .filter((attribute) => attribute.name.startsWith('data-class-'))
                .map((attribute) => attribute.value)
                .filter(Boolean)
            const statusClass =
                dot.getAttribute(`data-class-${status}`) ?? dot.getAttribute('data-class-unknown')

            dot.classList.remove(...classes)
            if (statusClass) {
                dot.classList.add(statusClass)
            }
        }

        const label = statusLink.querySelector('[data-status-label]')
        if (label) {
            label.textContent = title
        }

        statusLink.setAttribute('title', title)
    }
}
