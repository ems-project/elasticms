import { createModal, type ModalController } from '../adapters/bootstrap.ts'
import { dispatchEmsEvent } from './events.ts'

declare const CKEDITOR: { instances: Record<string, { updateElement(): void }> } | undefined

const BODY_SELECTOR = '.ajax-modal-body'
const FOOTER_SELECTOR = '.ajax-modal-footer'
const LOADING_SELECTOR = '.modal-loading'
const SUBMIT_SELECTOR = '#ajax-modal-submit'
const TITLE_SELECTOR = '.modal-title'
const DISABLED_CLASS = 'emsco-modal-has-been-disabled'
const SIZES = ['xs', 'sm', 'md', 'lg']
const INTERACTIVE_ELEMENTS = ['textarea', 'input', 'select', 'button', 'a']
const DEFAULT_FOOTER =
    '<button type="button" class="btn btn-default" data-bs-dismiss="modal">Close</button>'
const MESSAGE_CLASSES: Record<string, string> = {
    warning: 'alert-warning',
    error: 'alert-danger',
    info: 'alert-info'
}

export interface AjaxModalOptions {
    url: string
    title?: string
    size?: string
    data?: BodyInit
}

export interface AjaxModalResponse {
    modalBody?: string
    modalClose?: boolean
    modalFooter?: string
    modalMessages?: Record<string, string>[]
    modalSuccess?: boolean
    modalTitle?: string
    success?: boolean
    [key: string]: unknown
}

export type AjaxModalCallback = (json: AjaxModalResponse, modal: HTMLElement) => void

export class AjaxModal {
    private readonly bsModal: ModalController

    constructor(readonly modal: HTMLElement) {
        this.bsModal = createModal(modal)
        modal.addEventListener('hide.bs.modal', () => {
            document.removeEventListener('keydown', this.onKeyDown)
            modal.dispatchEvent(new Event('ajax-modal-close'))
        })
    }

    getBodyElement(): HTMLElement {
        return this.find(BODY_SELECTOR)
    }

    close(): void {
        this.bsModal.hide()
    }

    load(options: AjaxModalOptions, callback?: AjaxModalCallback): void {
        const { url, title = '', size = 'md', data } = options
        const { classList } = this.find('.modal-dialog')
        classList.remove(...SIZES.map((name) => `modal-${name}`))
        classList.add(`modal-${size}`)

        this.find(TITLE_SELECTOR).innerHTML = title
        this.getBodyElement().innerHTML = ''
        this.find(FOOTER_SELECTOR).innerHTML = DEFAULT_FOOTER
        this.stateLoading()
        this.bsModal.show()

        void this.request(
            url,
            {
                method: data === undefined ? 'GET' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: data
            },
            callback
        )
    }

    submitForm(url: string, callback?: AjaxModalCallback): void {
        this.updateEditors()
        const body = new FormData(this.modal.querySelector('form')!) // before disabling form
        this.stateLoading()

        void this.request(url, { method: 'POST', body }, callback)
    }

    printMessage(type: string, message: string): void {
        const messageClass = MESSAGE_CLASSES[type] ?? 'alert-success'

        this.getBodyElement().insertAdjacentHTML(
            'afterbegin',
            `<div class="alert ${messageClass}" role="alert">${message.replace(/\n/g, '<br>')}</div>`
        )
    }

    private async request(
        url: string,
        options: RequestInit,
        callback?: AjaxModalCallback
    ): Promise<void> {
        try {
            const response = await fetch(url, options)
            if (!response.ok) throw new Error(`Request failed with status ${response.status}`)

            this.ajaxReady(await response.json(), response.url, callback)
        } catch (error) {
            console.error(error)
            this.printMessage('error', 'Error loading ...')
        } finally {
            this.stateReady()
        }
    }

    private ajaxReady(json: AjaxModalResponse, url: string, callback?: AjaxModalCallback): void {
        if (json.modalClose === true) {
            callback?.(json, this.modal)
            this.close()
            return
        }

        if (json.modalTitle !== undefined) this.find(TITLE_SELECTOR).innerHTML = json.modalTitle
        if (json.modalBody !== undefined) this.setBody(json.modalBody)
        this.find(FOOTER_SELECTOR).innerHTML = json.modalFooter ?? DEFAULT_FOOTER

        json.modalMessages?.forEach((messages) => {
            const [type, message] = Object.entries(messages)[0]
            this.printMessage(type, message)
        })

        this.bindSubmit(url, callback)
        callback?.(json, this.modal)
    }

    private setBody(html: string): void {
        this.getBodyElement().innerHTML = html
        this.modal
            .querySelectorAll('input')
            .forEach((input) => input.classList.add('ignore-ems-update'))

        dispatchEmsEvent('ems:dom-added', { target: this.modal })
    }

    private bindSubmit(url: string, callback?: AjaxModalCallback): void {
        this.modal.querySelector('form')?.addEventListener('submit', (event) => {
            event.preventDefault()
            this.submitForm(url, callback)
        })

        const submitButton = this.modal.querySelector(SUBMIT_SELECTOR)
        if (!submitButton) return

        submitButton.addEventListener('click', () => this.submitForm(url, callback))
        document.addEventListener('keydown', this.onKeyDown)
    }

    private updateEditors(): void {
        if (typeof CKEDITOR === 'undefined') return

        const { instances } = CKEDITOR
        this.modal
            .querySelectorAll('textarea')
            .forEach((textarea) => instances[textarea.id]?.updateElement())
    }

    private stateLoading(): void {
        this.modal
            .querySelectorAll(`${BODY_SELECTOR} > div.alert`)
            .forEach((alert) => alert.remove())
        this.toggleLoading(true)

        this.modal.querySelectorAll('input, button, .select2, textarea').forEach((element) => {
            element.classList.add(DISABLED_CLASS)
            element.setAttribute('disabled', 'disabled')
        })
    }

    private stateReady(): void {
        this.toggleLoading(false)

        this.modal.querySelectorAll(`.${DISABLED_CLASS}`).forEach((element) => {
            element.removeAttribute('disabled')
            element.classList.remove(DISABLED_CLASS)
        })
    }

    private toggleLoading(loading: boolean): void {
        this.find(LOADING_SELECTOR).style.display = loading ? 'block' : 'none'
        this.getBodyElement().style.display = loading ? 'none' : 'block'
    }

    private find(selector: string): HTMLElement {
        return this.modal.querySelector<HTMLElement>(selector)!
    }

    private readonly onKeyDown = (event: KeyboardEvent): void => {
        if (event.key !== 'Enter' || event.shiftKey) return

        const submitButton = this.modal.querySelector<HTMLElement>(SUBMIT_SELECTOR)
        const target = event.target as HTMLElement
        if (!submitButton || INTERACTIVE_ELEMENTS.includes(target.nodeName.toLowerCase())) return

        event.preventDefault()
        submitButton.click()
    }
}

function createAjaxModal(selector: string): AjaxModal | null {
    const element = document.querySelector<HTMLElement>(selector)

    return element ? new AjaxModal(element) : null
}

const ajaxModal = createAjaxModal('#ajax-modal')
export const pickFileModal = createAjaxModal('#pick-file-server-modal')

export default ajaxModal
