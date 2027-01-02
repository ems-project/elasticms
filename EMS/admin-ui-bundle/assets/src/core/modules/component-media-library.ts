import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = '.media-lib'

export default class ComponentMediaLibrary implements EmsModule {
    async load(target: Document | HTMLElement): Promise<void> {
        const elements = target.querySelectorAll<HTMLElement>(SELECTOR)
        if (elements.length === 0) return

        const { default: MediaLibrary } =
            await import('../components/media-library/media-library.ts')
        const body = document.body

        for (const element of elements) {
            if (element.dataset.mediaLibInitialized) continue
            element.dataset.mediaLibInitialized = 'true'

            const component = new MediaLibrary(element, {
                urlMediaLib: '/component/media-lib',
                urlInitUpload: body.dataset.initUpload ?? '',
                hashAlgo: body.dataset.hashAlgo ?? '',
                imageMaxSize: Number(body.dataset.imageMaxSize ?? 0)
            })

            element.dispatchEvent(
                new CustomEvent('mediaLibraryInit', { detail: { component }, bubbles: true })
            )
        }
    }
}
