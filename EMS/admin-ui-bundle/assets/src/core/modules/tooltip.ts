import { createTooltip } from '../adapters/bootstrap.ts'
import type { EmsModule } from '../types/ems-module.ts'

const SELECTOR = '[data-toggle="tooltip"]'

export default class Tooltip implements EmsModule {
    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(SELECTOR).forEach((element) => createTooltip(element))
    }
}
