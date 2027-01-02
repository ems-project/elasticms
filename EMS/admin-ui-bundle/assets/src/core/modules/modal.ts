import type { EmsModule } from '../types/ems-module.ts'
import { showModal } from '../adapters/bootstrap.ts'
import ajaxModal from '../helpers/ajax-modal.ts'

const AJAX_LINK_SELECTOR = 'a[data-ajax-modal-url]'
const FIELD_MODAL_PREFIX = 'content_type_structure_fieldType'

export default class Modal implements EmsModule {
    constructor(private readonly navigation: Pick<Location, 'reload'> = window.location) {}

    load(target: Document | HTMLElement): void {
        if (target === document) this.openFieldModal()

        target.querySelectorAll<HTMLAnchorElement>(AJAX_LINK_SELECTOR).forEach((link) => {
            link.addEventListener('click', (event) => {
                event.preventDefault()
                this.openAjaxModal(link)
            })
        })
    }

    private openFieldModal(): void {
        const open = new URLSearchParams(window.location.search).get('open')
        const modal = document.getElementById(`${FIELD_MODAL_PREFIX}${open}`)
        if (modal) showModal(modal)
    }

    private openAjaxModal(link: HTMLAnchorElement): void {
        const { ajaxModalUrl, ajaxModalSize } = link.dataset

        ajaxModal?.load({ url: ajaxModalUrl!, size: ajaxModalSize }, (json) => {
            if (json.success === true) this.navigation.reload()
        })
    }
}
