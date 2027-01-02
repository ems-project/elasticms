import { afterEach, describe, expect, it, vi } from 'vitest'
import ComponentMediaLibrary from './component-media-library.ts'

const { MediaLibrary } = vi.hoisted(() => ({
    MediaLibrary: vi.fn(function () {})
}))

vi.mock('../components/media-library/media-library.ts', () => ({ default: MediaLibrary }))

describe('ComponentMediaLibrary', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        document.body.removeAttribute('data-init-upload')
        document.body.removeAttribute('data-hash-algo')
        document.body.removeAttribute('data-image-max-size')
        vi.clearAllMocks()
    })

    it('does not load the component without matching elements', async () => {
        await new ComponentMediaLibrary().load(document)

        expect(MediaLibrary).not.toHaveBeenCalled()
    })

    it('initializes every media library with the body options', async () => {
        document.body.dataset.initUpload = '/upload'
        document.body.dataset.hashAlgo = 'sha256'
        document.body.dataset.imageMaxSize = '2048'
        document.body.innerHTML = '<div class="media-lib"></div><div class="media-lib"></div>'

        await new ComponentMediaLibrary().load(document)

        const elements = document.querySelectorAll<HTMLElement>('.media-lib')
        expect(MediaLibrary).toHaveBeenCalledTimes(2)
        expect(MediaLibrary).toHaveBeenNthCalledWith(1, elements[0], {
            urlMediaLib: '/component/media-lib',
            urlInitUpload: '/upload',
            hashAlgo: 'sha256',
            imageMaxSize: 2048
        })
        expect(MediaLibrary).toHaveBeenNthCalledWith(2, elements[1], {
            urlMediaLib: '/component/media-lib',
            urlInitUpload: '/upload',
            hashAlgo: 'sha256',
            imageMaxSize: 2048
        })
        expect(Array.from(elements, (element) => element.dataset.mediaLibInitialized)).toEqual([
            'true',
            'true'
        ])
    })

    it('uses empty values when upload options are missing', async () => {
        document.body.innerHTML = '<div class="media-lib"></div>'

        await new ComponentMediaLibrary().load(document)

        expect(MediaLibrary).toHaveBeenCalledWith(document.querySelector('.media-lib'), {
            urlMediaLib: '/component/media-lib',
            urlInitUpload: '',
            hashAlgo: '',
            imageMaxSize: 0
        })
    })

    it('dispatches a bubbling initialization event with the component', async () => {
        document.body.innerHTML = '<div class="media-lib"></div>'
        const listener = vi.fn()
        document.body.addEventListener('mediaLibraryInit', listener)

        await new ComponentMediaLibrary().load(document)

        expect(listener).toHaveBeenCalledOnce()
        expect(listener.mock.calls[0][0]).toMatchObject({
            bubbles: true,
            detail: { component: MediaLibrary.mock.instances[0] }
        })
    })

    it('does not initialize the same element twice', async () => {
        document.body.innerHTML = '<div class="media-lib"></div>'
        const module = new ComponentMediaLibrary()

        await module.load(document)
        await module.load(document)

        expect(MediaLibrary).toHaveBeenCalledOnce()
    })

    it('only initializes matching elements inside the target', async () => {
        document.body.innerHTML = `
            <section id="target"><div class="media-lib"></div></section>
            <div id="outside" class="media-lib"></div>
        `

        await new ComponentMediaLibrary().load(document.getElementById('target')!)

        expect(MediaLibrary).toHaveBeenCalledOnce()
        expect(MediaLibrary).toHaveBeenCalledWith(document.querySelector('#target .media-lib'), {
            urlMediaLib: '/component/media-lib',
            urlInitUpload: '',
            hashAlgo: '',
            imageMaxSize: 0
        })
        expect(document.getElementById('outside')?.dataset.mediaLibInitialized).toBeUndefined()
    })
})
