import { describe, expect, it, vi } from 'vitest'
import { dispatchChangeEvent, dispatchEmsElementEvent, dispatchEmsEvent } from './events.ts'

describe('dispatchEmsEvent', () => {
    it('dispatches a custom event with detail on the document', () => {
        const listener = vi.fn()
        document.addEventListener('ems:notice', listener)

        dispatchEmsEvent('ems:notice', ['Saved'])

        expect(listener).toHaveBeenCalledOnce()
        expect(listener.mock.calls[0][0].detail).toEqual(['Saved'])
        document.removeEventListener('ems:notice', listener)
    })

    it('dispatches on a given document', () => {
        const doc = document.implementation.createHTMLDocument()
        const listener = vi.fn()
        doc.addEventListener('ems:dom-added', listener)
        const target = doc.createElement('div')

        dispatchEmsEvent('ems:dom-added', { target }, doc)

        expect(listener).toHaveBeenCalledOnce()
        expect(listener.mock.calls[0][0].detail).toEqual({ target })
    })
})

describe('dispatchChangeEvent', () => {
    it('dispatches ems:change on the parent form', () => {
        const form = document.createElement('form')
        const input = document.createElement('input')
        form.appendChild(input)
        const listener = vi.fn()
        form.addEventListener('ems:change', listener)

        dispatchChangeEvent(input)

        expect(listener).toHaveBeenCalledOnce()
        expect(listener.mock.calls[0][0].detail).toEqual({ form, input })
    })

    it('does nothing without a parent form', () => {
        const input = document.createElement('input')
        const listener = vi.fn()
        input.addEventListener('ems:change', listener)

        dispatchChangeEvent(input)

        expect(listener).not.toHaveBeenCalled()
    })
})

describe('dispatchEmsElementEvent', () => {
    it('dispatches a custom event with detail on the element', () => {
        const form = document.createElement('form')
        const response = { success: false } as const
        const listener = vi.fn()
        form.addEventListener('ems:form-fail', listener)

        dispatchEmsElementEvent(form, 'ems:form-fail', { form, response })

        expect(listener).toHaveBeenCalledOnce()
        expect(listener.mock.calls[0][0].detail).toEqual({ form, response })
    })
})
