import { afterEach, describe, expect, it, vi } from 'vitest'
import ajaxRequest from '../components/ajaxRequest'
import NotificationActions from './notification-actions'

vi.mock('../components/ajaxRequest', () => ({ default: { post: vi.fn() } }))

const button = (id: string): HTMLButtonElement => document.getElementById(id) as HTMLButtonElement

describe('NotificationActions', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    describe('request', () => {
        const LINK = `
            <a href="#" class="request_notification" data-url="/notification/add/abc.json"
                data-template-id="1" data-environment-name="preview"
                data-content-type-id="2" data-ouuid="abc"><i></i></a>
        `

        it('posts the notification request on click', () => {
            document.body.innerHTML = LINK
            new NotificationActions().load(document)
            expect(ajaxRequest.post).not.toHaveBeenCalled()

            const click = new MouseEvent('click', { bubbles: true, cancelable: true })
            document.querySelector('i')?.dispatchEvent(click)

            expect(click.defaultPrevented).toBe(true)
            expect(ajaxRequest.post).toHaveBeenCalledExactlyOnceWith('/notification/add/abc.json', {
                templateId: '1',
                environmentName: 'preview',
                contentTypeId: '2',
                ouuid: 'abc'
            })
        })

        it('only handles links inside the target', () => {
            document.body.innerHTML = `<div id="scope"></div>${LINK}`
            new NotificationActions().load(document.getElementById('scope') as HTMLElement)

            document.querySelector('a')?.click()

            expect(ajaxRequest.post).not.toHaveBeenCalled()
        })
    })

    describe('treat form', () => {
        const PUBLISH_TO = 'treat_notifications_publishTo'
        const ACCEPT = 'treat_notifications_accept'
        const REJECT = 'treat_notifications_reject'

        const publishTo = (value: string): void => {
            const select = document.getElementById(PUBLISH_TO) as HTMLSelectElement
            select.value = value
            select.dispatchEvent(new Event('change'))
        }

        it('toggles accept and reject when an environment is selected', () => {
            document.body.innerHTML = `
                <form name="treat_notifications">
                    <select id="${PUBLISH_TO}"><option value=""></option><option value="1"></option></select>
                    <button id="${ACCEPT}" disabled></button>
                    <button id="${REJECT}"></button>
                </form>
            `
            new NotificationActions().load(document)

            publishTo('1')
            expect(button(ACCEPT).disabled).toBe(false)
            expect(button(REJECT).disabled).toBe(true)

            publishTo('')
            expect(button(ACCEPT).disabled).toBe(true)
            expect(button(REJECT).disabled).toBe(false)
        })

        it('ignores an incomplete form', () => {
            document.body.innerHTML = `
                <form name="treat_notifications">
                    <select id="${PUBLISH_TO}"><option value="1"></option></select>
                    <button id="${ACCEPT}" disabled></button>
                </form>
            `
            new NotificationActions().load(document)

            publishTo('1')

            expect(button(ACCEPT).disabled).toBe(true)
        })
    })
})
