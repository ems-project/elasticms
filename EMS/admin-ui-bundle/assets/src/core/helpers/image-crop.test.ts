import { describe, expect, it } from 'vitest'
import {
    croppedDisplaySize,
    flipImageCrop,
    fromEditorSettings,
    fullImageCrop,
    getCroppableSource,
    isFullImageCrop,
    limitImageCrop,
    rotateImageCrop,
    toEditorSettings
} from './image-crop.ts'
import type { CropRotation, ImageCrop } from './image-crop.ts'

const image = { width: 60, height: 40 }
const parse = (value: string): ImageCrop => {
    const [x, y, width, height, rotate, flipH, flipV] = value.split(',').map(Number)
    return {
        x,
        y,
        width,
        height,
        rotate: rotate as CropRotation,
        flipHorizontal: flipH === 1,
        flipVertical: flipV === 1
    }
}
const format = (crop: ImageCrop): string =>
    [
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        crop.rotate,
        Number(crop.flipHorizontal),
        Number(crop.flipVertical)
    ].join(',')

describe('image crop', () => {
    it('converts a crop to editor settings and back', () => {
        const crop = parse('1,2,30,20,90,1,0')
        const settings = toEditorSettings(crop)

        expect(settings).toEqual({
            crop: { x: 1, y: 2, width: 30, height: 20 },
            rotate: 90,
            flip_horizontal: true,
            flip_vertical: false
        })
        expect(fromEditorSettings(settings)).toEqual(crop)
    })

    it('detects the full image', () => {
        expect(isFullImageCrop(fullImageCrop(image), image)).toBe(true)
        expect(isFullImageCrop(parse('0,0,60,40,180,0,0'), image)).toBe(false)
        expect(isFullImageCrop(parse('0,0,59,40,0,0,0'), image)).toBe(false)
        expect(isFullImageCrop(parse('0,0,60,39,0,0,0'), image)).toBe(false)
        expect(isFullImageCrop(parse('0,0,60,40,0,1,0'), image)).toBe(false)
        expect(isFullImageCrop(parse('0,0,60,40,0,0,1'), image)).toBe(false)
    })

    it('limits the crop to the rotated image', () => {
        const crop = { ...fullImageCrop(image), x: -0.4, y: 10.6, width: 80, height: 0.2 }
        expect(format(limitImageCrop(crop, image))).toBe('0,11,60,1,0,0,0')
        expect(format(limitImageCrop(parse('90,90,90,90,90,0,0'), image))).toBe('39,59,1,1,90,0,0')
    })

    it('rotates the crop together with the image', () => {
        const crop = parse('5,10,20,15,0,0,0')
        const right = rotateImageCrop(crop, image, true)

        expect(format(right)).toBe('15,5,15,20,90,0,0')
        expect(rotateImageCrop(right, image, false)).toEqual(crop)
        expect(format(rotateImageCrop(crop, image, false))).toBe('10,35,15,20,270,0,0')
    })

    it.each([
        ['5,10,20,15,0,0,0', 'horizontal', '35,10,20,15,0,1,0'],
        ['5,10,20,15,0,0,0', 'vertical', '5,15,20,15,0,0,1'],
        ['5,10,20,15,90,0,0', 'horizontal', '15,10,20,15,90,0,1'],
        ['5,10,20,15,90,1,0', 'vertical', '5,35,20,15,90,0,0']
    ] as const)('flips %s on the %s axis', (crop, axis, expected) => {
        expect(format(flipImageCrop(parse(crop), image, axis))).toBe(expected)
    })

    it.each([
        ['30', '30', '20'],
        ['200', '60', '40'],
        [null, '60', '40'],
        ['50%', '50%', null]
    ])('calculates the display size for width %s', (current, width, height) => {
        expect(croppedDisplaySize(image, current)).toEqual({ width, height })
    })

    it.each([
        ['/data/file/view/abc?name=a.jpg&type=image/jpeg', true],
        ['/admin/data/file/view/abc', true],
        ['http://localhost/data/file/view/abc?name=a.png', true],
        ['/bundles/data/asset/c0f1/abc/a.webp', true],
        ['../bundles/data/asset/c0f1/abc/a.jpeg', true],
        ['/data/file/view/abc?name=a.svg&type=image/svg%2Bxml', false],
        ['/data/file/view/abc?name=a.gif', false],
        ['/bundles/data/asset/c0f1/abc/a.gif', false],
        ['/bundles/logo.png', false],
        ['/file/c0f1/abc/a.png', false],
        ['https://example.com/data/file/view/abc', false],
        ['http://[', false],
        ['', false],
        [null, false]
    ])('checks if %s can be cropped', (src, expected) => {
        expect(getCroppableSource(src, 'http://localhost/data/edit') !== null).toBe(expected)
    })

    it('returns the path of the source', () => {
        expect(
            getCroppableSource(
                'http://localhost/data/file/view/abc?name=a.png#x',
                'http://localhost/'
            )
        ).toBe('/data/file/view/abc?name=a.png')
    })
})
