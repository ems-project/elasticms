import { beforeEach, describe, expect, it, vi } from 'vitest'
import type Cropper from 'cropperjs'

const mocks = vi.hoisted(() => ({
    options: {} as Cropper.Options,
    data: {} as Cropper.Data,
    clear: vi.fn(),
    crop: vi.fn(),
    destroy: vi.fn(),
    setCanvasData: vi.fn(),
    zoom: vi.fn()
}))

vi.mock('cropperjs', () => ({
    default: class {
        constructor(_image: HTMLImageElement, options: Cropper.Options) {
            mocks.options = options
        }
        clear = mocks.clear
        crop = mocks.crop
        destroy = mocks.destroy
        setCanvasData = mocks.setCanvasData
        zoom = mocks.zoom
        getContainerData = () => ({ width: 120, height: 120 })
        getImageData = () => ({ naturalWidth: 60, naturalHeight: 40 })
        getData = () => mocks.data
        setData = (data: Cropper.SetDataOptions) => Object.assign(mocks.data, data)
        rotateTo = (rotate: number) => Object.assign(mocks.data, { rotate })
        scale = (scaleX: number, scaleY: number) => Object.assign(mocks.data, { scaleX, scaleY })
    }
}))

import CropperAdapter from './cropper.ts'

const current = (adapter: CropperAdapter) => {
    const crop = adapter.getCrop()
    return [
        crop.x,
        crop.y,
        crop.width,
        crop.height,
        crop.rotate,
        Number(crop.flipHorizontal),
        Number(crop.flipVertical)
    ].join(',')
}
const ready = () => mocks.options.ready!(new CustomEvent('ready') as never)

describe('CropperAdapter', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.data = { x: 0, y: 0, width: 60, height: 40, rotate: 0, scaleX: 1, scaleY: 1 }
    })

    it('keeps the full image without an existing crop', () => {
        const adapter = new CropperAdapter(new Image())
        ready()

        expect(mocks.options).toMatchObject({ viewMode: 1, checkOrientation: false })
        expect(mocks.clear).not.toHaveBeenCalled()
        expect(adapter.getImageSize()).toEqual({ width: 60, height: 40 })
        expect(current(adapter)).toBe('0,0,60,40,0,0,0')
    })

    it('restores an existing crop and fits the rotated image', () => {
        const onReady = vi.fn()
        const adapter = new CropperAdapter(new Image(), {
            crop: {
                x: 5,
                y: 10,
                width: 20,
                height: 15,
                rotate: 90,
                flipHorizontal: true,
                flipVertical: true
            },
            onReady
        })
        ready()

        expect(onReady).toHaveBeenCalledOnce()
        expect(current(adapter)).toBe('5,10,20,15,90,1,1')
        expect(mocks.setCanvasData.mock.calls).toEqual([[{ width: 80 }], [{ left: 20, top: 0 }]])
    })

    it('rotates, flips and resets', () => {
        const adapter = new CropperAdapter(new Image())

        adapter.rotate(true)
        expect(current(adapter)).toBe('0,0,40,60,90,0,0')
        adapter.flip('horizontal')
        expect(current(adapter)).toBe('0,0,40,60,90,0,1')
        adapter.reset()
        expect(current(adapter)).toBe('0,0,60,40,0,0,0')
    })

    it('zooms and destroys', () => {
        const adapter = new CropperAdapter(new Image())
        adapter.zoom(0.1)
        adapter.destroy()

        expect(mocks.zoom).toHaveBeenCalledWith(0.1)
        expect(mocks.destroy).toHaveBeenCalledOnce()
    })
})
