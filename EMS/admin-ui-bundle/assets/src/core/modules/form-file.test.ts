import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FormFile from './form-file'
import { getRequest } from '../helpers/request'
import { FileUploader } from '../components/FileUploader'

vi.mock('../helpers/request', () => ({ getRequest: vi.fn() }))
vi.mock('../components/FileUploader', () => ({ FileUploader: vi.fn() }))
vi.mock('../helpers/pickFileFromServer', () => ({
    default: class {
        load(): void {}
    }
}))

type Options = ConstructorParameters<typeof FileUploader>[0]

const META_FIELDS = ['date', 'author', 'language', 'content', 'title']
const TABS = `
    <div class="tab-pane asset-upload-tab active">
        <span class="progress-text"></span><span class="progress-number"></span>
        <div class="progress-bar"></div>
    </div>
    <div class="tab-pane asset-preview-tab hidden"><img></div>
`
const ITEM = `
    <li id="item-__name__">
        <input class="sha1"><div class="asset-upload-tab"></div>
        <div class="asset-preview-tab hidden"></div>
    </li>
`

const find = <T extends HTMLElement = HTMLElement>(selector: string): T =>
    document.querySelector(selector) as T
const value = (name: string): string => find<HTMLInputElement>(`.${name}`).value
const uploader = (index = 0): Options => vi.mocked(FileUploader).mock.calls[index][0]
const file = (name: string): File => new File(['x'], name, { type: 'text/plain' })

const drop = (files?: File[]): Event => {
    const event = new Event('drop', { bubbles: true, cancelable: true })
    Object.assign(event, { dataTransfer: files ? { files } : null })
    find('.file-uploader-row').dispatchEvent(event)
    return event
}

describe('FormFile', () => {
    const onChange = vi.fn()

    const render = (attributes = '', content = TABS): void => {
        const inputs = ['sha1', 'type', 'name', 'resized-image-hash', ...META_FIELDS]
            .map((name) => `<input class="${name}" value="old">`)
            .join('')
        document.body.innerHTML = `
            <form><div class="file-uploader-row" ${attributes}>
                <div class="asset-hash-signature">old</div>${inputs}${content}
                <input type="file" class="file-uploader-input">
                <button type="button" class="extract-file-info"></button>
                <a href="#" class="view-asset-button disabled"></a>
                <a href="#" class="clear-asset-button disabled"></a>
            </div></form>
        `
        find('form').addEventListener('ems:change', onChange)
        new FormFile().load(document)
    }

    const mockExtract = (response: object): void => {
        vi.mocked(getRequest).mockResolvedValue({ success: true, ...response })
    }

    beforeEach(() => {
        document.body.dataset.hashAlgo = 'sha1'
        document.body.dataset.initUpload = '/init'
        document.body.dataset.fileExtract = '/extract/__file_identifier__?name=__file_name__'
        document.body.dataset.fileExtractForced = '/forced/__file_identifier__?name=__file_name__'
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('uploads only the first dropped file for a single field', () => {
        render()

        expect(drop([file('a.txt'), file('b.txt')]).defaultPrevented).toBe(true)

        expect(FileUploader).toHaveBeenCalledOnce()
        expect(uploader()).toMatchObject({ algo: 'sha1', initUrl: '/init' })
        expect(uploader().file.name).toBe('a.txt')
    })

    it('uploads the selected file', () => {
        render()
        const input = find<HTMLInputElement>('.file-uploader-input')
        Object.defineProperty(input, 'files', { value: [file('a.txt')] })

        input.dispatchEvent(new Event('change'))

        expect(uploader().file.name).toBe('a.txt')
    })

    it('ignores empty drops and prevents the default drag behavior', () => {
        render()

        drop()
        drop([])
        const events = ['dragover', 'dragleave'].map((type) => {
            const event = new Event(type, { cancelable: true })
            find('.file-uploader-row').dispatchEvent(event)
            return event.defaultPrevented
        })

        expect(events).toEqual([true, true])
        expect(FileUploader).not.toHaveBeenCalled()
    })

    it('fills the fields and shows the preview once uploaded', () => {
        render()
        drop([file('a.txt')])

        uploader().onHashAvailable?.('hash', 'text/plain', 'a.txt')
        expect(['sha1', 'type', 'name'].map(value)).toEqual(['hash', 'text/plain', 'a.txt'])
        expect(['resized-image-hash', ...META_FIELDS].map(value).join('')).toBe('')
        expect(find('.asset-hash-signature').textContent).toBe('hash')

        uploader().onProgress?.('Uploading', 0.456, '3 s')
        expect(find('.progress-bar').style.width).toBe('46%')
        expect(find('.progress-text').textContent).toBe('Uploading')
        expect(find('.progress-number').textContent).toBe('3 s')
        expect(onChange).not.toHaveBeenCalled()

        uploader().onUploaded?.('/view', '/preview')
        expect(find('.view-asset-button').getAttribute('href')).toBe('/view')
        expect(find('img').getAttribute('src')).toBe('/preview')
        expect(document.querySelector('a.disabled')).toBeNull()
        expect(find('.asset-preview-tab').className).toBe('tab-pane asset-preview-tab active')
        expect(find('.asset-upload-tab').className).toBe('tab-pane asset-upload-tab hidden')
        expect(onChange).toHaveBeenCalledOnce()
    })

    it('uses empty values when the type and name are unknown', () => {
        render()
        drop([file('a.txt')])

        uploader().onHashAvailable?.('hash')

        expect(['sha1', 'type', 'name'].map(value)).toEqual(['hash', '', ''])
    })

    it('resets the fields and shows the error when the upload fails', () => {
        render()
        drop([file('a.txt')])
        uploader().onHashAvailable?.('hash', 'text/plain', 'a.txt')

        uploader().onError?.('Failed', 500)
        expect(value('sha1')).toBe('')
        expect(find('.progress-bar').style.width).toBe('0%')
        expect(find('.progress-text').textContent).toBe('Failed')
        expect(find('.progress-number').textContent).toBe('Error code : 500')

        uploader().onError?.('Failed')
        expect(find('.progress-number').textContent).toBe('')
    })

    it('clears the asset', () => {
        render()

        const event = new MouseEvent('click', { bubbles: true, cancelable: true })
        find('.clear-asset-button').dispatchEvent(event)

        expect(event.defaultPrevented).toBe(true)
        expect(['sha1', 'type', 'name', 'content'].map(value).join('')).toBe('')
        expect(find('.asset-upload-tab').classList.contains('active')).toBe(true)
        expect(onChange).toHaveBeenCalledOnce()
    })

    it('extracts the meta data of a file picked from the server', async () => {
        mockExtract({ content: 'text', title: 'Title', author: null })
        render('data-meta-fields')

        find('.file-uploader-row').dispatchEvent(
            new CustomEvent('updateAssetData', {
                detail: {
                    sha1: 'hash',
                    mimetype: 'application/pdf',
                    filename: 'a & b.pdf',
                    view_url: '/view',
                    preview_url: '/preview'
                }
            })
        )

        expect(getRequest).toHaveBeenCalledWith('/extract/hash?name=a%20%26%20b.pdf')
        await vi.waitFor(() => expect(onChange).toHaveBeenCalledOnce())
        expect(META_FIELDS.map(value)).toEqual(['', '', '', 'text', 'Title'])
        expect(find('.asset-preview-tab').classList.contains('active')).toBe(true)
    })

    it('shows the preview again when the extraction fails', async () => {
        vi.mocked(getRequest).mockResolvedValue({ success: false })
        render()

        find('.extract-file-info').click()
        expect(find('.asset-upload-tab').classList.contains('active')).toBe(true)

        await vi.waitFor(() => expect(onChange).toHaveBeenCalledOnce())
        expect(find('.asset-preview-tab').classList.contains('active')).toBe(true)
        expect(value('title')).toBe('old')
    })

    it('forces the extraction with the extract button', () => {
        mockExtract({})
        render()

        find('.extract-file-info').click()

        expect(getRequest).toHaveBeenCalledWith('/forced/old?name=old')
    })

    it('does not extract without a file', () => {
        render()
        find('.sha1').remove()

        find('.extract-file-info').click()

        expect(getRequest).not.toHaveBeenCalled()
    })

    describe('multiple', () => {
        const renderMultiple = (list: string): void => {
            render('', TABS + list)
            find('.file-uploader-row').dataset.multiple = ITEM
        }

        it('adds and uploads an item for each file', () => {
            const added: string[] = []
            const onAdded = (event: DocumentEventMap['ems:dom-added']): void => {
                added.push(event.detail.target.id)
            }
            document.addEventListener('ems:dom-added', onAdded)
            renderMultiple(
                '<div class="asset-list-tab hidden"><ol data-file-list-index="2"></ol></div>'
            )

            drop([file('a.txt'), file('b.txt')])
            document.removeEventListener('ems:dom-added', onAdded)

            expect(added).toEqual(['item-2', 'item-3'])
            expect(find('ol').dataset.fileListIndex).toBe('4')
            expect(find('.asset-list-tab').classList.contains('hidden')).toBe(false)
            expect(find('.tab-pane.asset-upload-tab').classList.contains('hidden')).toBe(true)

            uploader(1).onHashAvailable?.('hash')
            uploader(1).onUploaded?.('/view', '/preview')
            expect(find<HTMLInputElement>('#item-2 .sha1').value).toBe('')
            expect(find<HTMLInputElement>('#item-3 .sha1').value).toBe('hash')
            expect(onChange).toHaveBeenCalledOnce()
        })

        it('starts at zero without a list index', () => {
            renderMultiple('<div class="asset-list-tab"><ol></ol></div>')

            drop([file('a.txt')])

            expect(document.getElementById('item-0')).not.toBeNull()
        })

        it('does nothing without a list', () => {
            renderMultiple('')

            drop([file('a.txt')])

            expect(FileUploader).not.toHaveBeenCalled()
        })
    })
})
