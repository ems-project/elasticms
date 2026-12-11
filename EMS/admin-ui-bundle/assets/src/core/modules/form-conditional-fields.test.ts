import { afterEach, describe, expect, it, vi } from 'vitest'
import FormConditionalFields from './form-conditional-fields.ts'

const display = (id: string): string =>
    (document.getElementById(id)?.closest<HTMLElement>('.form-group') as HTMLElement).style.display

describe('FormConditionalFields', () => {
    afterEach(() => {
        document.body.innerHTML = ''
        vi.restoreAllMocks()
    })

    it('shows matching fields and hides the others on load', () => {
        document.body.innerHTML = `
            <div class="fields-to-display-by-value">
                <select class="fields-to-display-by-input-value">
                    <option value="text">Text</option>
                    <option value="file" selected>File</option>
                </select>
                <div class="form-group"><input id="text" class="fields-to-display-for fields-to-display-for-text"></div>
                <div class="form-group"><input id="file" class="fields-to-display-for fields-to-display-for-file"></div>
            </div>
        `

        new FormConditionalFields().load(document)

        expect(display('text')).toBe('none')
        expect(display('file')).toBe('block')
    })

    it('updates fields when the input changes', () => {
        document.body.innerHTML = `
            <div class="fields-to-display-by-value">
                <select class="fields-to-display-by-input-value">
                    <option value="text" selected>Text</option>
                    <option value="file">File</option>
                </select>
                <div class="form-group"><input id="text" class="fields-to-display-for fields-to-display-for-text"></div>
                <div class="form-group"><input id="file" class="fields-to-display-for fields-to-display-for-file"></div>
            </div>
        `
        const module = new FormConditionalFields()
        module.load(document)
        const select = document.querySelector<HTMLSelectElement>('select') as HTMLSelectElement

        select.value = 'file'
        select.dispatchEvent(new Event('change'))

        expect(display('text')).toBe('none')
        expect(display('file')).toBe('block')
    })

    it('supports loading the conditional input as the target', () => {
        document.body.innerHTML = `
            <div class="fields-to-display-by-value">
                <select class="fields-to-display-by-input-value">
                    <option value="text" selected>Text</option>
                </select>
                <div class="form-group"><input id="other" class="fields-to-display-for fields-to-display-for-other"></div>
            </div>
        `
        const select = document.querySelector<HTMLSelectElement>('select') as HTMLSelectElement

        new FormConditionalFields().load(select)

        expect(display('other')).toBe('none')
    })

    it('ignores inputs without a container', () => {
        document.body.innerHTML = `
            <select class="fields-to-display-by-input-value">
                <option value="text" selected>Text</option>
            </select>
            <div class="form-group"><input id="text" class="fields-to-display-for fields-to-display-for-text"></div>
        `

        expect(() => new FormConditionalFields().load(document)).not.toThrow()
        expect(display('text')).toBe('')
    })

    it('skips fields without a form group', () => {
        document.body.innerHTML = `
            <div class="fields-to-display-by-value">
                <select class="fields-to-display-by-input-value">
                    <option value="file" selected>File</option>
                </select>
                <input id="orphan" class="fields-to-display-for fields-to-display-for-text">
                <div class="form-group"><input id="file" class="fields-to-display-for fields-to-display-for-file"></div>
            </div>
        `

        expect(() => new FormConditionalFields().load(document)).not.toThrow()
        expect(display('file')).toBe('block')
    })

    it('registers the change listener only once when loaded twice', () => {
        document.body.innerHTML = `
            <div class="fields-to-display-by-value">
                <select class="fields-to-display-by-input-value">
                    <option value="text" selected>Text</option>
                </select>
                <div class="form-group"><input id="text" class="fields-to-display-for fields-to-display-for-text"></div>
            </div>
        `
        const select = document.querySelector<HTMLSelectElement>('select') as HTMLSelectElement
        const spy = vi.spyOn(select, 'addEventListener')
        const module = new FormConditionalFields()

        module.load(document)
        module.load(document)

        expect(spy).toHaveBeenCalledTimes(1)
        expect(display('text')).toBe('block')
    })
})
