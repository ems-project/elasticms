import { beforeEach, describe, expect, it, vi } from 'vitest'
import FormWysiwyg from './form-wysiwyg.ts'

const { profile, Tiptap, CKEditor4 } = vi.hoisted(() => ({
    profile: { editor: 'tiptap' },
    Tiptap: vi.fn(function () {}),
    CKEditor4: vi.fn(function () {})
}))

vi.mock('../components/Wysiwyg/Wysiwyg.ts', () => ({ getWysiwygProfile: () => profile }))
vi.mock('../components/Wysiwyg/Tiptap.ts', () => ({ default: Tiptap }))
vi.mock('../components/Wysiwyg/CKEditor4.ts', () => ({ default: CKEditor4 }))

describe('FormWysiwyg', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        profile.editor = 'tiptap'
        document.body.innerHTML = `
            <textarea class="ems-wysiwyg"></textarea>
            <textarea class="ems-wysiwyg-revision"></textarea>
            <textarea class="other"></textarea>
        `
    })

    it('initializes matching textareas with tiptap', async () => {
        const module = new FormWysiwyg()
        await module.load(document.body)

        expect(Tiptap).toHaveBeenCalledTimes(2)
        expect(CKEditor4).not.toHaveBeenCalled()
        expect(module.editors).toHaveLength(2)
    })

    it('uses CKEditor4 when the profile is not tiptap', async () => {
        profile.editor = 'ckeditor'
        await new FormWysiwyg().load(document.body)

        expect(CKEditor4).toHaveBeenCalledTimes(2)
        expect(Tiptap).not.toHaveBeenCalled()
    })

    it('initializes the target itself when it matches', async () => {
        const textarea = document.querySelector<HTMLTextAreaElement>('.ems-wysiwyg')!
        await new FormWysiwyg().load(textarea)

        expect(Tiptap).toHaveBeenCalledOnce()
        expect(Tiptap).toHaveBeenCalledWith(textarea)
    })

    it('does not initialize an element twice', async () => {
        const module = new FormWysiwyg()
        await module.load(document.body)
        await module.load(document.body)

        expect(Tiptap).toHaveBeenCalledTimes(2)
        expect(
            document.querySelector<HTMLTextAreaElement>('.ems-wysiwyg')!.dataset.wysiwygInitialized
        ).toBe('true')
    })

    it('does nothing without matching elements', async () => {
        document.body.innerHTML = '<textarea class="other"></textarea>'
        const module = new FormWysiwyg()
        await module.load(document.body)

        expect(module.editors).toHaveLength(0)
    })
})
