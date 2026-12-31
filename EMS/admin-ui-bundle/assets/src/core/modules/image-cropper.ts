import type { EmsModule } from '../types/ems-module'
import { cropper } from '../helpers/cropper'

const CROPPER_SELECTOR = '.ems-cropper'

export default class ImageCropper implements EmsModule {
    load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(CROPPER_SELECTOR).forEach((element) => {
            cropper(element)
        })
    }
}
