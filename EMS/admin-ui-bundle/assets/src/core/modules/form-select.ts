import type { EmsModule } from '../types/ems-module'
import ChoicesAdapter from '../adapters/choices'

export default class FormSelect implements EmsModule {
    load(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLSelectElement>('select.objectpicker, select.select2')
            .forEach((element) => new ChoicesAdapter(element))
    }
}
