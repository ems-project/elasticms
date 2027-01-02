import Choices from 'choices.js'
import SortableAdapter from './sortable.ts'
import type { InputChoice, Options } from 'choices.js'
import { luma } from '../helpers/color.ts'
import { dispatchChangeEvent } from '../helpers/events.ts'
import { stripHtmlTags } from '../helpers/html.ts'

export interface ChoicesConfig {
    type?: string
    dynamicLoading?: boolean
    searchApiUrl?: string
    searchParams?: URLSearchParams
}

type Templates = Required<ReturnType<NonNullable<Options['callbackOnCreateTemplates']>>>
type ChoiceFull = Parameters<Templates['item']>[1]

interface SearchResponse {
    items: { id: string; text: string; icon?: string | null; color?: string | null }[]
}

const classes = (value: string | string[]): string => [value].flat().join(' ')

const property = (data: ChoiceFull, name: 'icon' | 'color'): string | null | undefined => {
    const custom = data.customProperties as Record<string, string | null> | undefined
    return data.element?.dataset[name] ?? custom?.[name]
}

export default class ChoicesAdapter {
    private static readonly instances = new WeakMap<HTMLSelectElement, ChoicesAdapter>()

    readonly choices: Choices
    private readonly placeholder: string

    constructor(
        private readonly element: HTMLSelectElement,
        private readonly config: ChoicesConfig = {}
    ) {
        this.placeholder = element.dataset.querySearchLabel ?? 'Search'

        this.choices = new Choices(element, {
            placeholderValue: this.placeholder,
            removeItemButton: true,
            allowHTML: true,
            removeItems: true,
            shouldSort: false,
            callbackOnCreateTemplates: (template) => ({
                item: ({ classNames }, data) => this.renderItem(template, classNames, data),
                choice: ({ classNames }, data, selectText) =>
                    this.renderChoice(template, classNames, data, selectText)
            })
        })

        ChoicesAdapter.instances.set(element, this)

        element.addEventListener('change', () => dispatchChangeEvent(element))

        if (element.multiple) {
            element.addEventListener('addItem', () => this.togglePlaceholder())
            element.addEventListener('removeItem', () => this.togglePlaceholder())
            this.togglePlaceholder()
        }

        if (element.dataset.sortable) this.makeSortable()

        if (config.dynamicLoading ?? element.dataset.dynamicLoading) {
            element.addEventListener('search', (event) =>
                this.search((event as CustomEvent<{ value: string }>).detail.value.trim())
            )
        }
    }

    static get(element: HTMLSelectElement): ChoicesAdapter | undefined {
        return ChoicesAdapter.instances.get(element)
    }

    private renderItem(
        template: (html: string) => HTMLElement,
        classNames: Options['classNames'],
        data: ChoiceFull
    ): HTMLDivElement {
        const icon = property(data, 'icon')
        const color = property(data, 'color')
        const label = String(data.label)
        const style = color
            ? ` style="color: ${luma(color.replace('#', '')) >= 165 ? 'black' : 'white'};background-color: ${color};"`
            : ''

        const item = template(`
            <div class="${classes(classNames.item)} ${classes(data.highlighted ? classNames.highlightedState : classNames.itemSelectable)} ${data.placeholder ? classes(classNames.placeholder) : ''}" data-item data-id="${data.id}" data-value="${data.value}" ${data.active ? 'aria-selected="true"' : ''} ${data.disabled ? 'aria-disabled="true"' : ''}${style}>
                ${icon ? `<i class="${icon}"></i> ` : ''}${label}
                <button type="button" class="choices__button" aria-label="Remove item: ${stripHtmlTags(label)}" data-button="">Remove item</button>
            </div>`) as HTMLDivElement

        const button = item.querySelector('button') as HTMLButtonElement
        button.addEventListener('click', () => this.choices.removeChoice(data.value))

        return item
    }

    private renderChoice(
        template: (html: string) => HTMLElement,
        classNames: Options['classNames'],
        data: ChoiceFull,
        selectText: string
    ): HTMLDivElement {
        const icon = data.element?.dataset.icon

        if (data.value === '' && String(data.label).trim() === '') {
            return template('<div hidden></div>') as HTMLDivElement
        }

        return template(`
            <div class="${classes(classNames.item)} ${classes(classNames.itemChoice)} ${classes(data.disabled ? classNames.itemDisabled : classNames.itemSelectable)}" data-select-text="${selectText}" data-choice ${data.disabled ? 'data-choice-disabled aria-disabled="true"' : 'data-choice-selectable'} data-id="${data.id}" data-value="${data.value}" role="${data.group ? 'treeitem' : 'option'}">
                ${icon ? `<i class="${icon}"></i> ` : ''}${String(data.label)}
            </div>`) as HTMLDivElement
    }

    private async search(value: string): Promise<void> {
        const { dataset } = this.element
        const params = new URLSearchParams(this.config.searchParams)
        params.append('q', value)
        params.append('page', '1')
        params.append('type', this.config.type ?? dataset.type ?? '')
        params.append('searchId', dataset.searchId ?? '')
        params.append('querySearch', dataset.querySearch ?? '')
        if (dataset.locale !== undefined) params.append('locale', dataset.locale)
        if (dataset.referrerEmsId !== undefined)
            params.append('referrerEmsId', dataset.referrerEmsId)
        if (dataset.circleOnly !== undefined) params.append('circle', dataset.circleOnly)

        const url = this.config.searchApiUrl ?? document.body.dataset.searchApi

        try {
            const response = await fetch(`${url}?${params}`)
            const results = (await response.json()) as SearchResponse

            this.choices.clearChoices()
            if (results.items.length === 0) return

            const choices: InputChoice[] = results.items.map((item) => ({
                value: item.id,
                label: item.text,
                customProperties: { icon: item.icon ?? null, color: item.color ?? null }
            }))
            this.choices.setChoices(choices, 'value', 'label', true)
        } catch (error) {
            console.error('Error while retrieving data :', error)
        }
    }

    private togglePlaceholder(): void {
        const hasValues = (this.choices.getValue(true) as string[]).length > 0
        this.choices.input.placeholder = hasValues ? '' : this.placeholder
        this.choices.input.setWidth()
    }

    private makeSortable(): void {
        const list = this.element.parentElement?.querySelector<HTMLElement>('div.choices__list')
        if (!list) return

        new SortableAdapter(list, {
            draggable: '[data-item]',
            filter: '.choices__button',
            preventOnFilter: false,
            onEnd: () => {
                const order = Array.from(
                    list.querySelectorAll<HTMLElement>('[data-item]'),
                    (item) => item.dataset.value
                )
                const options = Array.from(this.element.options).sort(
                    (a, b) => order.indexOf(a.value) - order.indexOf(b.value)
                )
                this.element.replaceChildren(...options)
                dispatchChangeEvent(this.element)
            }
        })
    }
}
