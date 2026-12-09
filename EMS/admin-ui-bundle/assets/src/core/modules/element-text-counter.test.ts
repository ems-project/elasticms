import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ElementTextCounter from './element-text-counter.ts'

describe('ElementTextCounter', () => {
    let module: ElementTextCounter

    beforeEach(() => {
        module = new ElementTextCounter()
    })

    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('replaces the {count} placeholder with the length of the target input', () => {
        document.body.innerHTML = `
            <textarea id="field">hello</textarea>
            <span class="text-counter" data-counter-label="{count} characters" data-counter-target="field"></span>
        `

        module.load(document)

        expect(document.querySelector<HTMLElement>('.text-counter')?.textContent).toBe(
            '5 characters'
        )
    })

    it('updates the counter on keyup', () => {
        document.body.innerHTML = `
            <input id="field" value="ab" />
            <span class="text-counter" data-counter-label="{count} characters" data-counter-target="field"></span>
        `
        const input = document.getElementById('field') as HTMLInputElement

        module.load(document)
        input.value = 'abcd'
        input.dispatchEvent(new KeyboardEvent('keyup'))

        expect(document.querySelector<HTMLElement>('.text-counter')?.textContent).toBe(
            '4 characters'
        )
    })

    it('leaves counters without a matching input untouched and still initializes the others', () => {
        document.body.innerHTML = `
            <span id="orphan" class="text-counter" data-counter-label="{count} characters" data-counter-target="missing"></span>
            <textarea id="field">xyz</textarea>
            <span id="counter" class="text-counter" data-counter-label="{count} characters" data-counter-target="field"></span>
        `

        module.load(document)

        expect(document.getElementById('orphan')?.textContent).toBe('')
        expect(document.getElementById('counter')?.textContent).toBe('3 characters')
    })

    it('ignores spans without a data-counter-label', () => {
        document.body.innerHTML = `
            <textarea id="field">abc</textarea>
            <span id="plain" class="text-counter" data-counter-target="field"></span>
        `

        module.load(document)

        expect(document.getElementById('plain')?.textContent).toBe('')
    })

    it('ignores counters without a data-counter-target', () => {
        document.body.innerHTML =
            '<span id="notarget" class="text-counter" data-counter-label="{count} characters"></span>'

        module.load(document)

        expect(document.getElementById('notarget')?.textContent).toBe('')
    })
})
