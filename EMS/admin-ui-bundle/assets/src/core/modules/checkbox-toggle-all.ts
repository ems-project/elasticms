import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = 'input[data-grouped-checkbox-target]'

export default class CheckboxToggleAll implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLInputElement>(SELECTOR).forEach((controller) => {
            const selector = controller.dataset.groupedCheckboxTarget!

            controller.addEventListener('change', () => {
                document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
                    const checkbox =
                        element.tagName === 'INPUT'
                            ? (element as HTMLInputElement)
                            : element.querySelector<HTMLInputElement>('input')!

                    checkbox.checked = controller.checked
                })
            })
        })
    }
}
