import { afterEach, describe, expect, it } from 'vitest'
import ActionManagedAlias from './action-managed-alias.ts'

const MARKUP = `
    <form>
        <select id="managed_alias_align_indexes">
            <option value="">none</option>
            <option value="alias-a" data-indexes='["index-1","index-2"]'>alias a</option>
            <option value="alias-b" data-indexes='[]'>alias b</option>
            <option value="alias-c">alias c</option>
        </select>
        <input type="checkbox" class="align-index" value="index-1">
        <input type="checkbox" class="align-index" value="index-2">
        <input type="checkbox" class="align-index" value="index-3" checked>
    </form>
`

const getSelect = (): HTMLSelectElement =>
    document.querySelector('#managed_alias_align_indexes') as HTMLSelectElement

const getCheckbox = (value: string): HTMLInputElement =>
    document.querySelector(`input.align-index[value="${value}"]`) as HTMLInputElement

const choose = (value: string): void => {
    const select = getSelect()
    select.value = value
    select.dispatchEvent(new Event('change'))
}

describe('ActionManagedAlias', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('checks the form checkboxes that match the selected alias indexes', () => {
        document.body.innerHTML = MARKUP
        new ActionManagedAlias().load(document)

        choose('alias-a')

        expect(getCheckbox('index-1').checked).toBe(true)
        expect(getCheckbox('index-2').checked).toBe(true)
        expect(getCheckbox('index-3').checked).toBe(false)
    })

    it('unchecks all checkboxes when the alias has no indexes', () => {
        document.body.innerHTML = MARKUP
        new ActionManagedAlias().load(document)

        choose('alias-b')

        expect(getCheckbox('index-1').checked).toBe(false)
        expect(getCheckbox('index-2').checked).toBe(false)
        expect(getCheckbox('index-3').checked).toBe(false)
    })

    it('leaves checkboxes untouched when the selected option has no data-indexes', () => {
        document.body.innerHTML = MARKUP
        new ActionManagedAlias().load(document)

        choose('alias-c')

        expect(getCheckbox('index-3').checked).toBe(true)
        expect(getCheckbox('index-1').checked).toBe(false)
    })

    it('only changes checkboxes inside the same form as the select', () => {
        document.body.innerHTML = `${MARKUP}<input type="checkbox" class="align-index" value="index-1">`
        new ActionManagedAlias().load(document)

        choose('alias-a')

        const outside = document.querySelectorAll<HTMLInputElement>('input.align-index')[3]
        expect(outside.checked).toBe(false)
    })

    it('binds only to selects inside the given target element', () => {
        document.body.innerHTML = `<div id="target">${MARKUP}</div>${MARKUP}`
        new ActionManagedAlias().load(document.querySelector('#target') as HTMLElement)

        const selects = document.querySelectorAll<HTMLSelectElement>('#managed_alias_align_indexes')
        selects[1].value = 'alias-a'
        selects[1].dispatchEvent(new Event('change'))

        expect(document.querySelectorAll<HTMLInputElement>('input.align-index')[3].checked).toBe(
            false
        )
    })
})
