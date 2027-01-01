const STYLES = ['success', 'info', 'warning', 'danger'] as const

export type ProgressBarStyle = (typeof STYLES)[number]

export interface ProgressBarOptions {
    label?: string
    value?: number
    showPercentage?: boolean
}

export default class ProgressBar {
    readonly #wrapper = document.createElement('div')
    readonly #status = document.createElement('div')
    readonly #bar: HTMLDivElement
    readonly #showPercentage: boolean

    constructor(id: string, options: ProgressBarOptions = {}) {
        const { label = '', value = 0, showPercentage = false } = options

        this.#showPercentage = showPercentage
        this.#bar = this.#createBar(id, value)

        const labelElement = document.createElement('label')
        labelElement.textContent = label

        this.#status.className = 'status'

        const track = document.createElement('div')
        track.className = 'progress'
        track.append(this.#bar)

        this.#wrapper.className = 'core-js-progress'
        this.#wrapper.append(labelElement, this.#status, track)

        this.progress(value)
    }

    element(): HTMLDivElement {
        return this.#wrapper
    }

    status(status: string): this {
        this.#status.textContent = status

        return this
    }

    style(style: ProgressBarStyle): this {
        this.#bar.classList.remove(...STYLES.map((name) => `progress-bar-${name}`))
        this.#bar.classList.add(`progress-bar-${style}`)

        return this
    }

    progress(value: number): this {
        const percentage = `${value}%`

        if (this.#showPercentage) this.#bar.textContent = percentage
        this.#bar.style.width = percentage

        return this
    }

    #createBar(id: string, value: number): HTMLDivElement {
        const bar = document.createElement('div')
        bar.id = id
        bar.className = 'progress-bar progress-bar-striped'
        bar.setAttribute('role', 'progressbar')
        bar.setAttribute('aria-valuenow', String(value))
        bar.setAttribute('aria-valuemin', '0')
        bar.setAttribute('aria-valuemax', '100')

        return bar
    }
}
