import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createModal } from '../adapters/bootstrap.ts'
import { AjaxModal } from './ajax-modal.ts'

const bsModal = vi.hoisted(() => ({ show: vi.fn(), hide: vi.fn() }))
vi.mock('../adapters/bootstrap.ts', () => ({ createModal: vi.fn(() => bsModal) }))

const modalHtml = (id: string): string => `
    <div id="${id}">
        <div class="modal-dialog modal-md">
            <h4 class="modal-title"></h4>
            <button class="btn-close"></button>
            <div class="modal-loading"></div>
            <div class="ajax-modal-body" style="display: none"></div>
            <div class="ajax-modal-footer"></div>
        </div>
    </div>`

const FORM = '<form><input name="title" value="Hello"><textarea name="text"></textarea></form>'
const SUBMIT = '<button id="ajax-modal-submit">Save</button>'

describe('AjaxModal', () => {
    const fetchMock = vi.fn<typeof fetch>()
    let element: HTMLElement
    let modal: AjaxModal
    let addListener: MockInstance<typeof document.addEventListener>

    const find = <T extends HTMLElement>(selector: string): T => element.querySelector<T>(selector)!

    const respond = (json: object, url = '/form'): void => {
        fetchMock.mockResolvedValueOnce({
            ok: true,
            url,
            json: () => Promise.resolve(json)
        } as Response)
    }

    const load = async (json: object, callback?: () => void): Promise<void> => {
        respond(json)
        modal.load({ url: '/form' }, callback)
        await vi.waitFor(() => expect(find('.modal-loading').style.display).toBe('none'))
    }

    const press = (target: HTMLElement, init: KeyboardEventInit = {}): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
            ...init
        })
        target.dispatchEvent(event)
        return event
    }

    beforeEach(() => {
        vi.stubGlobal('fetch', fetchMock)
        vi.spyOn(console, 'error').mockImplementation(() => {})
        addListener = vi.spyOn(document, 'addEventListener')
        document.body.innerHTML = modalHtml('modal')
        element = document.getElementById('modal')!
        modal = new AjaxModal(element)
    })

    afterEach(() => {
        addListener.mock.calls.forEach(([type, listener]) =>
            document.removeEventListener(type, listener)
        )
        fetchMock.mockReset()
        vi.clearAllMocks()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it('dispatches ajax-modal-close when bootstrap hides the modal', () => {
        const onClose = vi.fn()
        element.addEventListener('ajax-modal-close', onClose)
        element.dispatchEvent(new Event('hide.bs.modal'))

        expect(onClose).toHaveBeenCalledOnce()
    })

    it('exposes the body and closes', () => {
        expect(modal.modal).toBe(element)
        expect(modal.getBodyElement()).toBe(find('.ajax-modal-body'))

        modal.close()
        expect(bsModal.hide).toHaveBeenCalledOnce()
    })

    describe('load', () => {
        it('shows a loading modal with the title and size', () => {
            fetchMock.mockReturnValue(new Promise(() => {}))
            modal.load({ url: '/form', title: '<i></i> Edit', size: 'lg' })

            expect(bsModal.show).toHaveBeenCalledOnce()
            expect(find('.modal-title').innerHTML).toBe('<i></i> Edit')
            expect(find('.modal-dialog').className).toBe('modal-dialog modal-lg')
            expect(find('.modal-loading').style.display).toBe('block')
            expect(find('.ajax-modal-body').style.display).toBe('none')
            expect(find<HTMLButtonElement>('.btn-close').disabled).toBe(true)
        })

        it('uses the medium size by default', () => {
            fetchMock.mockReturnValue(new Promise(() => {}))
            modal.load({ url: '/form', size: 'lg' })
            modal.load({ url: '/form' })

            expect(find('.modal-dialog').className).toBe('modal-dialog modal-md')
        })

        it('requests with GET, or POST when there is data', () => {
            fetchMock.mockReturnValue(new Promise(() => {}))
            modal.load({ url: '/get' })
            modal.load({ url: '/post', data: '{"id":1}' })

            expect(fetchMock.mock.calls).toMatchObject([
                ['/get', { method: 'GET' }],
                ['/post', { method: 'POST', body: '{"id":1}' }]
            ])
        })

        it('renders the response', async () => {
            const onDomAdded = vi.fn()
            const callback = vi.fn()
            document.addEventListener('ems:dom-added', onDomAdded, { once: true })
            const json = { modalTitle: 'Title', modalBody: FORM, modalFooter: SUBMIT }
            await load(json, callback)

            expect(find('.modal-title').textContent).toBe('Title')
            expect(find('.ajax-modal-body').style.display).toBe('block')
            expect(find('.ajax-modal-footer').innerHTML).toBe(SUBMIT)
            expect(find('input').classList.contains('ignore-ems-update')).toBe(true)
            expect(find<HTMLButtonElement>('.btn-close').disabled).toBe(false)
            expect(onDomAdded.mock.calls[0][0].detail).toEqual({ target: element })
            expect(callback).toHaveBeenCalledExactlyOnceWith(json, element)
        })

        it('clears the previous content', async () => {
            await load({ modalTitle: 'Title', modalBody: FORM, modalFooter: SUBMIT })
            await load({})

            expect(find('.modal-title').textContent).toBe('')
            expect(find('.ajax-modal-body').innerHTML).toBe('')
            expect(find('.ajax-modal-footer [data-bs-dismiss="modal"]').textContent).toBe('Close')
        })

        it('runs the callback before closing on modalClose', async () => {
            const callback = vi.fn(() => expect(bsModal.hide).not.toHaveBeenCalled())
            await load({ modalClose: true, modalBody: 'ignored' }, callback)

            expect(callback).toHaveBeenCalledOnce()
            expect(bsModal.hide).toHaveBeenCalledOnce()
            expect(find('.ajax-modal-body').textContent).toBe('')
        })

        it('closes without a callback', async () => {
            await load({ modalClose: true })

            expect(bsModal.hide).toHaveBeenCalledOnce()
        })

        it.each([
            ['a failed response', () => Promise.resolve({ ok: false, status: 500 } as Response)],
            ['a network error', () => Promise.reject(new Error('offline'))]
        ])('shows an error on %s', async (_, response) => {
            await load({ modalBody: FORM, modalFooter: SUBMIT })
            fetchMock.mockImplementationOnce(response)
            modal.load({ url: '/form' })

            await vi.waitFor(() =>
                expect(find('.alert-danger').textContent).toBe('Error loading ...')
            )
            expect(find('.ajax-modal-body').style.display).toBe('block')
            expect(find('.modal-loading').style.display).toBe('none')
            expect(find('form')).toBeNull()
            expect(find('#ajax-modal-submit')).toBeNull()
            expect(find<HTMLButtonElement>('.btn-close').disabled).toBe(false)
        })
    })

    describe('messages', () => {
        it.each([
            ['warning', 'alert-warning'],
            ['error', 'alert-danger'],
            ['info', 'alert-info'],
            ['success', 'alert-success']
        ])('prints a %s message', async (type, className) => {
            await load({ modalBody: '<p>Body</p>', modalMessages: [{ [type]: 'one\ntwo' }] })
            const alert = find('.ajax-modal-body').firstElementChild!

            expect(alert.className).toBe(`alert ${className}`)
            expect(alert.innerHTML).toBe('one<br>two')
        })

        it('removes old messages on submit', async () => {
            await load({ modalBody: FORM, modalMessages: [{ error: 'Invalid' }] })
            respond({ modalClose: true })
            modal.submitForm('/form')

            expect(find('.alert')).toBeNull()
        })
    })

    describe('submit', () => {
        const submitted = (): [unknown, Record<string, unknown>] => {
            const [url, options] = fetchMock.mock.calls[1]
            expect(options!.method).toBe('POST')
            return [url, Object.fromEntries(options!.body as FormData)]
        }

        it('posts the form to the response url', async () => {
            const callback = vi.fn()
            await load({ modalBody: FORM }, callback)
            respond({ modalClose: true })
            const event = new Event('submit', { cancelable: true })
            find('form').dispatchEvent(event)

            expect(event.defaultPrevented).toBe(true)
            expect(find<HTMLTextAreaElement>('textarea').disabled).toBe(true)
            expect(submitted()).toEqual(['/form', { title: 'Hello', text: '' }])
            await vi.waitFor(() => expect(callback).toHaveBeenCalledTimes(2))
        })

        it('posts the form with the submit button', async () => {
            await load({ modalBody: FORM, modalFooter: SUBMIT })
            respond({ modalClose: true })
            find('#ajax-modal-submit').click()

            expect(submitted()).toEqual(['/form', { title: 'Hello', text: '' }])
        })

        it('keeps the form after a failed submit', async () => {
            await load({ modalTitle: 'Title', modalBody: FORM, modalFooter: SUBMIT })
            fetchMock.mockRejectedValueOnce(new Error('offline'))
            find('#ajax-modal-submit').click()

            await vi.waitFor(() => expect(find('.alert-danger')).not.toBeNull())
            expect(find('.ajax-modal-body').style.display).toBe('block')
            expect(find('.modal-title').textContent).toBe('Title')
            expect(find<HTMLInputElement>('input').value).toBe('Hello')
            expect(find<HTMLInputElement>('input').disabled).toBe(false)
            expect(find<HTMLButtonElement>('#ajax-modal-submit').disabled).toBe(false)
        })

        it('updates the ckeditor fields of the modal first', async () => {
            await load({
                modalBody:
                    '<form><textarea id="body" name="body"></textarea><textarea></textarea></form>',
                modalFooter: SUBMIT
            })
            const other = { updateElement: vi.fn() }
            const body = {
                updateElement: () => {
                    find<HTMLTextAreaElement>('#body').value = '<p>Edited</p>'
                }
            }
            vi.stubGlobal('CKEDITOR', { instances: { body, other } })
            respond({ modalClose: true })
            find('#ajax-modal-submit').click()

            expect(submitted()).toEqual(['/form', { body: '<p>Edited</p>' }])
            expect(other.updateElement).not.toHaveBeenCalled()
        })

        it('does not submit with enter after closing', async () => {
            await load({ modalBody: '<p>Text</p>', modalFooter: SUBMIT })
            element.dispatchEvent(new Event('hide.bs.modal'))

            expect(press(document.body).defaultPrevented).toBe(false)
            expect(fetchMock).toHaveBeenCalledOnce()
        })

        it('submits with enter outside an interactive element', async () => {
            await load({ modalBody: `<p>Text</p>${FORM}`, modalFooter: SUBMIT })
            const onClick = vi.fn((event: Event) => event.stopImmediatePropagation())
            element.addEventListener('click', onClick, { capture: true })

            expect(press(find('input')).defaultPrevented).toBe(false)
            expect(press(find('p'), { shiftKey: true }).defaultPrevented).toBe(false)
            expect(press(find('p'), { key: 'a' }).defaultPrevented).toBe(false)
            expect(onClick).not.toHaveBeenCalled()

            expect(press(find('p')).defaultPrevented).toBe(true)
            expect(onClick).toHaveBeenCalledOnce()
        })

        it('ignores enter when the submit button is gone', async () => {
            await load({ modalBody: '<p>Text</p>', modalFooter: SUBMIT })
            find('#ajax-modal-submit').remove()

            expect(press(find('p')).defaultPrevented).toBe(false)
        })
    })

    describe('shared modals', () => {
        beforeEach(() => vi.resetModules())

        it('are created from the page', async () => {
            document.body.innerHTML = modalHtml('ajax-modal') + modalHtml('pick-file-server-modal')
            const { default: ajaxModal, pickFileModal } = await import('./ajax-modal.ts')

            expect(ajaxModal!.modal.id).toBe('ajax-modal')
            expect(pickFileModal!.modal.id).toBe('pick-file-server-modal')
        })

        it('are null when missing', async () => {
            const { default: ajaxModal, pickFileModal } = await import('./ajax-modal.ts')

            expect(ajaxModal).toBeNull()
            expect(pickFileModal).toBeNull()
            expect(createModal).toHaveBeenCalledOnce()
        })
    })
})
