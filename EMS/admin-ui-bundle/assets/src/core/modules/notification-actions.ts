import type { EmsModule } from '../types/ems-module'
import ajaxRequest from '../components/ajaxRequest'

const REQUEST_SELECTOR = 'a.request_notification'
const TREAT_FORM_SELECTOR = 'form[name="treat_notifications"]'
const PUBLISH_TO_SELECTOR = '#treat_notifications_publishTo'
const ACCEPT_SELECTOR = '#treat_notifications_accept'
const REJECT_SELECTOR = '#treat_notifications_reject'

export default class NotificationActions implements EmsModule {
    load(target: Document | HTMLElement): void {
        this.loadRequests(target)
        this.loadTreatForm(target)
    }

    private loadRequests(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLAnchorElement>(REQUEST_SELECTOR).forEach((anchor) => {
            anchor.addEventListener('click', (event) => {
                event.preventDefault()
                const { url, templateId, environmentName, contentTypeId, ouuid } = anchor.dataset
                ajaxRequest.post(url, { templateId, environmentName, contentTypeId, ouuid })
            })
        })
    }

    private loadTreatForm(target: Document | HTMLElement): void {
        const form = target.querySelector<HTMLFormElement>(TREAT_FORM_SELECTOR)
        const publishTo = form?.querySelector<HTMLSelectElement>(PUBLISH_TO_SELECTOR)
        const accept = form?.querySelector<HTMLButtonElement>(ACCEPT_SELECTOR)
        const reject = form?.querySelector<HTMLButtonElement>(REJECT_SELECTOR)
        if (!publishTo || !accept || !reject) {
            return
        }

        publishTo.addEventListener('change', () => {
            const hasEnvironment = publishTo.value !== ''
            accept.disabled = !hasEnvironment
            reject.disabled = hasEnvironment
        })
    }
}
