import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ImageFallback from './image-fallback.ts'

const createImage = (complete: boolean, naturalWidth: number, fallback = '/anonymous.gif') => {
    const image = document.createElement('img')
    image.setAttribute('src', '/avatar.png')
    image.dataset.fallbackSrc = fallback
    Object.defineProperty(image, 'complete', { value: complete })
    Object.defineProperty(image, 'naturalWidth', { value: naturalWidth })
    document.body.append(image)
    return image
}

describe('ImageFallback', () => {
    let module: ImageFallback

    beforeEach(() => {
        module = new ImageFallback()
    })

    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('shows the fallback when the image fails to load', () => {
        const image = createImage(false, 0)

        module.load(document)
        expect(image.getAttribute('src')).toBe('/avatar.png')

        image.dispatchEvent(new Event('error'))
        expect(image.getAttribute('src')).toBe('/anonymous.gif')
    })

    it('shows the fallback when the image failed before the module was loaded', () => {
        const image = createImage(true, 0)

        module.load(document)

        expect(image.getAttribute('src')).toBe('/anonymous.gif')
    })

    it('keeps an image that is loaded', () => {
        const image = createImage(true, 256)

        module.load(document)

        expect(image.getAttribute('src')).toBe('/avatar.png')
    })

    it('does not retry when the fallback fails', () => {
        const image = createImage(false, 0)
        module.load(document)
        module.load(document)

        image.dispatchEvent(new Event('error'))
        image.setAttribute('src', '/changed.png')
        image.dispatchEvent(new Event('error'))

        expect(image.getAttribute('src')).toBe('/changed.png')
    })

    it('ignores an empty fallback', () => {
        const image = createImage(true, 0, '')

        module.load(document)

        expect(image.getAttribute('src')).toBe('/avatar.png')
    })
})
