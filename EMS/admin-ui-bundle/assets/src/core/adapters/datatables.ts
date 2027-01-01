import DataTable from 'datatables.net-bs5'
import type { Api, Config } from 'datatables.net-bs5'
import frenchLanguage from 'datatables.net-plugins/i18n/fr-FR.mjs'
import dutchLanguage from 'datatables.net-plugins/i18n/nl-NL.mjs'

export type DataTableApi = Api
export type DataTableConfig = Config

const languages: Record<string, Config['language']> = {
    fr: frenchLanguage,
    nl: dutchLanguage
}

export default class DataTableAdapter {
    readonly api: DataTableApi

    constructor(
        private readonly element: HTMLElement,
        options: DataTableConfig = {}
    ) {
        const language = document.documentElement.lang.toLowerCase().split('-')[0]
        if (!options.language && languages[language]) options.language = languages[language]

        this.api = new DataTable(element, options)
        this.togglePaging()
        this.api.on('draw', () => this.togglePaging())
    }

    onDraw(callback: () => void): void {
        this.api.on('draw', callback)
    }

    private togglePaging(): void {
        const paging = this.element.closest('.dt-container')?.querySelector('.dt-paging')
        paging?.classList.toggle('d-none', this.api.page.info().pages <= 1)
    }
}
