import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import JobActions from './job-actions.ts'
import ajaxRequest from '../components/ajaxRequest'

vi.mock('../components/ajaxRequest', () => ({
    default: { post: vi.fn() }
}))

describe('JobActions', () => {
    let module: JobActions
    let fetchMock: ReturnType<typeof vi.fn>
    let success: ReturnType<typeof vi.fn>

    const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

    beforeEach(() => {
        module = new JobActions()
        fetchMock = vi.fn().mockResolvedValue(new Response())
        vi.stubGlobal('fetch', fetchMock)
        success = vi.fn()
        vi.mocked(ajaxRequest.post).mockReturnValue({ success } as never)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    it('posts every data-start-job-url element inside the target', async () => {
        const reload = vi.fn()
        module = new JobActions({ reload })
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

        expect(ajaxRequest.post).not.toHaveBeenCalled()
    })

    it('requests a job on click and logs it in the commands log', () => {
        document.body.innerHTML = `
            <ul id="commands-log"><li>existing</li></ul>
            <a class="request_job" data-url="/jobs/request" href="#">run</a>
        `

        module.load(document)
        document.querySelector<HTMLAnchorElement>('a.request_job')?.click()

        expect(ajaxRequest.post).toHaveBeenCalledWith('/jobs/request')

        const onSuccess = success.mock.calls[0][0]
        onSuccess({ jobId: '42', jobUrl: '/jobs/42/run', url: '/jobs/42' })

        expect(ajaxRequest.post).toHaveBeenLastCalledWith('/jobs/42/run')

        const items = document.querySelectorAll('#commands-log li')
        expect(items).toHaveLength(2)
        expect(items[0].getAttribute('title')).toBe('Job 42')
        expect(items[0].querySelector('a')?.getAttribute('href')).toBe('/jobs/42')
        expect(items[0].querySelector('a')?.textContent).toBe('Job #42')
        expect(items[1].textContent).toBe('existing')
    })

    it('does not fail when the commands log is absent', () => {
        document.body.innerHTML = '<a class="request_job" data-url="/jobs/request" href="#">run</a>'

        module.load(document)
        document.querySelector<HTMLAnchorElement>('a.request_job')?.click()

        const onSuccess = success.mock.calls[0][0]

        expect(() =>
            onSuccess({ jobId: '42', jobUrl: '/jobs/42/run', url: '/jobs/42' })
        ).not.toThrow()
        expect(ajaxRequest.post).toHaveBeenLastCalledWith('/jobs/42/run')
    })
})
