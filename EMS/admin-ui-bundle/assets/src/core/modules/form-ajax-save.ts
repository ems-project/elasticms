import { dispatchEmsElementEvent } from '../helpers/events.ts'
import { serializeForm } from '../helpers/form.ts'
import { postRequest } from '../helpers/request.ts'
import type { EmsModule } from '../types/ems-module.ts'

interface AjaxSaveResponse {
    errors?: { propertyPath: string }[]
}

type CtrlSaveEvent = CustomEvent<{ parentEvent?: Event }>

const BUTTON_SELECTOR = 'button[data-ajax-save-url]'
const INITIALIZED_SELECTOR = `${BUTTON_SELECTOR}[data-ajax-save-initialized]`

export default class FormAjaxSave implements EmsModule {
    private ctrlSaveInitialized = false

    public load(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLButtonElement>(BUTTON_SELECTOR).forEach((button) => {
            if (button.dataset.ajaxSaveInitialized) {
                return
            }

            button.dataset.ajaxSaveInitialized = 'true'
            button.addEventListener('click', (event) => {
                event.preventDefault()
                void this.save(button)
            })
        })

        this.initCtrlSave()
    }

    private initCtrlSave(): void {
        if (this.ctrlSaveInitialized) {
            return
        }

        this.ctrlSaveInitialized = true
        document.addEventListener('ems:ctrl-save', (event) => {
            const button = this.findCtrlSaveButton()
            if (!button) {
                return
            }

            ;(event as CtrlSaveEvent).detail?.parentEvent?.preventDefault()
            void this.save(button)
        })
    }

    private findCtrlSaveButton(): HTMLButtonElement | null {
        const buttons = Array.from(
            document.querySelectorAll<HTMLButtonElement>(INITIALIZED_SELECTOR)
        )
        const activeForm = document.activeElement?.closest('form')
        if (activeForm) {
            return buttons.find((button) => button.form === activeForm) ?? null
        }

        return buttons.length === 1 ? buttons[0] : null
    }

    private async save(button: HTMLButtonElement): Promise<void> {
        const form = button.form
        const url = button.dataset.ajaxSaveUrl
        if (!form || !url) {
            return
        }

        const response = await postRequest<AjaxSaveResponse>(url, serializeForm(form))
        if (!response.success) {
            dispatchEmsElementEvent(form, 'ems:form-fail', { form, response })
            return
        }

        form.querySelectorAll('.has-error').forEach((element) =>
            element.classList.remove('has-error')
        )
        response.errors?.forEach((error) => {
            document.getElementById(error.propertyPath)?.parentElement?.classList.add('has-error')
        })
    }
}
