import { afterEach, describe, expect, it, vi } from 'vitest'
import type JsonMenuNested from '../components/json-menu-nested.ts'
import FormJsonMenuNested from './form-json-menu-nested.ts'

const render = (value: string): { field: HTMLElement; input: HTMLInputElement } => {
    document.body.innerHTML = `
        <form>
            <input type="hidden" id="field" value='${value}'>
            <div class="json-menu-nested-field" data-hidden-field-id="field">
                <div class="json-menu-nested-component" id="field_json_menu_nested"></div>
            </div>
        </form>`

    return {
        field: document.querySelector<HTMLElement>('.json-menu-nested-field')!,
        input: document.querySelector<HTMLInputElement>('#field')!
    }
}

const dispatchLoad = (children: unknown[] | undefined): ReturnType<typeof vi.fn> => {
    const itemGet = vi.fn().mockResolvedValue({ item: { children } })
    const jmn = { itemGet } as unknown as JsonMenuNested
    document
        .getElementById('field_json_menu_nested')!
        .dispatchEvent(new CustomEvent('jmn-load', { bubbles: true, detail: { jmn } }))
    return itemGet
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve))

describe('FormJsonMenuNested', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('syncs the hidden field with the saved structure', async () => {
        const { input } = render('[]')
        const change = vi.fn()
        const emsChange = vi.fn()
        input.addEventListener('change', change)
        input.form!.addEventListener('ems:change', emsChange)

        new FormJsonMenuNested().load(document)
        const children = [{ id: 'a', label: 'A', type: 'page', object: {}, children: [] }]
        const itemGet = dispatchLoad(children)
        await flush()

        expect(itemGet).toHaveBeenCalledWith('_root')
        expect(input.value).toBe(JSON.stringify(children))
        expect(change).toHaveBeenCalledTimes(1)
        expect(emsChange).toHaveBeenCalledTimes(1)
    })

    it('does not dispatch a change when the structure is unchanged', async () => {
        const { input } = render('{}')
        const change = vi.fn()
        input.addEventListener('change', change)

        new FormJsonMenuNested().load(document)
        dispatchLoad([])
        await flush()

        expect(input.value).toBe('{}')
        expect(change).not.toHaveBeenCalled()
    })

    it('ignores responses without children', async () => {
        const { input } = render('[]')

        new FormJsonMenuNested().load(document)
        dispatchLoad(undefined)
        await flush()

        expect(input.value).toBe('[]')
    })

    it('initializes a field only once', async () => {
        render('[]')
        const module = new FormJsonMenuNested()
        module.load(document)
        module.load(document)

        const itemGet = dispatchLoad([])
        await flush()

        expect(itemGet).toHaveBeenCalledTimes(1)
    })
})
