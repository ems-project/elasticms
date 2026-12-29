import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChoicesAdapter from '../adapters/choices'
import ajaxRequest from '../components/ajaxRequest'
import ViewCriteria from './view-criteria'

vi.mock('../adapters/choices', () => ({ default: vi.fn() }))
vi.mock('../components/ajaxRequest', () => ({ default: { post: vi.fn() } }))

const fail = vi.fn<(callback: () => void) => void>()

const select = (id: string): HTMLSelectElement => document.getElementById(id) as HTMLSelectElement

const change = (id: string, value: string): void => {
    select(id).value = value
    select(id).dispatchEvent(new Event('change'))
}

describe('ViewCriteria', () => {
    beforeEach(() => {
        vi.mocked(ajaxRequest.post).mockReturnValue({ fail } as never)
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('does nothing without a criteria view', () => {
        document.body.innerHTML = '<select></select>'

        new ViewCriteria().load(document)

        expect(ChoicesAdapter).not.toHaveBeenCalled()
    })

    describe('filter', () => {
        const COLUMN = 'criteria_filter_columnCriteria'
        const ROW = 'criteria_filter_rowCriteria'

        const render = (names: string[], column: string, row: string): void => {
            const options = names.map((name) => `<option value="${name}">${name}</option>`).join('')
            document.body.innerHTML = `
                <select id="${COLUMN}">${options}</select>
                <select id="${ROW}">${options}</select>`
            select(COLUMN).value = column
            select(ROW).value = row
            new ViewCriteria().load(document)
        }

        const values = (): string[] => [select(COLUMN).value, select(ROW).value]

        it('moves the other select when both get the same criterion', () => {
            render(['audience', 'theme', 'region'], 'theme', 'audience')
            expect(values()).toEqual(['theme', 'audience'])

            change(COLUMN, 'audience')
            expect(values()).toEqual(['audience', 'theme'])

            change(ROW, 'audience')
            expect(values()).toEqual(['theme', 'audience'])
        })

        it('leaves different criteria untouched', () => {
            render(['audience', 'theme', 'region'], 'theme', 'audience')

            change(COLUMN, 'region')

            expect(values()).toEqual(['region', 'audience'])
        })

        it('separates equal criteria on load', () => {
            render(['audience', 'theme'], 'audience', 'audience')

            expect(values()).toEqual(['audience', 'theme'])
        })

        it('accepts a single criterion', () => {
            render(['audience'], 'audience', 'audience')

            expect(values()).toEqual(['audience', 'audience'])
        })
    })

    describe('table', () => {
        const render = (tableFilters: string): void => {
            document.body.innerHTML = `
                <form id="criteria-form" data-api-search="/search.json" data-category="cat:1"
                    data-environment-name="preview" data-type-name="procedure"
                    data-add-url="/add" data-remove-url="/remove" data-criteria-field="criteria">
                    <table id="CriteriaUpdateCustomViewTable" data-filters='${tableFilters}'>
                        <tr><td data-filters='{"audience":"audience:1","theme":"theme:1"}'>
                            <select id="cell" multiple></select>
                        </td></tr>
                    </table>
                </form>`
            new ViewCriteria().load(document)
        }

        const trigger = (type: string): void => {
            select('cell').dispatchEvent(
                new CustomEvent(type, { detail: { value: 'procedure:1' } })
            )
        }

        it('makes every cell searchable', () => {
            render('[]')

            expect(ChoicesAdapter).toHaveBeenCalledOnce()
            const [element, config] = vi.mocked(ChoicesAdapter).mock.calls[0]
            expect(element).toBe(select('cell'))
            expect(config).toMatchObject({
                dynamicLoading: true,
                searchApiUrl: '/search.json',
                type: 'procedure'
            })
            expect(config?.searchParams?.toString()).toBe('environment=preview&category=cat%3A1')
        })

        it.each([
            ['addItem', '/add'],
            ['removeItem', '/remove']
        ])('posts the cell filters on %s', (type, url) => {
            render('{"region":"region:1"}')

            trigger(type)

            expect(ajaxRequest.post).toHaveBeenCalledExactlyOnceWith(url, {
                filters: { audience: 'audience:1', theme: 'theme:1', region: 'region:1' },
                target: 'procedure:1',
                category: 'cat:1',
                criteriaField: 'criteria'
            })
        })

        it('ignores the empty array twig renders without extra filters', () => {
            render('[]')

            trigger('addItem')

            expect(vi.mocked(ajaxRequest.post).mock.calls[0][1]).toMatchObject({
                filters: { audience: 'audience:1', theme: 'theme:1' }
            })
        })

        it('falls back to empty values without data attributes', () => {
            document.body.innerHTML = `
                <form id="criteria-form">
                    <table id="CriteriaUpdateCustomViewTable">
                        <tr><td data-filters='{"audience":"audience:1"}'>
                            <select id="cell" multiple></select>
                        </td></tr>
                    </table>
                </form>`
            new ViewCriteria().load(document)

            const config = vi.mocked(ChoicesAdapter).mock.calls[0][1]
            expect(config?.searchParams?.toString()).toBe('environment=&category=')

            trigger('addItem')
            expect(vi.mocked(ajaxRequest.post).mock.calls[0][1]).toMatchObject({
                filters: { audience: 'audience:1' }
            })
        })

        it('reports out of sync when saving fails', () => {
            const outOfSync = vi.fn()
            document.addEventListener('ems:out-of-sync', outOfSync, { once: true })
            render('[]')

            trigger('addItem')
            expect(outOfSync).not.toHaveBeenCalled()

            fail.mock.calls[0][0]()
            expect(outOfSync).toHaveBeenCalledOnce()
        })
    })
})
