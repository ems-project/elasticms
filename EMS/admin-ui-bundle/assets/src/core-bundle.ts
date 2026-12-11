import '../css/core/_core_bundle.scss'

import FormWysiwyg from './core/modules/form-wysiwyg.ts'
import { getWysiwygProfile } from './core/components/Wysiwyg/Wysiwyg.ts'
import MediaLibraryPlugin from './core/plugins/mediaLibrary.ts'
import { initIcons } from './core/components/UI/Icons.ts'
import { observeAddedElements } from './core/helpers/observe-added-elements.ts'

const mediaLibrary = new MediaLibraryPlugin()

window.addEventListener('emsReady', () => {
    initIcons(document.body)
    mediaLibrary.load(document)
    observeAddedElements(document.body, () => mediaLibrary.load(document))
})

window.addEventListener('emsReady', async () => {
    if ('tiptap' !== getWysiwygProfile().editor) return

    const wysiwyg = new FormWysiwyg()
    await wysiwyg.load(document.body)
    observeAddedElements(document.body, () => wysiwyg.load(document.body))
})

document.addEventListener('ems:dom-added', (e) => {
    new window.EmsListeners(e.detail.target)
})
