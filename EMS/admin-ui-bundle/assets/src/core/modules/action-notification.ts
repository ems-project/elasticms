import type { EmsModule } from '../types/ems-module.ts'
import { postRequest } from '../helpers/request.ts'

const REQUEST_SELECTOR = 'a.request_notification'
const TREAT_FORM_SELECTOR = 'form[name="treat_notifications"]'
const PUBLISH_TO_SELECTOR = '#treat_notifications_publishTo'
const ACCEPT_SELECTOR = '#treat_notifications_accept'
const REJECT_SELECTOR = '#treat_notifications_reject'
const ITEM_SELECTOR = 'input.item-to-treat'
const TREAT_ITEM_SELECTOR = '[data-treat-notification]'
const TREAT_SELECTION_SELECTOR = '[data-treat-selection]'

export default class ActionNotification implements EmsModule {
    load(target: Document | HTMLElement): void {
        this.loadRequests(target)
        this.loadTreatForm(target)
    }

    private loadRequests(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLAnchorElement>(REQUEST_SELECTOR).forEach((anchor) => {
            anchor.addEventListener('click', (event) => {
                event.preventDefault()
                const { url, templateId, environmentName, contentTypeId, ouuid } = anchor.dataset
                void postRequest(url as string, {
                    templateId,
                    environmentName,
                    contentTypeId,
                    ouuid
                })
            })
        })
    }

    private loadTreatForm(target: Document | HTMLElement): void {
        const form = target.querySelector<HTMLFormElement>(TREAT_FORM_SELECTOR)
        if (!form) {
            return
        }

        this.loadPublishTo(form)
        this.loadSelection(form)
    }

    private loadPublishTo(form: HTMLFormElement): void {
        const publishTo = form.querySelector<HTMLSelectElement>(PUBLISH_TO_SELECTOR)
        const accept = form.querySelector<HTMLButtonElement>(ACCEPT_SELECTOR)
        const reject = form.querySelector<HTMLButtonElement>(REJECT_SELECTOR)
        if (!publishTo || !accept || !reject) {
            return
        }

        publishTo.addEventListener('change', () => {
            const hasEnvironment = publishTo.value !== ''
            accept.disabled = !hasEnvironment
            reject.disabled = hasEnvironment
        })
    }

    private loadSelection(form: HTMLFormElement): void {
        const items = Array.from(form.querySelectorAll<HTMLInputElement>(ITEM_SELECTOR))
        const treatSelection = form.querySelector<HTMLButtonElement>(TREAT_SELECTION_SELECTOR)
        const update = (): void => {
            if (treatSelection) {
                treatSelection.disabled = !items.some(({ checked }) => checked)
            }
        }

        form.querySelectorAll<HTMLButtonElement>(TREAT_ITEM_SELECTOR).forEach((button) => {
            button.addEventListener('click', () => {
                items.forEach((item) => {
                    item.checked = item.id === button.dataset.treatNotification
                })
                update()
            })
        })
        form.addEventListener('change', update)
        update()
    }
}
