import type { EmsModule } from '../types/ems-module.ts'
import { getWysiwygProfile } from '../components/wysiwyg/wysiwyg.ts'

type EditorConstructor = new (element: HTMLTextAreaElement) => unknown

export default class FormWysiwyg implements EmsModule {
    private static readonly selector = 'textarea.ems-wysiwyg, textarea.ems-wysiwyg-revision'
    readonly editors: unknown[] = []
    private editorClass: Promise<EditorConstructor> | null = null

    async load(target: HTMLElement): Promise<void> {
        for (const element of this.findElements(target)) {
            if (element.dataset.wysiwygInitialized) continue
            element.dataset.wysiwygInitialized = 'true'

            const Editor = await this.resolveEditor()
            this.editors.push(new Editor(element))
        }
    }

    private findElements(target: HTMLElement): HTMLTextAreaElement[] {
        if (target instanceof HTMLTextAreaElement && target.matches(FormWysiwyg.selector))
            return [target]

        return Array.from(target.querySelectorAll<HTMLTextAreaElement>(FormWysiwyg.selector))
    }

    private resolveEditor(): Promise<EditorConstructor> {
        this.editorClass ??= (
            'tiptap' === getWysiwygProfile().editor
                ? import('../components/wysiwyg/tiptap.ts')
                : import('../components/wysiwyg/ckeditor4.ts')
        ).then((module) => module.default)

        return this.editorClass
    }
}
