import { FileUploader } from '../components/FileUploader'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

export interface ResizeImageOptions {
    hashAlgo: string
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
    const blob = await drawImage(image, width, height, file.type)
    const name = resizedName(file.name, width, height)

    return uploadImage(new File([blob], name, { type: blob.type }), hashAlgo, initUrl)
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
    image: HTMLImageElement,
    width: number,
    height: number,
    type: string
): Promise<Blob> {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.drawImage(image, 0, 0, width, height)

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

function uploadImage(file: File, hashAlgo: string, initUrl: string): Promise<ResizedImage> {
    return new Promise((resolve, reject) => {
        let hash = ''
        new FileUploader({
            file,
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
