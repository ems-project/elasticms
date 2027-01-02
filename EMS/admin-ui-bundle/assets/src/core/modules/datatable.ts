import DataTableAdapter from '../adapters/datatables.ts'
import type { DataTableConfig } from '../adapters/datatables.ts'
import { dispatchEmsEvent } from '../helpers/events.ts'
import type { EmsModule } from '../types/ems-module.ts'

export default class Datatable implements EmsModule {
    load(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLElement>('[data-datatable]')
            .forEach((element) => this.init(element))
    }

    private init(element: HTMLElement): void {
        const options = JSON.parse(element.dataset.datatable || '{}') as DataTableConfig
        const datatable = new DataTableAdapter(element, options)

        datatable.onDraw(() => dispatchEmsEvent('ems:dom-added', { target: element }))
        this.bindButtons(element)

        window.dataTables ??= {}
        window.dataTables[element.id] = datatable.api
    }

    private bindButtons(element: HTMLElement): void {
        document
            .querySelectorAll<HTMLElement>(`[data-datatable-target='${element.id}']`)
            .forEach((btn) => {
                btn.addEventListener('click', () => {
                    const eventName = btn.dataset.datatableEvent
                    if (eventName === undefined) return

                    const selection = Array.from(
                        element.querySelectorAll<HTMLInputElement>(
                            `input[name="${element.id}-select[]"]:checked`
                        ),
                        (checkbox) => checkbox.value
                    )

                    element.dispatchEvent(new CustomEvent(eventName, { detail: { selection } }))
                })
            })
    }
}
