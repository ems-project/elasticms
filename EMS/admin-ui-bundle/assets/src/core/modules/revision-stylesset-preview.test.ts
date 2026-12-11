import { afterEach, describe, expect, it, vi } from 'vitest'
import RevisionStylesSetPreview from './revision-stylesset-preview.ts'

const createIframe = (): HTMLIFrameElement => {
    document.body.innerHTML = '<iframe data-iframe-body=""></iframe>'
    return document.querySelector<HTMLIFrameElement>('iframe')!
}

const dispatchMessage = (iframe: HTMLIFrameElement, data: unknown): void => {
    window.dispatchEvent(
        new MessageEvent('message', {
            data,
            source: iframe.contentWindow
        })
    )
}

const mockComputedStyle = (values: Record<string, string>): void => {
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        getPropertyValue: (property: string) => values[property] ?? ''
    } as CSSStyleDeclaration)
}

const mockScrollHeight = (iframe: HTMLIFrameElement, value: number): void => {
    Object.defineProperty(iframe.contentWindow!.document.documentElement, 'scrollHeight', {
        value,
        configurable: true
    })
}

describe('RevisionStylesSetPreview', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('initializes each matching iframe only once', () => {
        document.body.innerHTML = `
            <iframe data-iframe-body="first"></iframe>
            <iframe></iframe>
            <div><iframe data-iframe-body="second"></iframe></div>
        `
        const module = new RevisionStylesSetPreview()
        const addEventListener = vi.spyOn(window, 'addEventListener')

        module.load(document)
        module.load(document)

        expect(addEventListener).toHaveBeenCalledTimes(2)
        expect(addEventListener).toHaveBeenCalledWith('message', expect.any(Function))
    })

    it('only initializes iframes inside the given target', () => {
        document.body.innerHTML = `
            <iframe data-iframe-body="outside"></iframe>
            <div id="target"><iframe data-iframe-body="inside"></iframe></div>
        `
        const addEventListener = vi.spyOn(window, 'addEventListener')

        new RevisionStylesSetPreview().load(document.querySelector<HTMLElement>('#target')!)

        expect(addEventListener).toHaveBeenCalledOnce()
    })

    it('ignores messages from another window', () => {
        const iframe = createIframe()
        const postMessage = vi.spyOn(iframe.contentWindow!, 'postMessage')
        new RevisionStylesSetPreview().load(document)

        window.dispatchEvent(new MessageEvent('message', { data: 'ready', source: window }))

        expect(postMessage).not.toHaveBeenCalled()
    })

    it('ignores messages when the iframe has no content window', () => {
        const iframe = createIframe()
        const log = vi.spyOn(console, 'log').mockImplementation(() => {})
        new RevisionStylesSetPreview().load(document)
        Object.defineProperty(iframe, 'contentWindow', { value: null, configurable: true })

        window.dispatchEvent(new MessageEvent('message', { data: 'unsupported', source: null }))

        expect(log).not.toHaveBeenCalled()
    })

    it('sends the parsed body and adds a parent target to links without target', () => {
        const iframe = createIframe()
        iframe.dataset.iframeBody = `
            <a id="plain" href="/plain">Plain</a>
            <a id="blank" href="/blank" target="_blank">Blank</a>
        `
        const postMessage = vi
            .spyOn(iframe.contentWindow!, 'postMessage')
            .mockImplementation(() => {})
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'ready')

        expect(postMessage).toHaveBeenCalledOnce()
        expect(postMessage.mock.calls[0][1]).toBe('*')
        const body = String(postMessage.mock.calls[0][0])
        const preview = new DOMParser().parseFromString(body, 'text/html')
        expect(preview.querySelector('#plain')?.getAttribute('target')).toBe('_parent')
        expect(preview.querySelector('#blank')?.getAttribute('target')).toBe('_blank')
    })

    it('uses an empty body when the body attribute is missing', () => {
        const iframe = createIframe()
        const postMessage = vi
            .spyOn(iframe.contentWindow!, 'postMessage')
            .mockImplementation(() => {})
        new RevisionStylesSetPreview().load(document)
        iframe.removeAttribute('data-iframe-body')

        dispatchMessage(iframe, 'ready')

        expect(postMessage).toHaveBeenCalledWith('<html><head></head><body></body></html>', '*')
    })

    it('resizes the iframe using the document and box dimensions', () => {
        const iframe = createIframe()
        mockScrollHeight(iframe, 120)
        mockComputedStyle({
            'border-top-width': '1px',
            'border-bottom-width': '2px',
            'padding-top': '3px',
            'padding-bottom': '4px'
        })
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'resize')

        expect(window.getComputedStyle).toHaveBeenCalledWith(iframe)
        expect(iframe.height).toBe('130')
    })

    it('treats missing box dimensions as zero', () => {
        const iframe = createIframe()
        mockScrollHeight(iframe, 120)
        mockComputedStyle({ 'padding-top': '5px' })
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'resize')

        expect(iframe.height).toBe('125')
    })

    it('logs unknown message types', () => {
        const iframe = createIframe()
        const log = vi.spyOn(console, 'log').mockImplementation(() => {})
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'unsupported')

        expect(log).toHaveBeenCalledWith('Unknown event type: unsupported')
    })
})
