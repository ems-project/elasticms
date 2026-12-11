import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = 'iframe[data-iframe-body]'
const BOX_PROPERTIES = ['border-top-width', 'border-bottom-width', 'padding-top', 'padding-bottom']

export default class RevisionStylesSetPreview implements EmsModule {
    private readonly initializedIframes = new WeakSet<HTMLIFrameElement>()

    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLIFrameElement>(SELECTOR).forEach((iframe) => {
            if (this.initializedIframes.has(iframe)) {
                return
            }

            this.initializedIframes.add(iframe)
            window.addEventListener('message', (event) => this.onMessage(iframe, event))
        })
    }

    private onMessage(iframe: HTMLIFrameElement, event: MessageEvent): void {
        const contentWindow = iframe.contentWindow
        if (!contentWindow || event.source !== contentWindow) {
            return
        }

        if (event.data === 'ready') {
            this.loadBody(iframe, contentWindow)
        } else if (event.data === 'resize') {
            this.adjustHeight(iframe, contentWindow)
        } else {
            console.log(`Unknown event type: ${event.data}`)
        }
    }

    private loadBody(iframe: HTMLIFrameElement, contentWindow: Window): void {
        const body = this.changeSelfTargetLinksToParent(iframe.dataset.iframeBody ?? '')
        contentWindow.postMessage(body, '*')
    }

    private adjustHeight(iframe: HTMLIFrameElement, contentWindow: Window): void {
        const computedStyle = window.getComputedStyle(iframe)
        const extraHeight = BOX_PROPERTIES.reduce(
            (height, property) =>
                height + (Number.parseInt(computedStyle.getPropertyValue(property), 10) || 0),
            0
        )

        iframe.height = String(contentWindow.document.documentElement.scrollHeight + extraHeight)
    }

    private changeSelfTargetLinksToParent(body: string): string {
        const dom = new DOMParser().parseFromString(body, 'text/html')
        Array.from(dom.getElementsByTagName('a')).forEach((link) => {
            if (!link.getAttribute('target')) {
                link.setAttribute('target', '_parent')
            }
        })

        return dom.documentElement.outerHTML
    }
}
