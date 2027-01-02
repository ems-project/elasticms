import { FileUploader } from '../components/file-uploader.ts'
import { rotatedSize } from './image-crop.ts'
import type { ImageCrop, ImageSize } from './image-crop.ts'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export interface ResizeImageOptions {
    hashAlgo?: string
    initUrl: string
    maxSize: number
}

export interface ResizedImage {
    hash: string
    url: string
}

export async function resizeImage(
    file: File,
    { hashAlgo, initUrl, maxSize }: ResizeImageOptions
): Promise<ResizedImage | null> {
    if (!(maxSize > 0) || !IMAGE_TYPES.includes(file.type)) {
        return null
    }

    const image = await loadImage(await readDataUrl(file))
    const ratio = maxSize / Math.max(image.width, image.height)
    if (ratio >= 1) {
        return null
    }

    const width = Math.max(1, Math.round(image.width * ratio))
    const height = Math.max(1, Math.round(image.height * ratio))
    const blob = await drawImage(width, height, file.type, (context) =>
        context.drawImage(image, 0, 0, width, height)
    )

    return uploadImage(blob, resizedName(file.name, width, height), hashAlgo, initUrl)
}

export async function cropImage(
    image: HTMLImageElement,
    crop: ImageCrop,
    { name, type }: { name: string; type: string },
    { hashAlgo, initUrl, maxSize }: ResizeImageOptions
): Promise<ResizedImage & ImageSize> {
    const { naturalWidth, naturalHeight } = image
    const ratio = maxSize > 0 ? Math.min(1, maxSize / Math.max(crop.width, crop.height)) : 1
    const width = Math.max(1, Math.round(crop.width * ratio))
    const height = Math.max(1, Math.round(crop.height * ratio))
    const rotated = rotatedSize({ width: naturalWidth, height: naturalHeight }, crop.rotate)

    const blob = await drawImage(width, height, type, (context) => {
        context.imageSmoothingQuality = 'high'
        context.scale(width / crop.width, height / crop.height)
        context.translate(rotated.width / 2 - crop.x, rotated.height / 2 - crop.y)
        context.rotate((crop.rotate * Math.PI) / 180)
        context.scale(crop.flipHorizontal ? -1 : 1, crop.flipVertical ? -1 : 1)
        context.drawImage(image, -naturalWidth / 2, -naturalHeight / 2)
    })

    const uploaded = await uploadImage(blob, resizedName(name, width, height), hashAlgo, initUrl)

    return { ...uploaded, width, height }
}

function readDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
    })
}

function loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => reject(new Error('The image could not be loaded'))
        image.src = url
    })
}

function drawImage(
    width: number,
    height: number,
    type: string,
    draw: (context: CanvasRenderingContext2D) => void
): Promise<Blob> {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (context) draw(context)

    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('The image could not be resized'))),
            type
        )
    })
}

function resizedName(name: string, width: number, height: number): string {
    const dot = name.lastIndexOf('.')
    const basename = dot === -1 ? name : name.substring(0, dot)
    const extension = dot === -1 ? '' : name.substring(dot)

    return `${basename}_${width}x${height}${extension}`
}

function uploadImage(
    blob: Blob,
    name: string,
    hashAlgo: string | undefined,
    initUrl: string
): Promise<ResizedImage> {
    return new Promise((resolve, reject) => {
        let hash = ''
        new FileUploader({
            file: new File([blob], name, { type: blob.type }),
            algo: hashAlgo,
            initUrl,
            onHashAvailable: (value) => {
                hash = value
            },
            onUploaded: (_assetUrl, previewUrl) => resolve({ hash, url: previewUrl }),
            onError: (message, code) =>
                reject(
                    new Error(
                        `Error ${code} during upload of resized image with message: ${message}`
                    )
                )
        })
    })
}
