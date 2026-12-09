import type { EmsModule } from '../types/ems-module'
import ChoicesWidget from '../widgets/choices'

export default class Select implements EmsModule {
    load(target: Document | HTMLElement): void {
        target
            .querySelectorAll<HTMLSelectElement>('select.objectpicker, select.select2')
            .forEach((element) => new ChoicesWidget(element))
    }
}
