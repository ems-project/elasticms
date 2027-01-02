import type JsonMenuNested from '../components/json-menu-nested.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'
import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = '.json-menu-nested-field[data-hidden-field-id]'

type JsonMenuNestedLoadEvent = CustomEvent<{ jmn: JsonMenuNested }>
type RootItemResponse = { item?: { children?: unknown[] } }

export default class FormJsonMenuNested implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(SELECTOR).forEach((field) => {
            if (field.dataset.jsonMenuNestedFieldInitialized) return
            field.dataset.jsonMenuNestedFieldInitialized = 'true'

            const input = document.getElementById(field.dataset.hiddenFieldId as string)
            if (!(input instanceof HTMLInputElement)) return

            field.addEventListener('jmn-load', (event) => {
                const { jmn } = (event as JsonMenuNestedLoadEvent).detail
                void this.sync(jmn, input)
            })
        })
    }

    private async sync(jmn: JsonMenuNested, input: HTMLInputElement): Promise<void> {
        const json = (await jmn.itemGet('_root')) as RootItemResponse
        const children = json.item?.children
        if (!Array.isArray(children)) return

        const value = JSON.stringify(children)
        if (value === this.normalize(input.value)) return

        input.value = value
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
        dispatchChangeEvent(input)
    }

    private normalize(value: string): string {
        try {
            const parsed: unknown = JSON.parse(value || '[]')
            return JSON.stringify(Array.isArray(parsed) ? parsed : [])
        } catch {
            return value
        }
    }
}
