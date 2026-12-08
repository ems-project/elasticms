import $ from 'jquery'
import 'datatables.net'
import 'datatables.net-bs'
import type { Config } from 'datatables.net'
import frenchLanguage from 'datatables.net-plugins/i18n/fr-FR.mjs'
import dutchLanguage from 'datatables.net-plugins/i18n/nl-NL.mjs'
import Core from '../core'
import type { EmsModule } from '../types/ems-module.ts'

const languages: Record<string, Config['language']> = {
    fr: frenchLanguage,
    nl: dutchLanguage
}

export default class Datatable implements EmsModule {
    load(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLElement>('[data-datatable]')
            .forEach((element) => this.init(element))
    }

    private init(element: HTMLElement): void {
        const options = JSON.parse(element.dataset.datatable || '{}') as Config
        const language = document.documentElement.lang.toLowerCase().split('-')[0]
        if (!options.language && languages[language]) options.language = languages[language]

        const datatable = $(element).DataTable(options)

        const togglePaging = (): void => {
            const paging = element.closest('.dt-container')?.querySelector('.dt-paging')
            paging?.classList.toggle('d-none', datatable.page.info().pages <= 1)
        }
        togglePaging()
        datatable.on('draw', () => {
            togglePaging()
            Core.load(element)
        })

        this.bindButtons(element)

        window.dataTables ??= {}
        window.dataTables[element.id] = datatable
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
