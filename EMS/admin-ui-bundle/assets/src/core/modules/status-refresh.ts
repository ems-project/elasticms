import type { EmsModule } from '../types/ems-module.ts'

interface StatusResponse {
    body: string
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
                this.showError(statusLink, response.status)
                return
            }

            const status = (await response.json()) as StatusResponse
            statusLink.innerHTML = status.body
            statusLink.setAttribute('title', status.title)
        } catch {
            this.showError(statusLink, 0)
        }
    }

    private showError(statusLink: HTMLElement, status: number): void {
        statusLink.setAttribute('title', `Error ${status}`)
        statusLink.innerHTML = `<i class="fa fa-circle fa-2xs text-red"></i><span class="visually-hidden">Error ${status}</span>`
    }
}
