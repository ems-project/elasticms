import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Core from '../core'
import Datatable from './datatable'

vi.mock('../core', () => ({ default: { load: vi.fn() } }))

const renderTable = (id: string, rows: number, options: object = {}): HTMLTableElement => {
    const body = Array.from(
        { length: rows },
        (_, i) =>
            `<tr><td><input type="checkbox" name="${id}-select[]" value="${i}"></td><td>Row ${i}</td></tr>`
    ).join('')

    document.body.insertAdjacentHTML(
        'beforeend',
        `<table id="${id}" data-datatable='${JSON.stringify(options)}'>
            <thead><tr><th>Select</th><th>Name</th></tr></thead>
            <tbody>${body}</tbody>
        </table>`
    )

    return document.getElementById(id) as HTMLTableElement
}

const paging = (table: HTMLElement): Element | null | undefined =>
    table.closest('.dt-container')?.querySelector('.dt-paging')

describe('Datatable', () => {
    beforeEach(() => {
        document.documentElement.lang = 'en'
        window.dataTables = undefined
        vi.mocked(Core.load).mockClear()
    })

    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('initializes tables and registers them on window', () => {
        renderTable('users', 3)

        new Datatable().load(document)

        expect(window.dataTables?.users).toBeDefined()
        expect(window.dataTables?.users.rows().count()).toBe(3)
    })

    it('initializes tables with an empty data-datatable attribute', () => {
        renderTable('empty', 1)
        document.getElementById('empty')?.setAttribute('data-datatable', '')

        new Datatable().load(document)

        expect(window.dataTables?.empty).toBeDefined()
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

    it('uses the document language when no language option is given', () => {
        document.documentElement.lang = 'nl-BE'
        renderTable('nl', 1)

        new Datatable().load(document)

        expect(window.dataTables?.nl.i18n('search', '')).toBe('Zoeken:')
    })

    it('keeps an explicit language option', () => {
        document.documentElement.lang = 'fr'
        renderTable('custom', 1, { language: { search: 'Custom:' } })

        new Datatable().load(document)

        expect(window.dataTables?.custom.i18n('search', '')).toBe('Custom:')
    })

    it('hides paging with a single page and shows it with multiple pages', () => {
        const single = renderTable('single', 5, { pageLength: 10 })
        const multiple = renderTable('multiple', 15, { pageLength: 10 })

        new Datatable().load(document)

        expect(paging(single)?.classList.contains('d-none')).toBe(true)
        expect(paging(multiple)?.classList.contains('d-none')).toBe(false)
    })

    it('updates paging visibility and calls Core.load on draw', () => {
        const table = renderTable('filter', 15, { pageLength: 10 })
        new Datatable().load(document)
        vi.mocked(Core.load).mockClear()

        window.dataTables?.filter.search('Row 14').draw()

        expect(paging(table)?.classList.contains('d-none')).toBe(true)
        expect(Core.load).toHaveBeenCalledWith(table)

        window.dataTables?.filter.search('').draw()

        expect(paging(table)?.classList.contains('d-none')).toBe(false)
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
