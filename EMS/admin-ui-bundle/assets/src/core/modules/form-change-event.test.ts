import { afterEach, describe, expect, it, vi } from 'vitest'
import { dispatchChangeEvent } from '../helpers/events.ts'
import FormChangeEvent from './form-change-event.ts'

vi.mock('../helpers/events.ts', () => ({ dispatchChangeEvent: vi.fn() }))

describe('FormChangeEvent', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('dispatches a change event on keyup for every supported form control', () => {
        document.body.innerHTML = `
            <section id="target">
                <input>
                <textarea></textarea>
                <select><option>value</option></select>
            </section>
            <input id="outside">
        `
        const target = document.getElementById('target')!
        const controls = target.querySelectorAll<HTMLElement>('input, textarea, select')

        new FormChangeEvent().load(target)
        controls.forEach((control) =>
            control.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }))
        )
        document.getElementById('outside')!.dispatchEvent(new KeyboardEvent('keyup'))

        expect(dispatchChangeEvent).toHaveBeenCalledTimes(controls.length)
        controls.forEach((control) => expect(dispatchChangeEvent).toHaveBeenCalledWith(control))
        expect(controls[0].dataset.changeEventInitialized).toBe('true')
    })

    it('initializes each control only once', () => {
        document.body.innerHTML = '<input>'
        const input = document.querySelector<HTMLInputElement>('input')!
        const module = new FormChangeEvent()

        module.load(document)
        module.load(document)
        input.dispatchEvent(new KeyboardEvent('keyup'))

        expect(dispatchChangeEvent).toHaveBeenCalledOnce()
        expect(dispatchChangeEvent).toHaveBeenCalledWith(input)
    })

    it.each(['ignore-ems-update', 'datetime-picker'])(
        'ignores controls with the %s class',
        (className) => {
            document.body.innerHTML = `<input class="${className}">`
            const input = document.querySelector<HTMLInputElement>('input')!

            new FormChangeEvent().load(document)
            input.dispatchEvent(new KeyboardEvent('keyup'))

            expect(input.dataset.changeEventInitialized).toBeUndefined()
            expect(dispatchChangeEvent).not.toHaveBeenCalled()
        }
    )
})
