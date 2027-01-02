import AceAdapter from '../adapters/ace.ts'
import type { EmsModule } from '../types/ems-module.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'

const SELECTOR = '.ems-code-editor'
const DEFAULT_MAX_LINES = 15

export default class FormCodeEditor implements EmsModule {
    public async load(target: Document | HTMLElement): Promise<void> {
        const containers = Array.from(target.querySelectorAll<HTMLElement>(SELECTOR))

        await Promise.all(containers.map((container) => this.init(container)))
    }

    private async init(container: HTMLElement): Promise<void> {
        const pre =
            container.tagName === 'DIV' ? container.querySelector<HTMLElement>('pre') : container

        if (!pre) {
            console.warn('PRE tag not found')
            return
        }

        const { language, theme, maxLines, minLines } = container.dataset
        const input = container.querySelector('input')

        const editor = await AceAdapter.create(pre, {
            mode: language ?? 'ace/mode/twig',
            theme: theme ?? 'ace/theme/chrome',
            readOnly: input === null || input.disabled,
            maxLines: Number.parseInt(maxLines ?? `${DEFAULT_MAX_LINES}`),
            ...(minLines ? { minLines: Number.parseInt(minLines) } : {})
        })

        if (editor && input) {
            editor.onChange((value) => {
                input.value = value
                dispatchChangeEvent(input)
            })
        }
    }
}
