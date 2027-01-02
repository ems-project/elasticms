import '../css/core/_core-bundle.scss'

import FormWysiwyg from './core/modules/form-wysiwyg.ts'
import { getWysiwygProfile } from './core/components/wysiwyg/wysiwyg.ts'
import ComponentMediaLibrary from './core/modules/component-media-library.ts'
import { initIcons } from './core/components/ui/icons.ts'
import { observeAddedElements } from './core/helpers/observe-added-elements.ts'

const mediaLibrary = new ComponentMediaLibrary()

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
