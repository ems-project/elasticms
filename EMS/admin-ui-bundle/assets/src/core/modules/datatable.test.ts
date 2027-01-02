import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DataTableAdapter from '../adapters/datatables.ts'
import Datatable from './datatable.ts'

const { onDraw } = vi.hoisted(() => ({ onDraw: vi.fn() }))

vi.mock('../adapters/datatables.ts', () => ({
    default: vi.fn(function (element: HTMLElement) {
        return { api: { id: element.id }, onDraw }
    })
}))

const renderTable = (id: string, rows: number, options?: string): HTMLTableElement => {
    const body = Array.from(
        { length: rows },
        (_, i) =>
            `<tr><td><input type="checkbox" name="${id}-select[]" value="${i}"></td><td>Row ${i}</td></tr>`
    ).join('')

    document.body.insertAdjacentHTML(
        'beforeend',
        `<table id="${id}" data-datatable='${options ?? '{}'}'><tbody>${body}</tbody></table>`
    )

    return document.getElementById(id) as HTMLTableElement
}

describe('Datatable', () => {
    beforeEach(() => {
        window.dataTables = undefined
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('creates a datatable with the parsed options and registers its api on window', () => {
        const table = renderTable('users', 3, '{"pageLength":25}')

        new Datatable().load(document)

        expect(DataTableAdapter).toHaveBeenCalledWith(table, { pageLength: 25 })
        expect(window.dataTables?.users).toEqual({ id: 'users' })
    })

    it('uses empty options with an empty data-datatable attribute', () => {
        const table = renderTable('empty', 1, '')

        new Datatable().load(document)

        expect(DataTableAdapter).toHaveBeenCalledWith(table, {})
    })

    it('only loads tables inside the target', () => {
        const container = document.createElement('div')
        document.body.append(container)
        renderTable('outside', 1)
        container.append(renderTable('inside', 1))

        new Datatable().load(container)

        expect(window.dataTables?.inside).toBeDefined()
        expect(window.dataTables?.outside).toBeUndefined()
    })

    it('loads the added rows on draw', () => {
        const onDomAdded = vi.fn()
        document.addEventListener('ems:dom-added', onDomAdded, { once: true })
        const table = renderTable('draw', 1)
        new Datatable().load(document)

        vi.mocked(onDraw).mock.calls[0][0]()

        expect(onDomAdded.mock.calls[0][0].detail).toEqual({ target: table })
    })

    it('dispatches the button event with the checked values', () => {
        const table = renderTable('selectable', 3)
        document.body.insertAdjacentHTML(
            'beforeend',
            `<button data-datatable-target="selectable" data-datatable-event="delete-selection"></button>`
        )
        new Datatable().load(document)

        table.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((checkbox) => {
            checkbox.checked = checkbox.value !== '1'
        })

        const listener = vi.fn()
        table.addEventListener('delete-selection', listener)
        document.querySelector<HTMLButtonElement>('button')?.click()

        expect(listener).toHaveBeenCalledOnce()
        expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ selection: ['0', '2'] })
    })

    it('ignores buttons without an event name', () => {
        const table = renderTable('noevent', 1)
        document.body.insertAdjacentHTML(
            'beforeend',
            `<button data-datatable-target="noevent"></button>`
        )
        new Datatable().load(document)

        const dispatch = vi.spyOn(table, 'dispatchEvent')
        document.querySelector<HTMLButtonElement>('button')?.click()

        expect(dispatch).not.toHaveBeenCalled()
    })
})
