import '@css/core/components/tiptap/_image_crop.scss'
import IconFlipHorizontal from '@tabler/icons/outline/flip-vertical.svg?raw'
import IconFlipVertical from '@tabler/icons/outline/flip-horizontal.svg?raw'
import IconRefresh from '@tabler/icons/outline/refresh.svg?raw'
import IconRotateLeft from '@tabler/icons/outline/rotate.svg?raw'
import IconRotateRight from '@tabler/icons/outline/rotate-clockwise.svg?raw'
import IconZoomIn from '@tabler/icons/outline/zoom-in.svg?raw'
import IconZoomOut from '@tabler/icons/outline/zoom-out.svg?raw'
import CropperAdapter from '../../../../adapters/cropper.ts'
import {
    croppedDisplaySize,
    fromEditorSettings,
    getCroppableSource,
    isFullImageCrop,
    toEditorSettings
} from '../../../../helpers/image-crop.ts'
import type { ImageEditorSettings, ImageSize } from '../../../../helpers/image-crop.ts'
import { cropImage } from '../../../../helpers/resize-image.ts'
import { TiptapEditor } from '../../Editor.ts'
import type { TranslationKey } from '../../Translations.ts'
import { findImageFigure } from './Caption.ts'
import type { ImageAttrs } from './Node.ts'

interface CropSource {
    url: string
    name: string
    type: string
    settings: ImageEditorSettings | null
}

type OnCropped = (url: string, size: ImageSize) => void

function croppableSource(editor: TiptapEditor, src: string | null): string | null {
    if (!editor.profile.config.imageCropUrl || !editor.docParent.body.dataset.initUpload) {
        return null
    }
    return getCroppableSource(src, editor.docParent.baseURI)
}

function findSelectedImage(editor: TiptapEditor) {
    const { state } = editor.tiptap
    const figure = findImageFigure(state)
    const pos = figure ? figure.pos + 1 : state.selection.from
    const node = state.doc.nodeAt(pos)
    if (!node || !['image', 'imageBlock'].includes(node.type.name)) return null

    return { pos, type: node.type.name, attrs: node.attrs as ImageAttrs }
}

export function canCropImage(editor: TiptapEditor, src: string | null): boolean {
    return croppableSource(editor, src) !== null
}

export function canCropSelectedImage(editor: TiptapEditor): boolean {
    return canCropImage(editor, findSelectedImage(editor)?.attrs.src ?? null)
}

export function cropSelectedImage(editor: TiptapEditor): void {
    const image = findSelectedImage(editor)
    if (!image?.attrs.src) return

    openImageCropDialog(editor, image.attrs.src, (src, size) => {
        editor.tiptap
            .chain()
            .focus()
            .setNodeSelection(image.pos)
            .updateAttributes(image.type, { src, ...croppedDisplaySize(size, image.attrs.width) })
            .setNodeSelection(image.pos)
            .run()
    })
}

export function openImageCropDialog(
    editor: TiptapEditor,
    currentSrc: string,
    onCropped: OnCropped
): void {
    const src = croppableSource(editor, currentSrc)
    const cropUrl = editor.profile.config.imageCropUrl
    const { initUpload: initUrl, hashAlgo, imageMaxSize } = editor.docParent.body.dataset
    if (!src || !cropUrl || !initUrl) return

    const dialog = editor.createDialog('image_crop', {
        bodyClasses: ['tiptap-dialog-image-crop'],
        size: 'md'
    })

    let cropper: CropperAdapter | null = null
    let source: CropSource | null = null
    let closed = false

    const stage = document.createElement('div')
    stage.className = 'tiptap-image-crop-stage'
    const image = document.createElement('img')
    image.alt = ''
    stage.appendChild(image)

    const status = document.createElement('p')
    status.className = 'tiptap-image-crop-status'
    status.textContent = editor.trans('image_crop_loading')

    const tools = document.createElement('div')
    tools.className = 'tiptap-image-crop-tools'
    const addTool = (label: TranslationKey, icon: string, action: (c: CropperAdapter) => void) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'ems-btn'
        button.disabled = true
        button.title = editor.trans(label)
        button.setAttribute('aria-label', button.title)
        button.innerHTML = icon
        button.addEventListener('click', () => {
            if (cropper) action(cropper)
        })
        tools.appendChild(button)
        return button
    }

    const buttons = [
        addTool('image_crop_rotate_left', IconRotateLeft, (c) => c.rotate(false)),
        addTool('image_crop_rotate_right', IconRotateRight, (c) => c.rotate(true)),
        addTool('image_crop_flip_horizontal', IconFlipHorizontal, (c) => c.flip('horizontal')),
        addTool('image_crop_flip_vertical', IconFlipVertical, (c) => c.flip('vertical')),
        addTool('image_crop_zoom_out', IconZoomOut, (c) => c.zoom(-0.1)),
        addTool('image_crop_zoom_in', IconZoomIn, (c) => c.zoom(0.1)),
        addTool('image_crop_reset', IconRefresh, (c) => c.reset())
    ]
    const setDisabled = (disabled: boolean) => {
        buttons.forEach((button) => (button.disabled = disabled))
    }

    const showError = (key: TranslationKey) => {
        if (closed) return
        status.textContent = editor.trans(key)
        status.classList.add('is-error')
        status.hidden = false
    }

    const apply = async () => {
        if (!cropper || !source) return

        const crop = cropper.getCrop()
        if (isFullImageCrop(crop, cropper.getImageSize())) {
            onCropped(source.url, crop)
            dialog.close()
            return
        }

        setDisabled(true)
        try {
            const result = await cropImage(image, crop, source, {
                hashAlgo,
                initUrl,
                maxSize: Number(imageMaxSize ?? 0)
            })
            if (closed) return
            const { url } = await request<{ url: string }>(cropUrl, {
                method: 'POST',
                body: JSON.stringify({
                    src,
                    resizedHash: result.hash,
                    settings: toEditorSettings(crop)
                }),
                headers: { 'Content-Type': 'application/json' }
            })
            if (closed) return
            onCropped(url, result)
            dialog.close()
        } catch {
            showError('image_crop_error')
            setDisabled(false)
        }
    }

    dialog.body.append(tools, status, stage)
    buttons.push(
        dialog.addButtonRef({
            label: editor.trans('button_apply'),
            variant: 'primary',
            onClick: () => void apply()
        })
    )
    setDisabled(true)
    dialog
        .addButton({
            label: editor.trans('button_cancel'),
            variant: 'secondary',
            onClick: (d) => d.close()
        })
        .onClose(() => {
            closed = true
            cropper?.destroy()
        })
    dialog.open()

    image.addEventListener('error', () => showError('image_crop_load_error'), { once: true })

    request<CropSource>(`${cropUrl}?${new URLSearchParams({ src })}`)
        .then((response) => {
            if (closed) return
            source = response
            image.addEventListener(
                'load',
                () => {
                    if (closed) return
                    cropper = new CropperAdapter(image, {
                        crop: response.settings && fromEditorSettings(response.settings),
                        onReady: () => {
                            status.hidden = true
                            setDisabled(false)
                        }
                    })
                },
                { once: true }
            )
            image.src = response.url
        })
        .catch(() => showError('image_crop_load_error'))
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(url, { credentials: 'same-origin', ...options })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
}
