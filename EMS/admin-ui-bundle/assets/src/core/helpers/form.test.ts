import { afterEach, describe, expect, it } from 'vitest'
import { serializeForm } from './form.ts'

describe('serializeForm', () => {
    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('serializes successful string controls in form order', () => {
        document.body.innerHTML = `
            <form>
                <input name="title" value="Hello world">
                <input name="tag" value="one">
                <input name="tag" value="two">
                <input name="disabled" value="ignored" disabled>
                <input name="unchecked" type="checkbox" value="ignored">
                <input name="checked" type="checkbox" value="yes" checked>
                <input value="unnamed">
                <textarea name="description">A & B</textarea>
            </form>
        `

        expect(serializeForm(document.querySelector('form')!)).toBe(
            'title=Hello+world&tag=one&tag=two&checked=yes&description=A+%26+B'
        )
    })

    it('excludes file values while preserving other controls', () => {
        document.body.innerHTML = `
            <form>
                <input name="before" value="first">
                <input name="upload" type="file">
                <input name="after" value="last">
            </form>
        `

        expect(serializeForm(document.querySelector('form')!)).toBe('before=first&after=last')
    })

    it('returns an empty string for an empty form', () => {
        document.body.innerHTML = '<form></form>'

        expect(serializeForm(document.querySelector('form')!)).toBe('')
    })
})
