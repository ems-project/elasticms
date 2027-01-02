import type { EmsModule } from '../types/ems-module.ts'
import ChoicesAdapter from '../adapters/choices.ts'

export default class FormSelect implements EmsModule {
    load(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLSelectElement>('select.objectpicker, select.select2')
            .forEach((element) => new ChoicesAdapter(element))
    }
}
