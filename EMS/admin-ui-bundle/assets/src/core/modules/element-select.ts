import ChoicesSelect from '../widgets/choices-select.ts'
import type { EmsModule } from '../types/ems-module'

export default class Select implements EmsModule {
    load(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLSelectElement>('select.objectpicker, select.select2')
            .forEach((element) => new ChoicesSelect(element))
    }
}
