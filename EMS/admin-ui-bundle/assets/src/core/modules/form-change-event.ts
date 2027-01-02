import { dispatchChangeEvent } from '../helpers/events.ts'
import type { EmsModule } from '../types/ems-module.ts'

const INPUT_SELECTOR = 'input, textarea, select'
const IGNORED_CLASSES = ['ignore-ems-update', 'datetime-picker']

export default class FormChangeEvent implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(INPUT_SELECTOR).forEach((input) => {
            if (
                input.dataset.changeEventInitialized ||
                IGNORED_CLASSES.some((className) => input.classList.contains(className))
            ) {
                return
            }

            input.dataset.changeEventInitialized = 'true'
            input.addEventListener('keyup', () => dispatchChangeEvent(input))
        })
    }
}
