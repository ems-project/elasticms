import { afterEach, describe, expect, it, vi } from 'vitest'
import ChoicesAdapter from '../adapters/choices.ts'
import FormSelect from './form-select.ts'

vi.mock('../adapters/choices.ts', () => ({ default: vi.fn() }))

const pickedIds = (): string[] =>
    vi.mocked(ChoicesAdapter).mock.calls.map(([element]) => element.id)

describe('FormSelect', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(ChoicesAdapter).mockClear()
    })

    it('creates a choices select for object pickers and select2 selects in the target', () => {
        document.body.innerHTML = `
            <select class="objectpicker" id="outside"></select>
            <div id="target">
                <select class="objectpicker" id="object"></select>
                <select class="select2" id="select2"></select>
                <select id="plain"></select>
                <input class="select2" id="input">
            </div>`

        new FormSelect().load(document.getElementById('target') as HTMLElement)

        expect(pickedIds()).toEqual(['object', 'select2'])
    })

    it('creates one choice picker for a select with both classes', () => {
        document.body.innerHTML = '<select class="objectpicker select2" id="both"></select>'

        new FormSelect().load(document)

        expect(pickedIds()).toEqual(['both'])
    })

    it('does nothing without pickers', () => {
        document.body.innerHTML = '<select></select>'

        new FormSelect().load(document)

        expect(ChoicesAdapter).not.toHaveBeenCalled()
    })
})
