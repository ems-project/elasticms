import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FormFileBrowse from './form-file-browse.ts'

const pickFileModal = vi.hoisted(() => ({
    modal: undefined as unknown as HTMLElement,
    load: vi.fn(),
    close: vi.fn()
}))
const modals = vi.hoisted(() => ({ pickFileModal: null as unknown }))
vi.mock('../helpers/ajax-modal.ts', () => ({
    get pickFileModal() {
        return modals.pickFileModal
    }
}))

const row = (id: string): string => `
    <div class="file-uploader-row" id="${id}">
        <button type="button" class="file-browse-server" data-href="/files">Browse</button>
    </div>`

const fileLink = (name: string): string => `
    <div data-json='${JSON.stringify({ filename: name, sha1: 'abc' })}'>
        <a href="/download/${name}"><i class="fa fa-file"></i> ${name}</a>
    </div>`

describe('FormFileBrowse', () => {
    const onUpdate = vi.fn<(id: string, detail: unknown) => void>()
    const find = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!

    const click = (selector: string): MouseEvent => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })
        find(selector).dispatchEvent(event)
        return event
    }

    beforeEach(() => {
        document.body.innerHTML = `${row('first')}${row('second')}<div id="modal"></div>`
        document.querySelectorAll('.file-uploader-row').forEach((element) => {
            element.addEventListener('updateAssetData', (event) =>
                onUpdate(element.id, (event as CustomEvent).detail)
            )
        })
        pickFileModal.modal = find('#modal')
        modals.pickFileModal = pickFileModal
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('opens the file modal', () => {
        new FormFileBrowse().load(document)
        click('#first button')

        expect(pickFileModal.load).toHaveBeenCalledExactlyOnceWith({
            url: '/files',
            title: 'Browse',
            size: 'lg'
        })
    })

    it('sends the picked file to the row and closes the modal', () => {
        new FormFileBrowse().load(document)
        click('#first button')
        find('#modal').innerHTML = fileLink('a.pdf')

        expect(click('#modal a').defaultPrevented).toBe(true)
        expect(onUpdate).toHaveBeenCalledExactlyOnceWith('first', {
            filename: 'a.pdf',
            sha1: 'abc'
        })
        expect(pickFileModal.close).toHaveBeenCalledOnce()
    })

    it('picks a file by clicking its icon', () => {
        new FormFileBrowse().load(document)
        click('#first button')
        find('#modal').innerHTML = fileLink('a.pdf')

        expect(click('#modal i').defaultPrevented).toBe(true)
        expect(onUpdate).toHaveBeenCalledOnce()
    })

    it('only updates the row that was opened last', () => {
        new FormFileBrowse().load(document)
        click('#first button')
        click('#second button')
        find('#modal').innerHTML = fileLink('b.pdf')
        click('#modal a')

        expect(onUpdate.mock.calls.map(([id]) => id)).toEqual(['second'])
    })

    it('ignores other links in the modal', () => {
        new FormFileBrowse().load(document)
        click('#first button')
        find('#modal').innerHTML = '<a href="#page-2">2</a>'

        expect(click('#modal a').defaultPrevented).toBe(false)
        expect(onUpdate).not.toHaveBeenCalled()
        expect(pickFileModal.close).not.toHaveBeenCalled()
    })

    it('does nothing without the modal on the page', () => {
        modals.pickFileModal = null
        new FormFileBrowse().load(document)
        click('#first button')

        expect(pickFileModal.load).not.toHaveBeenCalled()
    })
})
