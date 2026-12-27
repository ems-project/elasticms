import { afterEach, describe, expect, it } from 'vitest'
import GroupedCheckbox from './checkbox-toggle-all.ts'

const change = (selector: string, checked: boolean): void => {
    const controller = document.querySelector<HTMLInputElement>(selector)!
    controller.checked = checked
    controller.dispatchEvent(new Event('change'))
}

const checked = (...selectors: string[]): boolean[] =>
    selectors.map(
        (selector) => document.querySelector<HTMLInputElement>(selector)?.checked as boolean
    )

describe('GroupedCheckbox', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('checks direct and nested targets from a controller', () => {
        document.body.innerHTML = `
            <input id="all" data-grouped-checkbox-target=".item">
            <input id="direct" class="item" type="checkbox">
            <label class="item"><input id="nested" type="checkbox"></label>
        `
        new GroupedCheckbox().load(document)

        change('#all', true)

        expect(checked('#direct', '#nested')).toEqual([true, true])
    })

    it('unchecks every matching target', () => {
        document.body.innerHTML = `
            <input id="all" data-grouped-checkbox-target=".item">
            <input class="item" type="checkbox" checked>
            <input class="item" type="checkbox" checked>
            <input id="other" type="checkbox" checked>
        `
        new GroupedCheckbox().load(document)

        change('#all', false)

        expect(checked('.item', '#other')).toEqual([false, true])
    })

    it('only registers controllers inside the target', () => {
        document.body.innerHTML = `
            <div id="target">
                <input id="inside" data-grouped-checkbox-target=".inside-item">
            </div>
            <input id="outside" data-grouped-checkbox-target=".outside-item">
            <input class="inside-item" type="checkbox">
            <input class="outside-item" type="checkbox">
        `
        new GroupedCheckbox().load(document.getElementById('target') as HTMLElement)

        change('#inside', true)
        change('#outside', true)

        expect(checked('.inside-item', '.outside-item')).toEqual([true, false])
    })

    it('does nothing when no controller exists', () => {
        document.body.innerHTML = '<input type="checkbox">'

        new GroupedCheckbox().load(document)

        expect(checked('input')).toEqual([false])
    })
})
