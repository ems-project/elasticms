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

    it('ignores messages from another window', () => {
        const iframe = createIframe()
        const postMessage = vi.spyOn(iframe.contentWindow!, 'postMessage')
        new RevisionStylesSetPreview().load(document)

        window.dispatchEvent(new MessageEvent('message', { data: 'ready', source: window }))

        expect(postMessage).not.toHaveBeenCalled()
    })

    it('sends the parsed body and adds a parent target to links', () => {
        const iframe = createIframe()
        iframe.dataset.iframeBody = `
            <a id="plain" href="/plain">Plain</a>
            <a href="/blank" target="_blank">Blank</a>
        `
        const postMessage = vi.spyOn(iframe.contentWindow!, 'postMessage').mockImplementation(
            () => {}
        )
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'ready')

        expect(postMessage).toHaveBeenCalledOnce()
        const body = String(postMessage.mock.calls[0][0])
        const documentPreview = new DOMParser().parseFromString(body, 'text/html')
        expect(documentPreview.querySelector('#plain')?.getAttribute('target')).toBe('_parent')
        expect(documentPreview.querySelector('[target="_blank"]')?.textContent).toBe('Blank')
    })

    it('uses an empty body when the body attribute is missing', () => {
        const iframe = document.createElement('iframe')
        document.body.appendChild(iframe)
        const postMessage = vi.spyOn(iframe.contentWindow!, 'postMessage').mockImplementation(
            () => {}
        )
        const module = new RevisionStylesSetPreview()

        Reflect.get(module, 'loadBody').call(module, iframe)

        expect(postMessage).toHaveBeenCalledWith('<html><head></head><body></body></html>', '*')
    })

    it('resizes the iframe using the document and box dimensions', () => {
        const iframe = createIframe()
        const contentWindow = iframe.contentWindow!
        Object.defineProperty(contentWindow.document.documentElement, 'scrollHeight', {
            value: 120,
            configurable: true
        })
        vi.spyOn(contentWindow, 'getComputedStyle').mockReturnValue({
            getPropertyValue: (property: string) =>
                ({
                    'border-top-width': '1px',
                    'border-bottom-width': '2px',
                    'padding-top': '3px',
                    'padding-bottom': '4px'
                })[property] ?? ''
        } as CSSStyleDeclaration)
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'resize')

        expect(iframe.height).toBe('130')
    })

    it('falls back to the document default view and handles a missing window', () => {
        const iframe = createIframe()
        const defaultView = iframe.contentDocument!.defaultView!
        const postMessage = vi.spyOn(defaultView, 'postMessage').mockImplementation(() => {})
        Object.defineProperty(iframe, 'contentWindow', {
            value: null,
            configurable: true
        })
        const module = new RevisionStylesSetPreview()

        Reflect.get(module, 'loadBody').call(module, iframe)

        expect(postMessage).toHaveBeenCalledWith('<html><head></head><body></body></html>', '*')

        Object.defineProperty(iframe, 'contentDocument', {
            value: null,
            configurable: true
        })
        expect(Reflect.get(module, 'contentWindow').call(module, iframe)).toBeNull()
        expect(() => Reflect.get(module, 'loadBody').call(module, iframe)).not.toThrow()
        expect(() => Reflect.get(module, 'adjustHeight').call(module, iframe)).not.toThrow()
    })

    it('logs unknown message types', () => {
        const iframe = createIframe()
        const log = vi.spyOn(console, 'log').mockImplementation(() => {})
        new RevisionStylesSetPreview().load(document)

        dispatchMessage(iframe, 'unsupported')

        expect(log).toHaveBeenCalledWith('Unknown event type: unsupported')
    })
})
