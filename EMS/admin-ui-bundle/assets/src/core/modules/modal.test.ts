import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Modal from './modal.ts'
import { showModal } from '../adapters/bootstrap.ts'
import type { AjaxModalCallback, AjaxModalOptions } from '../helpers/ajax-modal.ts'

const ajaxModal = vi.hoisted(() => ({
    load: vi.fn<(options: AjaxModalOptions, callback: AjaxModalCallback) => void>()
}))
const modals = vi.hoisted(() => ({ ajaxModal: null as unknown }))
vi.mock('../adapters/bootstrap.ts', () => ({ showModal: vi.fn() }))
vi.mock('../helpers/ajax-modal.ts', () => ({
    get default() {
        return modals.ajaxModal
    }
}))

describe('Modal', () => {
    const navigation = { reload: vi.fn() }

    const click = (selector: string): MouseEvent => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })
        document.querySelector(selector)!.dispatchEvent(event)
        return event
    }

    beforeEach(() => {
        modals.ajaxModal = ajaxModal
    })

    afterEach(() => {
        document.body.innerHTML = ''
        window.history.replaceState(null, '', '/')
        vi.clearAllMocks()
    })

    describe('field modal', () => {
        beforeEach(() => {
            document.body.innerHTML =
                '<div id="content_type_structure_fieldType_ems_title_modal_options"></div>'
        })

        it('opens the modal from the query string', () => {
            window.history.replaceState(null, '', '/?id=1&open=_ems_title_modal_options')
            new Modal(navigation).load(document)

            expect(showModal).toHaveBeenCalledExactlyOnceWith(document.body.firstElementChild)
        })

        it.each(['/', '/?open=1'])('opens nothing for %s', (url) => {
            window.history.replaceState(null, '', url)
            new Modal(navigation).load(document)

            expect(showModal).not.toHaveBeenCalled()
        })

        it('does not open again for elements added later', () => {
            window.history.replaceState(null, '', '/?open=_ems_title_modal_options')
            new Modal(navigation).load(document.body)

            expect(showModal).not.toHaveBeenCalled()
        })
    })

    describe('ajax links', () => {
        beforeEach(() => {
            document.body.innerHTML = `
                <a href="#" data-ajax-modal-url="/import" data-ajax-modal-size="lg">
                    <i class="fa fa-upload"></i> Import
                </a>`
        })

        it.each(['a', 'i'])('opens the ajax modal by clicking the %s', (selector) => {
            new Modal(navigation).load(document)

            expect(click(selector).defaultPrevented).toBe(true)
            expect(ajaxModal.load).toHaveBeenCalledExactlyOnceWith(
                { url: '/import', size: 'lg' },
                expect.any(Function)
            )
        })

        it('reloads the page only after success', () => {
            new Modal(navigation).load(document)
            click('a')
            const [, callback] = ajaxModal.load.mock.calls[0]

            callback({ modalBody: 'form' }, document.body)
            expect(navigation.reload).not.toHaveBeenCalled()

            callback({ success: true }, document.body)
            expect(navigation.reload).toHaveBeenCalledOnce()
        })

        it('does nothing without the modal on the page', () => {
            modals.ajaxModal = null
            new Modal().load(document)

            expect(click('a').defaultPrevented).toBe(true)
            expect(ajaxModal.load).not.toHaveBeenCalled()
        })
    })
})
