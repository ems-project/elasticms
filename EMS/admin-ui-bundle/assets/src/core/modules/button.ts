import type { EmsModule } from '../types/ems-module.ts'

const REMOVE_ITEM_SELECTOR = '.remove-item'
const POST_BUTTON_SELECTOR = 'a.core-post-button'

interface PostSettings {
    form?: string
    action?: string
    name?: string
    value?: string
}

export default class Button implements EmsModule {
    load(target: Document | HTMLElement): void {
        this.loadRemoveItems(target)
        this.loadPostButtons(target)
    }

    private loadRemoveItems(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(REMOVE_ITEM_SELECTOR).forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                button.closest('li')?.remove()
            })
        })
    }

    private loadPostButtons(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLAnchorElement>(POST_BUTTON_SELECTOR).forEach((button) => {
            button.addEventListener('click', (event) => {
                event.preventDefault()
                this.post(button)
            })
        })
    }

    private post(button: HTMLAnchorElement): void {
        const settings = JSON.parse(button.dataset.postSettings ?? '{}') as PostSettings
        const form = settings.form
            ? this.getForm(settings.form, button.href, settings.action)
            : this.createForm(button)
        if (!form) {
            return
        }

        if (settings.name !== undefined && settings.value !== undefined) {
            this.addInput(form, JSON.parse(settings.name), JSON.parse(settings.value))
        }

        form.submit()
    }

    private getForm(id: string, sourceUrl: string, action?: string): HTMLFormElement | null {
        const form = document.getElementById(id) as HTMLFormElement | null
        if (!form) {
            return null
        }

        this.addInput(form, 'source_url', sourceUrl)
        if (action) {
            form.action = JSON.parse(action)
        }

        return form
    }

    private createForm(button: HTMLAnchorElement): HTMLFormElement {
        const form = document.createElement('form')
        form.hidden = true
        form.method = 'post'
        form.action = button.href
        button.after(form)

        return form
    }

    private addInput(form: HTMLFormElement, name: string, value: string): void {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = name
        input.value = value
        form.append(input)
    }
}
