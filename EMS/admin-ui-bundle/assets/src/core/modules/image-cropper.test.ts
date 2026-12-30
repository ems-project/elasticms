import { afterEach, describe, expect, it, vi } from 'vitest'
import ImageCropper from './image-cropper'
import { cropper } from '../helpers/cropper'

vi.mock('../helpers/cropper', () => ({ cropper: vi.fn() }))

describe('ImageCropper', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('initializes the croppers inside the target', () => {
        document.body.innerHTML = `
            <div class="ems-cropper"></div>
            <section><div class="ems-cropper" id="inside"></div></section>
        `
        new ImageCropper().load(document.querySelector('section') as HTMLElement)

        expect(cropper).toHaveBeenCalledExactlyOnceWith(document.getElementById('inside'))
    })
})
