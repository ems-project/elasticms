import type { EmsModule } from '../types/ems-module.ts'
import { postRequest } from '../helpers/request.ts'

const START_JOB_SELECTOR = '[data-start-job-url]'
const REQUEST_JOB_SELECTOR = 'a.request_job'
const COMMANDS_LOG_ID = 'commands-log'

interface JobResponse {
    jobId: string
    jobUrl: string
    url: string
}

export default class ActionJob implements EmsModule {
    public constructor(private readonly navigation: Pick<Location, 'reload'> = window.location) {}

    public load(target: Document | HTMLElement): void {
        this.loadStartJobs(target)
        this.loadRequestJobs(target)
    }

    private loadStartJobs(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLElement>(START_JOB_SELECTOR).forEach((element) => {
            void this.startJob(element.dataset.startJobUrl as string)
        })
    }

    private async startJob(url: string): Promise<void> {
        await fetch(url, { method: 'POST' }).catch(console.error)
        this.navigation.reload()
    }

    private loadRequestJobs(target: Document | HTMLElement): void {
        target.querySelectorAll<HTMLAnchorElement>(REQUEST_JOB_SELECTOR).forEach((anchor) => {
            anchor.addEventListener('click', (event: Event) => {
                event.preventDefault()
                void this.requestJob(anchor.dataset.url as string)
            })
        })
    }

    private async requestJob(url: string): Promise<void> {
        const response = await postRequest<JobResponse>(url)
        if (response.success) {
            this.logJob(response)
        }
    }

    private logJob(message: JobResponse): void {
        void postRequest(message.jobUrl)

        const log = document.getElementById(COMMANDS_LOG_ID)

        if (!log) {
            return
        }

        const link = document.createElement('a')
        link.href = message.url
        link.textContent = `Job #${message.jobId}`

        const item = document.createElement('li')
        item.title = `Job ${message.jobId}`
        item.appendChild(link)

        log.prepend(item)
    }
}
