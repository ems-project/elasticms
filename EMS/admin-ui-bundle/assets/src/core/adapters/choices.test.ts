import type { SortableEvent } from 'sortablejs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dispatchChangeEvent } from '../helpers/events.ts'
import ChoicesAdapter from './choices.ts'
import SortableAdapter from './sortable.ts'

vi.mock('../helpers/events.ts', () => ({ dispatchChangeEvent: vi.fn() }))
vi.mock('./sortable.ts', () => ({ default: vi.fn() }))

const render = (attributes = '', options = ''): HTMLSelectElement => {
    document.body.insertAdjacentHTML(
        'beforeend',
        `<select multiple ${attributes}>${options}</select>`
    )
    return document.body.lastElementChild as HTMLSelectElement
}

const items = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('.choices__list--multiple [data-item]'))

const choiceElements = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('div[data-choice]'))

const search = (element: HTMLSelectElement, value: string): void => {
    element.dispatchEvent(new CustomEvent('search', { detail: { value } }))
}

const respond = (items: object[]): void => {
    vi.mocked(fetch).mockResolvedValue({ json: async () => ({ items }) } as Response)
}

const requestedParams = (call = 0): URLSearchParams =>
    new URL(String(vi.mocked(fetch).mock.calls[call][0]), 'http://localhost').searchParams

describe('ChoicesAdapter', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn())
        vi.mocked(dispatchChangeEvent).mockClear()
        vi.mocked(SortableAdapter).mockClear()
    })

    afterEach(() => {
        document.body.innerHTML = ''
        delete document.body.dataset.searchApi
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
    })

    it('uses the query search label as placeholder', () => {
        render('data-query-search-label="Find"')
        render()

        const inputs = document.querySelectorAll<HTMLInputElement>('input.choices__input')

        new ChoicesAdapter(document.querySelectorAll('select')[0])
        new ChoicesAdapter(document.querySelectorAll('select')[1])

        const placeholders = Array.from(
            document.querySelectorAll<HTMLInputElement>('input.choices__input'),
            (input) => input.placeholder
        )
        expect(inputs).toHaveLength(0)
        expect(placeholders).toEqual(['Find', 'Search'])
    })

    it('returns the adapter attached to a select', () => {
        const element = render()
        const picker = new ChoicesAdapter(element)

        expect(ChoicesAdapter.get(element)).toBe(picker)
        expect(ChoicesAdapter.get(document.createElement('select'))).toBeUndefined()
    })

    it('does not toggle the placeholder for a single select', () => {
        document.body.insertAdjacentHTML('beforeend', '<select></select>')
        const element = document.body.lastElementChild as HTMLSelectElement
        const picker = new ChoicesAdapter(element)
        const setWidth = vi.spyOn(picker.choices.input, 'setWidth')

        element.dispatchEvent(new Event('addItem'))
        element.dispatchEvent(new Event('removeItem'))

        expect(setWidth).not.toHaveBeenCalled()
    })

    it('renders selected items with icon, contrasting color and remove button', () => {
        const element = render(
            '',
            `<option value="a" selected data-icon="fa fa-user" data-color="#000000">Alice</option>
             <option value="b" selected data-color="#ffffff">Bob</option>
             <option value="c" selected>Carol</option>`
        )

        new ChoicesAdapter(element)

        const [alice, bob, carol] = items()
        expect(alice.querySelector('i')?.className).toBe('fa fa-user')
        expect(alice.style.color).toBe('white')
        expect(alice.style.backgroundColor).toBe('rgb(0, 0, 0)')
        expect(bob.style.color).toBe('black')
        expect(carol.querySelector('i')).toBeNull()
        expect(carol.getAttribute('style')).toBeNull()
        expect(carol.querySelector('button')?.getAttribute('aria-label')).toBe('Remove item: Carol')
    })

    it('renders highlighted and disabled item states', () => {
        const element = render(
            '',
            `<option value="a" selected>Alice</option>
             <option value="b" selected disabled>Bob</option>`
        )
        const picker = new ChoicesAdapter(element)

        picker.choices.highlightAll()

        const [alice, bob] = items()
        expect(alice.classList.contains('is-highlighted')).toBe(true)
        expect(alice.getAttribute('aria-selected')).toBe('true')
        expect(bob.getAttribute('aria-disabled')).toBe('true')
    })

    it('renders an item that is highlighted when it is created', () => {
        const picker = new ChoicesAdapter(render())
        const toElement = (html: string): HTMLElement => {
            const template = document.createElement('template')
            template.innerHTML = html.trim()
            return template.content.firstElementChild as HTMLElement
        }
        const templates = picker.choices.config.callbackOnCreateTemplates?.call(
            picker.choices,
            toElement,
            (_, value) => String(value),
            (value) => [value].flat().join(' ')
        )

        const item = templates?.item?.(
            picker.choices.config,
            { id: 1, value: 'a', label: 'Alice', highlighted: true } as Parameters<
                NonNullable<NonNullable<typeof templates>['item']>
            >[1],
            true
        )

        expect(item?.classList.contains('is-highlighted')).toBe(true)
        expect(item?.classList.contains('choices__item--selectable')).toBe(false)
    })

    it('renders placeholder items', () => {
        const picker = new ChoicesAdapter(render())

        picker.choices.setChoices(
            [{ value: 'x', label: 'Choose', placeholder: true, selected: true }],
            'value',
            'label',
            true
        )

        expect(items()[0].classList.contains('choices__placeholder')).toBe(true)
    })

    it('removes the choice when the remove button is clicked', () => {
        const element = render('', '<option value="a" selected>Alice</option>')
        const picker = new ChoicesAdapter(element)
        const removeChoice = vi.spyOn(picker.choices, 'removeChoice')

        items()[0].querySelector('button')?.click()

        expect(removeChoice).toHaveBeenCalledWith('a')
    })

    it('renders choices with icon and select text', () => {
        const element = render(
            '',
            `<option value="a" data-icon="fa fa-user">Alice</option>
             <option value="b" disabled>Bob</option>`
        )

        new ChoicesAdapter(element)

        const [alice, bob] = choiceElements()
        expect(alice.querySelector('i')?.className).toBe('fa fa-user')
        expect(alice.dataset.selectText).toBe('Press to select')
        expect(alice.getAttribute('role')).toBe('option')
        expect(alice.hasAttribute('data-choice-selectable')).toBe(true)
        expect(bob.querySelector('i')).toBeNull()
        expect(bob.getAttribute('aria-disabled')).toBe('true')
    })

    it('hides choices without value and label', () => {
        const element = render(
            '',
            '<option value=""> </option><option value="">None</option><option value="a">Alice</option>'
        )

        new ChoicesAdapter(element)

        expect(choiceElements().map((choice) => choice.textContent?.trim())).toEqual([
            'None',
            'Alice'
        ])
    })

    it('renders grouped choices as tree items', () => {
        const element = render(
            '',
            '<optgroup label="People"><option value="a">Alice</option></optgroup>'
        )

        new ChoicesAdapter(element)

        expect(choiceElements()[0].getAttribute('role')).toBe('treeitem')
    })

    it('dispatches an ems change event on change', () => {
        const element = render()
        new ChoicesAdapter(element)

        element.dispatchEvent(new Event('change'))

        expect(dispatchChangeEvent).toHaveBeenCalledWith(element)
    })

    it('does not search without dynamic loading', () => {
        const element = render()
        new ChoicesAdapter(element)

        search(element, 'alice')

        expect(fetch).not.toHaveBeenCalled()
    })

    it('loads choices from the search api', async () => {
        document.body.dataset.searchApi = '/api/search'
        const element = render(
            'data-dynamic-loading="true" data-type="user" data-search-id="7" data-query-search="qs" data-locale="nl" data-referrer-ems-id="page:1" data-circle-only="circle"'
        )
        respond([
            { id: 'user:1', text: 'Alice', icon: 'fa fa-user', color: '#000000' },
            { id: 'user:2', text: 'Bob' }
        ])
        const picker = new ChoicesAdapter(element)

        search(element, '  ali ')

        await vi.waitFor(() => expect(choiceElements()).toHaveLength(2))
        expect(String(vi.mocked(fetch).mock.calls[0][0])).toMatch(/^\/api\/search\?/)
        expect(Object.fromEntries(requestedParams())).toEqual({
            q: 'ali',
            page: '1',
            type: 'user',
            searchId: '7',
            querySearch: 'qs',
            locale: 'nl',
            referrerEmsId: 'page:1',
            circle: 'circle'
        })

        picker.choices.setChoiceByValue('user:1')

        const [alice] = items()
        expect(alice.querySelector('i')?.className).toBe('fa fa-user')
        expect(alice.style.color).toBe('white')
    })

    it('prefers the config over the data attributes', async () => {
        document.body.dataset.searchApi = '/api/search'
        const element = render('data-type="user"')
        respond([])
        const searchParams = new URLSearchParams({ extra: 'x' })
        new ChoicesAdapter(element, {
            type: 'page',
            dynamicLoading: true,
            searchApiUrl: '/custom',
            searchParams
        })

        search(element, 'a')
        search(element, 'b')

        await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
        expect(String(vi.mocked(fetch).mock.calls[0][0])).toMatch(/^\/custom\?/)
        expect(requestedParams(0).get('type')).toBe('page')
        expect(requestedParams(0).get('extra')).toBe('x')
        expect(requestedParams(1).getAll('q')).toEqual(['b'])
        expect(searchParams.toString()).toBe('extra=x')
    })

    it('sends empty defaults and omits optional params', async () => {
        const element = render()
        respond([])
        new ChoicesAdapter(element, { dynamicLoading: true, searchApiUrl: '/api' })

        search(element, 'a')

        await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
        expect(Object.fromEntries(requestedParams())).toEqual({
            q: 'a',
            page: '1',
            type: '',
            searchId: '',
            querySearch: ''
        })
    })

    it('clears the choices when the search has no results', async () => {
        const element = render('', '<option value="a">Alice</option>')
        respond([])
        const picker = new ChoicesAdapter(element, { dynamicLoading: true, searchApiUrl: '/api' })
        const setChoices = vi.spyOn(picker.choices, 'setChoices')

        search(element, 'zzz')

        await vi.waitFor(() => expect(choiceElements()).toHaveLength(0))
        expect(setChoices).not.toHaveBeenCalled()
    })

    it('logs an error when the search fails', async () => {
        const error = new Error('offline')
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
        vi.mocked(fetch).mockRejectedValue(error)
        const element = render()
        new ChoicesAdapter(element, { dynamicLoading: true, searchApiUrl: '/api' })

        search(element, 'a')

        await vi.waitFor(() =>
            expect(consoleError).toHaveBeenCalledWith('Error while retrieving data :', error)
        )
    })

    it('does not make the items sortable by default', () => {
        new ChoicesAdapter(render('', '<option value="a" selected>Alice</option>'))

        expect(SortableAdapter).not.toHaveBeenCalled()
    })

    it('reorders the options when the items are sorted', () => {
        const element = render(
            'data-sortable="true"',
            `<option value="a" selected>Alice</option>
             <option value="b" selected>Bob</option>
             <option value="c" selected>Carol</option>`
        )
        new ChoicesAdapter(element)

        const list = items()[0].parentElement as HTMLElement
        expect(SortableAdapter).toHaveBeenCalledOnce()
        const [[sortableList, options]] = vi.mocked(SortableAdapter).mock.calls
        expect(sortableList).toBe(list)
        expect(options?.draggable).toBe('[data-item]')
        expect(options?.filter).toBe('.choices__button')
        expect(options?.preventOnFilter).toBe(false)

        list.prepend(items()[2])
        options?.onEnd?.({} as SortableEvent)

        expect(Array.from(element.options, (option) => option.value)).toEqual(['c', 'a', 'b'])
        expect(dispatchChangeEvent).toHaveBeenCalledWith(element)
    })

    it('skips sorting when the choices list is missing', () => {
        const element = render('data-sortable="true"')
        const querySelector = HTMLElement.prototype.querySelector
        vi.spyOn(HTMLElement.prototype, 'querySelector').mockImplementation(function (
            this: HTMLElement,
            selector: string
        ) {
            return selector === 'div.choices__list' ? null : querySelector.call(this, selector)
        })

        new ChoicesAdapter(element)

        expect(SortableAdapter).not.toHaveBeenCalled()
    })
})
