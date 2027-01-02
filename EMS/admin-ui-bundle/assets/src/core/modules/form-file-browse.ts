import type { EmsModule } from '../types/ems-module.ts'
import { pickFileModal } from '../helpers/ajax-modal.ts'

const BUTTON_SELECTOR = 'button.file-browse-server'
const FILE_SELECTOR = 'div[data-json]'
const ROW_SELECTOR = '.file-uploader-row'

export default class FormFileBrowse implements EmsModule {
    private row: HTMLElement | null = null

    constructor() {
        pickFileModal?.modal.addEventListener('click', (event) => this.pick(event))
    }

    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLButtonElement>(BUTTON_SELECTOR).forEach((button) => {
            button.addEventListener('click', () => this.browse(button))
        })
    }

    private browse(button: HTMLButtonElement): void {
        this.row = button.closest<HTMLElement>(ROW_SELECTOR)
        pickFileModal?.load({
            url: button.dataset.href!,
            title: button.textContent,
            size: 'lg'
        })
    }

    private pick(event: MouseEvent): void {
        const link = (event.target as HTMLElement).closest(`${FILE_SELECTOR} > a`)
        if (!link) return

        event.preventDefault()
        const { json } = link.closest<HTMLElement>(FILE_SELECTOR)!.dataset
        this.row?.dispatchEvent(new CustomEvent('updateAssetData', { detail: JSON.parse(json!) }))
        pickFileModal?.close()
    }
}
