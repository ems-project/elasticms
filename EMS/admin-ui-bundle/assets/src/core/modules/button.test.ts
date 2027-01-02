import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Button from './button.ts'

const click = (selector: string): MouseEvent => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true })
    document.querySelector(selector)?.dispatchEvent(event)
    return event
}

describe('Button', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    describe('remove item', () => {
        it('removes the closest list item', () => {
            document.body.innerHTML = `
                <ul>
                    <li id="parent">
                        <ul><li id="child"><button class="remove-item"><i></i></button></li></ul>
                    </li>
                </ul>
            `
            new Button().load(document)

            expect(click('i').defaultPrevented).toBe(true)
            expect(document.getElementById('child')).toBeNull()
            expect(document.getElementById('parent')).not.toBeNull()
        })

        it('ignores a button outside a list', () => {
            document.body.innerHTML = '<button class="remove-item"></button>'
            new Button().load(document)

            click('button')

            expect(document.querySelector('button')).not.toBeNull()
        })
    })

    describe('post button', () => {
        const URL = 'http://localhost/post'
        const submit = vi.fn<(form: HTMLFormElement) => void>()

        const render = (settings?: object, content = ''): void => {
            document.body.innerHTML = `<a class="core-post-button" href="${URL}"><i></i></a>${content}`
            if (settings) {
                const button = document.querySelector('a') as HTMLAnchorElement
                button.dataset.postSettings = JSON.stringify(settings)
            }
            new Button().load(document)
        }

        const data = (): object => Object.fromEntries(new FormData(submit.mock.calls[0][0]))

        beforeEach(() => {
            submit.mockClear()
            vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
                this: HTMLFormElement
            ) {
                submit(this)
            })
        })

        it('posts the url with a new form when the icon is clicked', () => {
            render()

            expect(click('i').defaultPrevented).toBe(true)

            const form = submit.mock.calls[0][0]
            expect(form.method).toBe('post')
            expect(form.action).toBe(URL)
            expect(form.hidden).toBe(true)
            expect(data()).toEqual({})
        })

        it('posts the configured name and value', () => {
            render({ name: '"action"', value: '"delete"' })

            click('a')

            expect(data()).toEqual({ action: 'delete' })
        })

        it('submits an existing form with the source url', () => {
            render({ form: 'target' }, '<form id="target" action="/original"></form>')

            click('a')

            const form = submit.mock.calls[0][0]
            expect(form.id).toBe('target')
            expect(form.getAttribute('action')).toBe('/original')
            expect(data()).toEqual({ source_url: URL })
        })

        it('overrides the action of an existing form', () => {
            render({ form: 'target', action: '"/other"' }, '<form id="target"></form>')

            click('a')

            expect(submit.mock.calls[0][0].getAttribute('action')).toBe('/other')
        })

        it('does nothing when the form does not exist', () => {
            render({ form: 'missing' })

            click('a')

            expect(submit).not.toHaveBeenCalled()
        })
    })
})
