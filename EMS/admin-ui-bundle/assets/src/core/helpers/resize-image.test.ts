import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resizeImage } from './resize-image'
import { FileUploader } from '../components/FileUploader'

vi.mock('../components/FileUploader', () => ({ FileUploader: vi.fn() }))

type Options = ConstructorParameters<typeof FileUploader>[0]

const options = { hashAlgo: 'sha1', initUrl: '/init', maxSize: 100 }
const file = (name = 'photo.png', type = 'image/png'): File => new File(['x'], name, { type })

describe('resizeImage', () => {
    const drawImage = vi.fn()
    let size = { width: 0, height: 0 }
    let loads = true
    let blob: Blob | null

    const mockUploader = (callback: (options: Options) => void): void => {
        vi.mocked(FileUploader).mockImplementation(function (uploaderOptions: Options) {
            callback(uploaderOptions)
        } as never)
    }

    beforeEach(() => {
        size = { width: 400, height: 200 }
        loads = true
        blob = new Blob(['resized'], { type: 'image/png' })
        vi.stubGlobal(
            'Image',
            class {
                onload?: () => void
                onerror?: () => void
                width = size.width
                height = size.height
                set src(_url: string) {
                    queueMicrotask(() => (loads ? this.onload?.() : this.onerror?.()))
                }
            }
        )
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage
        } as never)
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
            callback(blob)
        )
        mockUploader(({ onHashAvailable, onUploaded }) => {
            onHashAvailable?.('hash')
            onUploaded?.('/view', '/preview')
        })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        vi.clearAllMocks()
    })

    it.each([
        { width: 400, height: 200, resized: [100, 50] },
        { width: 200, height: 400, resized: [50, 100] },
        { width: 1000, height: 1, resized: [100, 1] },
        { width: 1, height: 1000, resized: [1, 100] }
    ])('resizes $width x $height', async ({ width, height, resized }) => {
        size = { width, height }

        const result = await resizeImage(file(), options)

        expect(result).toEqual({ hash: 'hash', url: '/preview' })
        expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, ...resized)
        const upload = vi.mocked(FileUploader).mock.calls[0][0]
        expect(upload).toMatchObject({ algo: 'sha1', initUrl: '/init' })
        expect(upload.file.name).toBe(`photo_${resized.join('x')}.png`)
        expect(upload.file.type).toBe('image/png')
    })

    it('supports names without an extension', async () => {
        await resizeImage(file('photo'), options)

        expect(vi.mocked(FileUploader).mock.calls[0][0].file.name).toBe('photo_100x50')
    })

    it('uploads nothing when the image already fits', async () => {
        size = { width: 100, height: 100 }

        expect(await resizeImage(file(), options)).toBeNull()
        expect(FileUploader).not.toHaveBeenCalled()
    })

    it.each([0, NaN])('uploads nothing with %s as maximum', async (maxSize) => {
        expect(await resizeImage(file(), { ...options, maxSize })).toBeNull()
        expect(FileUploader).not.toHaveBeenCalled()
    })

    it('ignores other file types', async () => {
        expect(await resizeImage(file('a.svg', 'image/svg+xml'), options)).toBeNull()
        expect(FileUploader).not.toHaveBeenCalled()
    })

    it('rejects when the file cannot be read', async () => {
        vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (
            this: FileReader
        ) {
            Object.defineProperty(this, 'error', { value: new Error('Unreadable') })
            this.onerror?.(new ProgressEvent('error') as never)
        })

        await expect(resizeImage(file(), options)).rejects.toThrow('Unreadable')
    })

    it('rejects when the image cannot be loaded', async () => {
        loads = false

        await expect(resizeImage(file(), options)).rejects.toThrow('could not be loaded')
    })

    it('rejects when the canvas has no result', async () => {
        vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
        blob = null

        await expect(resizeImage(file(), options)).rejects.toThrow('could not be resized')
    })

    it('rejects when the upload fails', async () => {
        mockUploader(({ onError }) => onError?.('Failed', 500))

        await expect(resizeImage(file(), options)).rejects.toThrow(
            'Error 500 during upload of resized image with message: Failed'
        )
    })
})
