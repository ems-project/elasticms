import type { EmsModule } from '../types/ems-module'
import ajaxRequest from '../components/ajaxRequest'
import { FileUploader } from '../components/FileUploader'
import { dispatchChangeEvent, dispatchEmsEvent } from '../helpers/events'
import PickFileFromServer from '../helpers/pickFileFromServer'

const ROW_SELECTOR = '.file-uploader-row'
const INPUT_SELECTOR = '.file-uploader-input'
const CLEAR_SELECTOR = '.clear-asset-button'
const EXTRACT_SELECTOR = '.extract-file-info'
const VIEW_SELECTOR = '.view-asset-button'
const UPLOAD_TAB_SELECTOR = '.asset-upload-tab'
const PREVIEW_TAB_SELECTOR = '.asset-preview-tab'
const LIST_TAB_SELECTOR = '.asset-list-tab'
const HASH_SELECTOR = '.sha1'
const NAME_SELECTOR = '.name'
const CONTENT_SELECTOR = '.content'

interface Asset {
    hash: string
    type: string
    name: string
}

interface ServerAsset {
    sha1: string
    mimetype: string
    filename: string
    view_url: string
    preview_url: string
}

interface MetaData {
    date?: string | null
    author?: string | null
    language?: string | null
    content?: string | null
    title?: string | null
}

export default class FormFile implements EmsModule {
    load(target: Document | HTMLElement): void {
        new PickFileFromServer().load(target)
        target.querySelectorAll<HTMLElement>(ROW_SELECTOR).forEach((row) => this.loadRow(row))
    }

    private loadRow(row: HTMLElement): void {
        row.addEventListener('updateAssetData', (event) => {
            const data = (event as CustomEvent<ServerAsset>).detail
            this.setAsset(row, { hash: data.sha1, type: data.mimetype, name: data.filename })
            this.assetReady(row, data.view_url, data.preview_url)
        })
        row.querySelectorAll<HTMLElement>(EXTRACT_SELECTOR).forEach((button) => {
            button.addEventListener('click', () => this.extract(row, true))
        })
        row.querySelectorAll<HTMLElement>(CLEAR_SELECTOR).forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                this.clear(row)
            })
        })
        row.querySelectorAll<HTMLInputElement>(INPUT_SELECTOR).forEach((input) => {
            input.addEventListener('change', () => this.uploadFiles(row, input.files))
        })

        row.addEventListener('dragover', (event) => this.stopEvent(event))
        row.addEventListener('dragleave', (event) => this.stopEvent(event))
        row.addEventListener('drop', (event) => {
            this.stopEvent(event)
            this.uploadFiles(row, event.dataTransfer?.files)
        })
    }

    private stopEvent(event: Event): void {
        event.stopPropagation()
        event.preventDefault()
    }

    private clear(row: HTMLElement): void {
        this.setValue(row, INPUT_SELECTOR, '')
        this.setAsset(row)
        this.setProgress(row, '', '', 0)
        this.showTab(row, UPLOAD_TAB_SELECTOR)
        dispatchChangeEvent(row)
    }

    private uploadFiles(row: HTMLElement, fileList?: FileList | null): void {
        const files = Array.from(fileList ?? [])
        if (files.length === 0) {
            return
        }

        const template = row.dataset.multiple
        if (template === undefined) {
            this.upload(row, files[0])
            return
        }

        const listTab = row.querySelector<HTMLElement>(LIST_TAB_SELECTOR)
        const list = listTab?.querySelector<HTMLElement>('ol')
        if (!listTab || !list) {
            return
        }

        listTab.classList.remove('hidden')
        row.querySelectorAll(
            `.tab-pane${UPLOAD_TAB_SELECTOR}, .tab-pane${PREVIEW_TAB_SELECTOR}`
        ).forEach((tab) => tab.classList.add('hidden'))
        files.forEach((file) => this.upload(this.addItem(list, template), file))
    }

    private addItem(list: HTMLElement, template: string): HTMLElement {
        const index = Number(list.dataset.fileListIndex ?? 0)
        list.dataset.fileListIndex = String(index + 1)

        const element = document.createElement('template')
        element.innerHTML = template.replaceAll('__name__', String(index))
        const item = element.content.firstElementChild as HTMLElement
        list.append(item)
        dispatchEmsEvent('ems:dom-added', { target: item })

        return item
    }

    private upload(container: HTMLElement, file: File): void {
        const { hashAlgo, initUpload } = document.body.dataset

        this.showTab(container, UPLOAD_TAB_SELECTOR)
        new FileUploader({
            file,
            algo: hashAlgo,
            initUrl: initUpload as string,
            onHashAvailable: (hash, type = '', name = '') =>
                this.setAsset(container, { hash, type, name }),
            onProgress: (status, progress, remaining) =>
                this.setProgress(container, status, remaining, progress),
            onUploaded: (assetUrl, previewUrl) => this.assetReady(container, assetUrl, previewUrl),
            onError: (message, code) => {
                this.setAsset(container)
                this.setProgress(
                    container,
                    message,
                    code === undefined ? '' : `Error code : ${code}`,
                    0
                )
            }
        })
    }

    private assetReady(container: HTMLElement, viewUrl: string, previewUrl: string): void {
        container.querySelectorAll<HTMLAnchorElement>(VIEW_SELECTOR).forEach((link) => {
            link.href = viewUrl
        })
        container
            .querySelectorAll<HTMLImageElement>(`${PREVIEW_TAB_SELECTOR} img`)
            .forEach((image) => {
                image.src = previewUrl
            })
        this.toggleButtons(container, true)
        this.showTab(container, PREVIEW_TAB_SELECTOR)

        if (
            container.dataset.metaFields !== undefined &&
            container.querySelector(CONTENT_SELECTOR)
        ) {
            this.extract(container)
        } else {
            dispatchChangeEvent(container)
        }
    }

    private extract(container: HTMLElement, forced = false): void {
        const { fileExtract, fileExtractForced } = document.body.dataset
        const pattern = forced ? fileExtractForced : fileExtract
        const hash = this.getValue(container, HASH_SELECTOR)
        if (!pattern || !hash) {
            return
        }

        const url = pattern
            .replaceAll('__file_identifier__', encodeURIComponent(hash))
            .replaceAll(
                '__file_name__',
                encodeURIComponent(this.getValue(container, NAME_SELECTOR))
            )

        this.setProgress(container, 'Extracting information from asset...', '')
        this.showTab(container, UPLOAD_TAB_SELECTOR)

        const request = ajaxRequest.get(url)
        request.success((response: MetaData) => this.setMetaData(container, response))
        request.always(() => {
            this.setProgress(container, '', '')
            this.showTab(container, PREVIEW_TAB_SELECTOR)
            dispatchChangeEvent(container)
        })
    }

    private setAsset(container: HTMLElement, asset?: Asset): void {
        this.setValue(container, HASH_SELECTOR, asset?.hash)
        this.setValue(container, '.type', asset?.type)
        this.setValue(container, NAME_SELECTOR, asset?.name)
        this.setValue(container, '.resized-image-hash', '')
        this.setText(container, '.asset-hash-signature', asset?.hash ?? '')
        this.setMetaData(container, {})
        this.toggleButtons(container, false)
    }

    private setMetaData(container: HTMLElement, metaData: MetaData): void {
        this.setValue(container, '.date', metaData.date)
        this.setValue(container, '.author', metaData.author)
        this.setValue(container, '.language', metaData.language)
        this.setValue(container, CONTENT_SELECTOR, metaData.content)
        this.setValue(container, '.title', metaData.title)
    }

    private toggleButtons(container: HTMLElement, enabled: boolean): void {
        container.querySelectorAll(`${VIEW_SELECTOR}, ${CLEAR_SELECTOR}`).forEach((button) => {
            button.classList.toggle('disabled', !enabled)
        })
    }

    private showTab(container: HTMLElement, selector: string): void {
        container
            .querySelectorAll(`${UPLOAD_TAB_SELECTOR}, ${PREVIEW_TAB_SELECTOR}`)
            .forEach((tab) => {
                const visible = tab.matches(selector)
                tab.classList.toggle('hidden', !visible)
                tab.classList.toggle('active', visible)
            })
    }

    private setProgress(
        container: HTMLElement,
        text: string,
        detail: string,
        progress?: number
    ): void {
        this.setText(container, '.progress-text', text)
        this.setText(container, '.progress-number', detail)
        if (progress === undefined) {
            return
        }
        container.querySelectorAll<HTMLElement>('.progress-bar').forEach((bar) => {
            bar.style.width = `${Math.round(progress * 100)}%`
        })
    }

    private setText(container: HTMLElement, selector: string, text: string): void {
        container.querySelectorAll(selector).forEach((element) => {
            element.textContent = text
        })
    }

    private getValue(container: HTMLElement, selector: string): string {
        return container.querySelector<HTMLInputElement>(selector)?.value ?? ''
    }

    private setValue(container: HTMLElement, selector: string, value?: string | null): void {
        container.querySelectorAll<HTMLInputElement>(selector).forEach((input) => {
            input.value = value ?? ''
        })
    }
}
