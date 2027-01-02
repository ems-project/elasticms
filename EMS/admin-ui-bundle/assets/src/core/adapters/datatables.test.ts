import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DataTableAdapter from './datatables.ts'

const renderTable = (id: string, rows: number): HTMLTableElement => {
    const body = Array.from({ length: rows }, (_, i) => `<tr><td>Row ${i}</td></tr>`).join('')

    document.body.insertAdjacentHTML(
        'beforeend',
        `<table id="${id}"><thead><tr><th>Name</th></tr></thead><tbody>${body}</tbody></table>`
    )

    return document.getElementById(id) as HTMLTableElement
}

const paging = (table: HTMLElement): Element | null | undefined =>
    table.closest('.dt-container')?.querySelector('.dt-paging')

describe('DataTableAdapter', () => {
    beforeEach(() => {
        document.documentElement.lang = 'en'
    })

    afterEach(() => {
        document.body.innerHTML = ''
    })

    it('creates a datatable with the given options', () => {
        const adapter = new DataTableAdapter(renderTable('users', 3), { pageLength: 25 })

        expect(adapter.api.rows().count()).toBe(3)
        expect(adapter.api.page.len()).toBe(25)
    })

    it('creates a datatable without options', () => {
        const adapter = new DataTableAdapter(renderTable('plain', 1))

        expect(adapter.api.rows().count()).toBe(1)
    })

    it('uses the document language when no language option is given', () => {
        document.documentElement.lang = 'nl-BE'

        const adapter = new DataTableAdapter(renderTable('nl', 1))

        expect(adapter.api.i18n('search', '')).toBe('Zoeken:')
    })

    it('keeps an explicit language option', () => {
        document.documentElement.lang = 'fr'

        const adapter = new DataTableAdapter(renderTable('custom', 1), {
            language: { search: 'Custom:' }
        })

        expect(adapter.api.i18n('search', '')).toBe('Custom:')
    })

    it('hides paging with a single page and shows it with multiple pages', () => {
        const single = renderTable('single', 5)
        const multiple = renderTable('multiple', 15)

        new DataTableAdapter(single, { pageLength: 10 })
        new DataTableAdapter(multiple, { pageLength: 10 })

        expect(paging(single)?.classList.contains('d-none')).toBe(true)
        expect(paging(multiple)?.classList.contains('d-none')).toBe(false)
    })

    it('updates paging visibility and calls the draw callbacks on draw', () => {
        const table = renderTable('filter', 15)
        const adapter = new DataTableAdapter(table, { pageLength: 10 })
        const callback = vi.fn()
        adapter.onDraw(callback)

        adapter.api.search('Row 14').draw()

        expect(paging(table)?.classList.contains('d-none')).toBe(true)
        expect(callback).toHaveBeenCalledOnce()

        adapter.api.search('').draw()

        expect(paging(table)?.classList.contains('d-none')).toBe(false)
        expect(callback).toHaveBeenCalledTimes(2)
    })
})
