export type CropRotation = 0 | 90 | 180 | 270

export interface ImageSize {
    width: number
    height: number
}

export interface ImageCrop extends ImageSize {
    x: number
    y: number
    rotate: CropRotation
    flipHorizontal: boolean
    flipVertical: boolean
}

const CROP_PATTERN = /^(\d+),(\d+),(\d+),(\d+),(0|90|180|270),([01]),([01])$/
const ASSET_PATTERN = /\/data\/(?:file\/view\/[0-9a-f]+|asset\/[0-9a-f]+\/[0-9a-f]+\/[^/]+)$/i
const CROPPABLE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const CROPPABLE_EXTENSION = /\.(jpe?g|png|webp)$/i

export function parseImageCrop(value: string | null): ImageCrop | null {
    const match = value?.match(CROP_PATTERN)
    if (!match) return null

    const [x, y, width, height, rotate] = match.slice(1, 6).map(Number)
    return {
        x,
        y,
        width,
        height,
        rotate: rotate as CropRotation,
        flipHorizontal: match[6] === '1',
        flipVertical: match[7] === '1'
    }
}

export function formatImageCrop(crop: ImageCrop): string {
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

export function fullImageCrop({ width, height }: ImageSize): ImageCrop {
    return { x: 0, y: 0, width, height, rotate: 0, flipHorizontal: false, flipVertical: false }
}

export function isFullImageCrop(crop: ImageCrop, image: ImageSize): boolean {
    return formatImageCrop(crop) === formatImageCrop(fullImageCrop(image))
}

export function rotatedSize({ width, height }: ImageSize, rotate: CropRotation): ImageSize {
    return rotate % 180 === 0 ? { width, height } : { width: height, height: width }
}

export function limitImageCrop(crop: ImageCrop, image: ImageSize): ImageCrop {
    const bounds = rotatedSize(image, crop.rotate)
    const x = Math.min(Math.max(0, Math.round(crop.x)), bounds.width - 1)
    const y = Math.min(Math.max(0, Math.round(crop.y)), bounds.height - 1)

    return {
        ...crop,
        x,
        y,
        width: Math.min(Math.max(1, Math.round(crop.width)), bounds.width - x),
        height: Math.min(Math.max(1, Math.round(crop.height)), bounds.height - y)
    }
}

export function rotateImageCrop(crop: ImageCrop, image: ImageSize, clockwise: boolean): ImageCrop {
    const bounds = rotatedSize(image, crop.rotate)

    return {
        ...crop,
        x: clockwise ? bounds.height - crop.y - crop.height : crop.y,
        y: clockwise ? crop.x : bounds.width - crop.x - crop.width,
        width: crop.height,
        height: crop.width,
        rotate: ((crop.rotate + (clockwise ? 90 : 270)) % 360) as CropRotation
    }
}

export function flipImageCrop(
    crop: ImageCrop,
    image: ImageSize,
    axis: 'horizontal' | 'vertical'
): ImageCrop {
    const bounds = rotatedSize(image, crop.rotate)
    const flipHorizontal = (axis === 'horizontal') === (crop.rotate % 180 === 0)

    return {
        ...crop,
        x: axis === 'horizontal' ? bounds.width - crop.x - crop.width : crop.x,
        y: axis === 'vertical' ? bounds.height - crop.y - crop.height : crop.y,
        flipHorizontal: flipHorizontal ? !crop.flipHorizontal : crop.flipHorizontal,
        flipVertical: flipHorizontal ? crop.flipVertical : !crop.flipVertical
    }
}

export function croppedDisplaySize(
    crop: ImageSize,
    currentWidth: string | null
): { width: string; height: string | null } {
    if (currentWidth && !/^\d+$/.test(currentWidth)) {
        return { width: currentWidth, height: null }
    }

    const width = Math.min(Number(currentWidth) || crop.width, crop.width)
    return {
        width: String(width),
        height: String(Math.max(1, Math.round((width * crop.height) / crop.width)))
    }
}

export function getCroppableSource(src: string | null, baseUrl: string): string | null {
    if (!src || !URL.canParse(src, baseUrl)) return null

    const url = new URL(src, baseUrl)
    if (url.origin !== new URL(baseUrl).origin || !ASSET_PATTERN.test(url.pathname)) return null

    const type = url.searchParams.get('type')
    const name = url.searchParams.get('name') ?? url.pathname
    const hasExtension = /\.[^./]+$/.test(name)
    const croppable = type
        ? CROPPABLE_TYPES.includes(type)
        : !hasExtension || CROPPABLE_EXTENSION.test(name)

    return croppable ? url.pathname + url.search : null
}
