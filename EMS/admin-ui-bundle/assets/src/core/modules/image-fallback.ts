import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = 'img[data-fallback-src]'

export default class ImageFallback implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLImageElement>(SELECTOR).forEach((image) => {
            // The image can already have failed before this module was loaded
            if (image.complete && image.naturalWidth === 0) {
                this.showFallback(image)
                return
            }

            image.addEventListener('error', () => this.showFallback(image), { once: true })
        })
    }

    private showFallback(image: HTMLImageElement): void {
        const fallback = image.dataset.fallbackSrc
        if (!fallback) return

        // Removed first, so a missing fallback image can not cause a loop
        delete image.dataset.fallbackSrc
        image.src = fallback
    }
}
