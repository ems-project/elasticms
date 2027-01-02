import Cropper from 'cropperjs'
import {
    flipImageCrop,
    fullImageCrop,
    limitImageCrop,
    rotatedSize,
    rotateImageCrop
} from '../helpers/image-crop.ts'
import type { CropRotation, ImageCrop, ImageSize } from '../helpers/image-crop.ts'

export interface CropperOptions {
    crop?: ImageCrop | null
    onReady?: () => void
}

export default class CropperAdapter {
    private readonly cropper: Cropper

    constructor(image: HTMLImageElement, { crop, onReady }: CropperOptions = {}) {
        this.cropper = new Cropper(image, {
            viewMode: 1,
            dragMode: 'move',
            autoCropArea: 1,
            checkOrientation: false,
            ready: () => {
                if (crop) this.setCrop(limitImageCrop(crop, this.getImageSize()))
                onReady?.()
            }
        })
    }

    getImageSize(): ImageSize {
        const { naturalWidth, naturalHeight } = this.cropper.getImageData()
        return { width: naturalWidth, height: naturalHeight }
    }

    getCrop(): ImageCrop {
        const { x, y, width, height, rotate, scaleX, scaleY } = this.cropper.getData(true)

        return limitImageCrop(
            {
                x,
                y,
                width,
                height,
                rotate: rotate as CropRotation,
                flipHorizontal: scaleX < 0,
                flipVertical: scaleY < 0
            },
            this.getImageSize()
        )
    }

    rotate(clockwise: boolean): void {
        this.setCrop(rotateImageCrop(this.getCrop(), this.getImageSize(), clockwise))
    }

    flip(axis: 'horizontal' | 'vertical'): void {
        this.setCrop(flipImageCrop(this.getCrop(), this.getImageSize(), axis))
    }

    zoom(ratio: number): void {
        this.cropper.zoom(ratio)
    }

    reset(): void {
        this.setCrop(fullImageCrop(this.getImageSize()))
    }

    destroy(): void {
        this.cropper.destroy()
    }

    private setCrop(crop: ImageCrop): void {
        this.cropper.clear()
        this.cropper.scale(crop.flipHorizontal ? -1 : 1, crop.flipVertical ? -1 : 1)
        this.cropper.rotateTo(crop.rotate)
        this.fitCanvas(rotatedSize(this.getImageSize(), crop.rotate))
        this.cropper.crop()
        this.cropper.setData({ x: crop.x, y: crop.y, width: crop.width, height: crop.height })
    }

    private fitCanvas(size: ImageSize): void {
        const container = this.cropper.getContainerData()
        const ratio = Math.min(container.width / size.width, container.height / size.height)
        const width = size.width * ratio

        this.cropper.setCanvasData({ width })
        this.cropper.setCanvasData({
            left: (container.width - width) / 2,
            top: (container.height - size.height * ratio) / 2
        })
    }
}
