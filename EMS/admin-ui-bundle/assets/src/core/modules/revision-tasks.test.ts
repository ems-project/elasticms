import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RevisionTasks from './revision-tasks.ts'
import SortableAdapter from '../adapters/sortable.ts'
import type { AjaxModalCallback, AjaxModalOptions } from '../helpers/ajax-modal.ts'

const ajaxModal = vi.hoisted(() => ({
    load: vi.fn<(options: AjaxModalOptions, callback?: AjaxModalCallback) => void>()
}))
const modals = vi.hoisted(() => ({ ajaxModal: null as unknown }))
vi.mock('../adapters/sortable.ts', () => ({ default: vi.fn() }))
vi.mock('../helpers/ajax-modal.ts', () => ({
    get default() {
        return modals.ajaxModal
    }
}))

const PAGE = `
    <div id="tab_tasks">
        <div id="revision-tasks" data-url="/tasks">
            <div id="revision-tasks-loading"></div>
            <div id="revision-tasks-content"></div>
        </div>
    </div>`

const TAB = `
    <div id="revision-tasks-content">
        <form>
            <input name="comment" value="Done">
            <button type="submit" class="btn-task-handle" data-type="approve">Approve</button>
        </form>
        <a id="btn-tasks-reorder" href="#">Change order</a>
        <button id="btn-tasks-reorder-save" data-url="/reorder" style="display: none">Save</button>
        <button id="btn-tasks-reorder-cancel" style="display: none">Cancel</button>
        <ul id="revision-tasks-planned-list">
            <li class="tasks-item" data-id="a">
                <a href="#" class="tasks-item-view" data-url="/view/a" data-title="Task A"><i></i></a>
                <button class="btn-task-modal" data-url="/edit/a" data-title="Edit A"></button>
            </li>
            <li class="tasks-item" data-id="b"></li>
        </ul>
        <div id="revision-tasks-approved">
            <a href="#" id="btn-tasks-approved" data-toggle-text="Hide">Show</a>
            <ul id="revision-tasks-approved" style="display: none"></ul>
        </div>
    </div>`

describe('RevisionTasks', () => {
    const fetchMock = vi.fn<typeof fetch>()
    const addListener = vi.spyOn(document, 'addEventListener')
    const find = <T extends HTMLElement = HTMLElement>(selector: string): T =>
        document.querySelector<T>(selector)!

    const click = (selector: string): MouseEvent => {
        const event = new MouseEvent('click', { bubbles: true, cancelable: true })
        find(selector).dispatchEvent(event)
        return event
    }

    const respond = (json: unknown, ok = true): void => {
        fetchMock.mockResolvedValueOnce({
            ok,
            status: ok ? 200 : 400,
            json: () => Promise.resolve(json)
        } as Response)
    }

    const loadTab = async (): Promise<void> => {
        document.body.innerHTML = PAGE
        respond({ tab: TAB })
        await new RevisionTasks().load(document)
        fetchMock.mockClear()
    }

    const requests = (): unknown[] =>
        fetchMock.mock.calls.map(([url, options]) => `${options?.method ?? 'GET'} ${url}`)

    beforeEach(() => {
        vi.stubGlobal('fetch', fetchMock)
        vi.spyOn(console, 'error').mockImplementation(() => {})
        modals.ajaxModal = ajaxModal
    })

    afterEach(() => {
        addListener.mock.calls.forEach(([type, listener]) =>
            document.removeEventListener(type, listener)
        )
        document.body.innerHTML = ''
        fetchMock.mockReset()
        vi.clearAllMocks()
        vi.unstubAllGlobals()
    })

    describe('loading', () => {
        it('loads the tasks tab', async () => {
            document.body.innerHTML = PAGE
            respond({ tab: TAB })
            await new RevisionTasks().load(document)

            expect(requests()).toEqual(['GET /tasks'])
            expect(find('#revision-tasks-planned-list')).not.toBeNull()
            expect(find('#revision-tasks-content').style.display).toBe('block')
            expect(find('#revision-tasks-loading').style.display).toBe('none')
        })

        it('does nothing without a tasks tab', async () => {
            await new RevisionTasks().load(document)

            expect(fetchMock).not.toHaveBeenCalled()
        })

        it('keeps the content when the request fails', async () => {
            await loadTab()
            respond(null, false)
            await new RevisionTasks().load(document)

            expect(console.error).toHaveBeenCalledOnce()
            expect(find('#revision-tasks-planned-list')).not.toBeNull()
        })
    })

    describe('modals', () => {
        it('opens a task from the dashboard', () => {
            document.body.innerHTML =
                '<a href="#" class="task-modal" data-url="/task/1" data-title="Task">Task</a>'
            new RevisionTasks()

            expect(click('.task-modal').defaultPrevented).toBe(true)
            expect(ajaxModal.load).toHaveBeenCalledExactlyOnceWith({
                url: '/task/1',
                title: 'Task'
            })
        })

        it('views a task by clicking inside its link', async () => {
            await loadTab()

            expect(click('.tasks-item-view i').defaultPrevented).toBe(true)
            expect(ajaxModal.load).toHaveBeenCalledExactlyOnceWith({
                url: '/view/a',
                title: 'Task A'
            })
        })

        it('reloads the tasks after a successful edit', async () => {
            await loadTab()
            click('.btn-task-modal')
            expect(ajaxModal.load).toHaveBeenCalledExactlyOnceWith(
                { url: '/edit/a', title: 'Edit A' },
                expect.any(Function)
            )
            const callback = ajaxModal.load.mock.calls[0][1]!

            callback({ modalSuccess: false }, document.body)
            expect(fetchMock).not.toHaveBeenCalled()

            respond({ tab: TAB })
            callback({ modalSuccess: true }, document.body)
            expect(requests()).toEqual(['GET /tasks'])
        })

        it('deletes a task from the modal outside the tab', async () => {
            await loadTab()
            document.body.insertAdjacentHTML(
                'beforeend',
                '<button id="btn-task-delete" data-url="/delete/a"></button>'
            )
            click('#btn-task-delete')

            expect(ajaxModal.load.mock.calls[0][0]).toEqual({ url: '/delete/a', title: undefined })
        })

        it('ignores clicks when there is no modal', async () => {
            await loadTab()
            modals.ajaxModal = null
            click('.tasks-item-view')
            click('.btn-task-modal')

            expect(ajaxModal.load).not.toHaveBeenCalled()
        })

        it('ignores other clicks', async () => {
            await loadTab()

            expect(click('.tasks-item').defaultPrevented).toBe(false)
            expect(ajaxModal.load).not.toHaveBeenCalled()
        })
    })

    it('posts the handle form and reloads', async () => {
        await loadTab()
        respond({ success: true })
        respond({ tab: TAB })

        expect(click('.btn-task-handle').defaultPrevented).toBe(true)
        await vi.waitFor(() => expect(requests()).toEqual(['POST /tasks', 'GET /tasks']))
        expect(Object.fromEntries(fetchMock.mock.calls[0][1]!.body as FormData)).toEqual({
            comment: 'Done',
            handle: 'approve'
        })
    })

    it('toggles the approved tasks', async () => {
        await loadTab()
        const list = find('ul#revision-tasks-approved')
        const link = find('#btn-tasks-approved')

        click('#btn-tasks-approved')
        expect([list.style.display, link.textContent]).toEqual(['block', 'Hide'])

        click('#btn-tasks-approved')
        expect([list.style.display, link.textContent]).toEqual(['none', 'Show'])
    })

    describe('reorder', () => {
        beforeEach(async () => {
            await loadTab()
            click('#btn-tasks-reorder')
        })

        it('makes the planned tasks sortable', () => {
            expect(SortableAdapter).toHaveBeenCalledExactlyOnceWith(
                find('#revision-tasks-planned-list'),
                { fallbackTolerance: 3 }
            )
            expect(find('#tab_tasks').classList.contains('reorder')).toBe(true)
            expect(find('#btn-tasks-reorder').style.display).toBe('none')
            expect(find('#btn-tasks-reorder-save').style.display).toBe('inline-block')
            expect(find('#btn-tasks-reorder-cancel').style.display).toBe('inline-block')
        })

        it('saves the new order', async () => {
            find('#revision-tasks-planned-list').append(find('[data-id="a"]'))
            respond([])
            respond({ tab: TAB })
            click('#btn-tasks-reorder-save')

            await vi.waitFor(() =>
                expect(find('#tab_tasks').classList.contains('reorder')).toBe(false)
            )
            expect(requests()).toEqual(['POST /reorder', 'GET /tasks'])
            expect(fetchMock.mock.calls[0][1]!.body).toBe('{"taskIds":["b","a"]}')
        })

        it('reloads when saving fails', async () => {
            fetchMock.mockRejectedValueOnce(new Error('offline'))
            respond({ tab: TAB })
            click('#btn-tasks-reorder-save')

            await vi.waitFor(() =>
                expect(find('#tab_tasks').classList.contains('reorder')).toBe(false)
            )
            expect(find('#btn-tasks-reorder').style.display).toBe('')
        })

        it('cancels without saving', async () => {
            respond({ tab: TAB })
            click('#btn-tasks-reorder-cancel')

            await vi.waitFor(() =>
                expect(find('#tab_tasks').classList.contains('reorder')).toBe(false)
            )
            expect(requests()).toEqual(['GET /tasks'])
        })
    })
})
