import type { EmsModule } from '../types/ems-module.ts'

type ConditionalInput = HTMLInputElement | HTMLSelectElement

export default class FormConditionalFields implements EmsModule {
    private static readonly selector = '.fields-to-display-by-input-value'
    private readonly initialized = new WeakSet<ConditionalInput>()

    load(target: Document | HTMLElement): void {
        const inputs =
            target instanceof HTMLElement && target.matches(FormConditionalFields.selector)
                ? [target as ConditionalInput]
                : Array.from(
                      target.querySelectorAll<ConditionalInput>(FormConditionalFields.selector)
                  )

        inputs.forEach((input) => {
            const container = input.closest('.fields-to-display-by-value')
            if (!container) return

            const fields = container.querySelectorAll<HTMLElement>('.fields-to-display-for')
            const update = (): void => {
                fields.forEach((field) => {
                    const group = field.closest<HTMLElement>('.form-group')
                    if (group) {
                        group.style.display = field.classList.contains(
                            `fields-to-display-for-${input.value}`
                        )
                            ? 'block'
                            : 'none'
                    }
                })
            }

            if (!this.initialized.has(input)) {
                input.addEventListener('change', update)
                this.initialized.add(input)
            }
            update()
        })
    }
}
