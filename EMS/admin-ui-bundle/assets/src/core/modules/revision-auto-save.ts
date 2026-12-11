import ajaxRequest from '../components/ajaxRequest'
import type { EmsModule } from '../types/ems-module.ts'

declare const CKEDITOR:
    | {
          instances: Record<string, { updateElement(): void }>
      }
    | undefined

interface FormError {
    propertyPath: string
    message: string
}

interface AutoSaveResponse {
    formErrors?: FormError[]
}

type CtrlSaveEvent = CustomEvent<{ parentEvent: Event & { originalEvent?: Event } }>

const PRIMARY_BOX_SELECTOR = '#revision-primary-box'
const FORM_SELECTOR = 'form[name="revision"]'
const DEBOUNCE_DELAY = 750

export default class RevisionAutoSave implements EmsModule {
    private primaryBox: HTMLElement | null = null
    private ctrlSaveInitialized = false
    private handledKeyEvents = new WeakSet<Event>()
    private debounceTimer: number | undefined
    private requestPending = false
    private dirty = false
    private dirtyPublish = false
    private submitted = false

    public load(target: Document | HTMLElement): void {
        const primaryBox =
            target instanceof HTMLElement && target.matches(PRIMARY_BOX_SELECTOR)
                ? target
                : target.querySelector<HTMLElement>(PRIMARY_BOX_SELECTOR)

        if (!primaryBox) {
            return
        }

        this.primaryBox = primaryBox
        primaryBox.querySelectorAll<HTMLFormElement>(FORM_SELECTOR).forEach((form) => {
            if (form.dataset.autoSaveInitialized) {
                return
            }

            form.dataset.autoSaveInitialized = 'true'
            form.addEventListener('ems:change', () => this.scheduleSave())
            form.addEventListener('submit', () => {
                this.submitted = true
                window.clearTimeout(this.debounceTimer)
                document.getElementById('data-out-of-sync')?.remove()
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
            const parentEvent = (event as CtrlSaveEvent).detail?.parentEvent
            if (parentEvent) {
                this.onCtrlSave(parentEvent.originalEvent ?? parentEvent)
            }
        })
        document.addEventListener('keydown', (event) => {
            if (this.isCtrlSave(event)) {
                this.onCtrlSave(event)
            }
        })
    }

    private isCtrlSave(event: KeyboardEvent): boolean {
        return event.key?.toLowerCase() === 's' && (event.ctrlKey || event.metaKey) && !event.altKey
    }

    private onCtrlSave(event: Event): void {
        if (!this.primaryBox?.isConnected || this.handledKeyEvents.has(event)) {
            return
        }

        this.handledKeyEvents.add(event)
        event.preventDefault()
        if ((event as KeyboardEvent).repeat) {
            return
        }

        window.clearTimeout(this.debounceTimer)
        this.save(true)
    }

    private scheduleSave(): void {
        if (!this.canSave(false)) {
            return
        }

        window.clearTimeout(this.debounceTimer)
        this.debounceTimer = window.setTimeout(() => this.save(false), DEBOUNCE_DELAY)
    }

    private canSave(allowAutoPublish: boolean): boolean {
        const updateMode = this.primaryBox?.dataset.updateMode
        if (this.submitted || !this.primaryBox?.isConnected || updateMode === 'disabled') {
            return false
        }

        return updateMode !== 'autoPublish' || allowAutoPublish
    }

    private save(allowAutoPublish: boolean): void {
        if (!this.canSave(allowAutoPublish)) {
            return
        }

        if (this.requestPending) {
            this.dirty = true
            this.dirtyPublish ||= allowAutoPublish
            return
        }

        const form = this.primaryBox?.querySelector<HTMLFormElement>(FORM_SELECTOR)
        const updateUrl = this.primaryBox?.dataset.ajaxUpdate
        if (!form || !updateUrl) {
            return
        }

        this.requestPending = true
        this.updateEditors()

        const request = ajaxRequest.post(updateUrl, this.serialize(form))
        request.success((response: AutoSaveResponse) =>
            this.showFormErrors(response?.formErrors ?? [])
        )
        request.always(() => {
            this.requestPending = false
            if (!this.dirty) {
                return
            }

            const publish = this.dirtyPublish
            this.dirty = false
            this.dirtyPublish = false
            this.save(publish)
        })
    }

    private serialize(form: HTMLFormElement): string {
        const parameters = new URLSearchParams()
        new FormData(form).forEach((value, key) => {
            if (typeof value === 'string') {
                parameters.append(key, value)
            }
        })
        return parameters.toString()
    }

    private updateEditors(): void {
        if (typeof CKEDITOR === 'undefined') {
            return
        }

        Object.values(CKEDITOR.instances).forEach((editor) => editor.updateElement())
    }

    private showFormErrors(formErrors: FormError[]): void {
        document.querySelectorAll('.is-invalid').forEach((element) => {
            element.classList.remove('is-invalid')
        })
        document.querySelectorAll('.has-error').forEach((element) => {
            element.classList.remove('has-error')
        })
        document.querySelectorAll('.invalid-feedback').forEach((element) => element.remove())

        formErrors.forEach((error) => this.showFormError(error))
    }

    private showFormError(error: FormError): void {
        let target = error.propertyPath
        let targetElement = document.getElementById(`${target}_value`)
        if (targetElement) {
            target = `${target}_value`
        } else {
            targetElement = document.getElementById(target)
        }

        if (!targetElement) {
            console.log(error)
            return
        }

        switch (targetElement.nodeName) {
            case 'DIV':
                this.showContainerError(targetElement, error)
                break
            case 'TEXTAREA':
            case 'INPUT':
                this.showInputError(targetElement, target, error)
                break
            default:
                console.log(targetElement, error)
        }
    }

    private showContainerError(element: HTMLElement, error: FormError): void {
        element.classList.add('has-error')

        const previousElement = element.previousElementSibling
        if (previousElement?.classList.contains('invalid-feedback') && error.message) {
            previousElement.textContent = error.message
            return
        }

        element.parentNode?.insertBefore(this.createInvalidFeedback(error.message), element)
    }

    private showInputError(element: HTMLElement, target: string, error: FormError): void {
        element.classList.add('is-invalid')

        const label = document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(target)}"]`)
        let parent = label?.parentElement ?? null
        if (parent?.classList.contains('input-group')) {
            parent = parent.parentElement
        }

        if (!parent) {
            console.log(element)
            return
        }

        const invalidFeedback = parent.querySelector<HTMLElement>('.invalid-feedback')
        if (invalidFeedback) {
            invalidFeedback.textContent = error.message
        } else {
            parent.appendChild(this.createInvalidFeedback(error.message))
        }
    }

    private createInvalidFeedback(message: string): HTMLElement {
        const invalidFeedback = document.createElement('div')
        invalidFeedback.textContent = message
        invalidFeedback.classList.add('d-block', 'invalid-feedback')
        return invalidFeedback
    }
}
