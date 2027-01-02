import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cropImage, resizeImage } from './resize-image.ts'
import type { ImageCrop } from './image-crop.ts'
import { FileUploader } from '../components/file-uploader.ts'

vi.mock('../components/file-uploader.ts', () => ({ FileUploader: vi.fn() }))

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

describe('cropImage', () => {
    // Applies the canvas transformations to know where the corners of the image end up.
    class Context {
        matrix = [1, 0, 0, 1, 0, 0]
        corners: number[][] = []

        private multiply([a, b, c, d, e, f]: number[]) {
            const [ma, mb, mc, md, me, mf] = this.matrix
            this.matrix = [
                ma * a + mc * b,
                mb * a + md * b,
                ma * c + mc * d,
                mb * c + md * d,
                ma * e + mc * f + me,
                mb * e + md * f + mf
            ]
        }
        scale = (x: number, y: number) => this.multiply([x, 0, 0, y, 0, 0])
        translate = (x: number, y: number) => this.multiply([1, 0, 0, 1, x, y])
        rotate = (r: number) =>
            this.multiply([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0])
        drawImage = (source: HTMLImageElement, x: number, y: number) => {
            const [a, b, c, d, e, f] = this.matrix
            const point = (px: number, py: number) =>
                [a * px + c * py + e, b * px + d * py + f].map((v) => Math.round(v) + 0)
            this.corners = [
                point(x, y),
                point(x + source.naturalWidth, y),
                point(x, y + source.naturalHeight)
            ]
        }
    }

    const full: ImageCrop = {
        x: 0,
        y: 0,
        width: 60,
        height: 40,
        rotate: 0,
        flipHorizontal: false,
        flipVertical: false
    }
    let context: Context

    const crop = (values: Partial<ImageCrop>, maxSize = 0) => {
        const image = new Image()
        Object.defineProperties(image, {
            naturalWidth: { value: 60 },
            naturalHeight: { value: 40 }
        })
        return cropImage(
            image,
            { ...full, ...values },
            { name: 'photo.jpg', type: 'image/jpeg' },
            { ...options, maxSize }
        )
    }

    beforeEach(() => {
        context = new Context()
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type) =>
            callback(new Blob(['cropped'], { type }))
        )
        vi.mocked(FileUploader).mockImplementation(function ({
            onHashAvailable,
            onUploaded
        }: Options) {
            onHashAvailable?.('hash')
            onUploaded?.('/view', '/preview')
        } as never)
    })

    afterEach(() => {
        vi.restoreAllMocks()
        vi.clearAllMocks()
    })

    // Corners of the original image: top left, top right and bottom left.
    it.each([
        ['full image', {}, '0,0 60,0 0,40'],
        ['crop', { x: 10, y: 5, width: 30, height: 20 }, '-10,-5 50,-5 -10,35'],
        ['clockwise', { rotate: 90, width: 40, height: 60 }, '40,0 40,60 0,0'],
        ['half turn', { rotate: 180 }, '60,40 0,40 60,0'],
        ['counterclockwise', { rotate: 270, width: 40, height: 60 }, '0,60 0,0 40,60'],
        ['flip horizontal', { flipHorizontal: true }, '60,0 0,0 60,40'],
        ['flip vertical', { flipVertical: true }, '0,40 60,40 0,0'],
        [
            'flip before rotate and crop',
            { flipHorizontal: true, rotate: 90, x: 10, y: 20, width: 20, height: 30 },
            '30,40 30,-20 -10,40'
        ]
    ] as [string, Partial<ImageCrop>, string][])('draws: %s', async (_name, values, corners) => {
        await crop(values)

        expect(context.corners.join(' ')).toBe(corners)
    })

    it.each([
        [0, 60, 40, '0,0 60,0 0,40'],
        [100, 60, 40, '0,0 60,0 0,40'],
        [30, 30, 20, '0,0 30,0 0,20']
    ])('limits the size to %s', async (maxSize, width, height, corners) => {
        const result = await crop({}, maxSize)

        expect(result).toEqual({ hash: 'hash', url: '/preview', width, height })
        expect(context.corners.join(' ')).toBe(corners)
        const { file } = vi.mocked(FileUploader).mock.calls[0][0]
        expect(file.name).toBe(`photo_${width}x${height}.jpg`)
        expect(file.type).toBe('image/jpeg')
    })
})
