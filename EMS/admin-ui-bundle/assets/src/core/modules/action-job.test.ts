import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ActionJob from './action-job.ts'
import { postRequest } from '../helpers/request.ts'
import type { EmsResponse } from '../helpers/request.ts'

vi.mock('../helpers/request.ts', () => ({ postRequest: vi.fn() }))

describe('ActionJob', () => {
    let module: ActionJob
    let fetchMock: ReturnType<typeof vi.fn>

    const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

    beforeEach(() => {
        module = new ActionJob()
        fetchMock = vi.fn().mockResolvedValue(new Response())
        vi.stubGlobal('fetch', fetchMock)
        vi.mocked(postRequest).mockResolvedValue({
            success: true,
            jobId: '42',
            jobUrl: '/jobs/42/run',
            url: '/jobs/42'
        } as EmsResponse)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    it('posts every data-start-job-url element inside the target', async () => {
        const reload = vi.fn()
        module = new ActionJob({ reload })
        document.body.innerHTML = `
            <div id="scope"><div id="start" data-start-job-url="/jobs/1/start"></div></div>
            <div id="outside" data-start-job-url="/jobs/2/start"></div>
        `

        module.load(document.getElementById('scope') as HTMLElement)
        await flush()

        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(fetchMock).toHaveBeenCalledWith('/jobs/1/start', { method: 'POST' })
        expect(reload).toHaveBeenCalledOnce()
    })

    it('does not request a job before the request-job link is clicked', () => {
        document.body.innerHTML = '<a class="request_job" data-url="/jobs/request"></a>'

        module.load(document)

        expect(postRequest).not.toHaveBeenCalled()
    })

    it('requests a job on click and logs it in the commands log', async () => {
        document.body.innerHTML = `
            <ul id="commands-log"><li>existing</li></ul>
            <a class="request_job" data-url="/jobs/request" href="#">run</a>
        `

        module.load(document)
        document.querySelector<HTMLAnchorElement>('a.request_job')?.click()

        expect(postRequest).toHaveBeenCalledWith('/jobs/request')

        await flush()

        expect(postRequest).toHaveBeenLastCalledWith('/jobs/42/run')

        const items = document.querySelectorAll('#commands-log li')
        expect(items).toHaveLength(2)
        expect(items[0].getAttribute('title')).toBe('Job 42')
        expect(items[0].querySelector('a')?.getAttribute('href')).toBe('/jobs/42')
        expect(items[0].querySelector('a')?.textContent).toBe('Job #42')
        expect(items[1].textContent).toBe('existing')
    })

    it('does not fail when the commands log is absent', async () => {
        document.body.innerHTML = '<a class="request_job" data-url="/jobs/request" href="#">run</a>'

        module.load(document)
        document.querySelector<HTMLAnchorElement>('a.request_job')?.click()

        await flush()

        expect(postRequest).toHaveBeenLastCalledWith('/jobs/42/run')
    })

    it('does not run or log a job when the request fails', async () => {
        vi.mocked(postRequest).mockResolvedValue({ success: false })
        document.body.innerHTML = `
            <ul id="commands-log"></ul>
            <a class="request_job" data-url="/jobs/request" href="#">run</a>
        `

        module.load(document)
        document.querySelector<HTMLAnchorElement>('a.request_job')?.click()
        await flush()

        expect(postRequest).toHaveBeenCalledExactlyOnceWith('/jobs/request')
        expect(document.querySelectorAll('#commands-log li')).toHaveLength(0)
    })
})
