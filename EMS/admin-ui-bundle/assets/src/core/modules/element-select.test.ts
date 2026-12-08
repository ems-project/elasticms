import { afterEach, describe, expect, it, vi } from 'vitest'
import ChoicesSelect from '../widgets/choices-select'
import Select from './element-select'

vi.mock('../widgets/choices-select', () => ({ default: vi.fn() }))

const pickedIds = (): string[] => vi.mocked(ChoicesSelect).mock.calls.map(([element]) => element.id)

describe('Select', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.mocked(ChoicesSelect).mockClear()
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

        new Select().load(document.getElementById('target') as HTMLElement)

        expect(pickedIds()).toEqual(['object', 'select2'])
    })

    it('creates one choice picker for a select with both classes', () => {
        document.body.innerHTML = '<select class="objectpicker select2" id="both"></select>'

        new Select().load(document)

        expect(pickedIds()).toEqual(['both'])
    })

    it('does nothing without pickers', () => {
        document.body.innerHTML = '<select></select>'

        new Select().load(document)

        expect(ChoicesSelect).not.toHaveBeenCalled()
    })
})
