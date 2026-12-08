import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = '.text-counter[data-counter-label]'

export default class ElementTextCounter implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(SELECTOR).forEach((span) => this.initCounter(span))
    }

    private initCounter(span: HTMLElement): void {
        const input = document.getElementById(span.dataset.counterTarget ?? '')

        if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) {
            return
        }

        const label = span.dataset.counterLabel as string
        const update = (): void => {
            span.textContent = label.replace(/\{count\}/g, String(input.value.length))
        }

        input.addEventListener('keyup', update)
        update()
    }
}
