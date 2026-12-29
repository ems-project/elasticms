import type { EmsModule } from '../types/ems-module'
import ajaxRequest from '../components/ajaxRequest'
import ChoicesAdapter from '../adapters/choices'
import { dispatchEmsEvent } from '../helpers/events'

const COLUMN_SELECTOR = '#criteria_filter_columnCriteria'
const ROW_SELECTOR = '#criteria_filter_rowCriteria'
const TABLE_FORM_SELECTOR = '#criteria-form'
const CELL_SELECTOR = '#CriteriaUpdateCustomViewTable td[data-filters] select'

type Filters = Record<string, string>

const parseFilters = (element: HTMLElement | null): Filters =>
    JSON.parse(element?.dataset.filters ?? '{}') as Filters

export default class ViewCriteria implements EmsModule {
    load(target: Document | HTMLElement): void {
        this.loadFilter(target)
        this.loadTable(target)
    }

    private loadFilter(target: Document | HTMLElement): void {
        const column = target.querySelector<HTMLSelectElement>(COLUMN_SELECTOR)
        const row = target.querySelector<HTMLSelectElement>(ROW_SELECTOR)
        if (!column || !row) {
            return
        }

        column.addEventListener('change', () => this.keepDifferent(column, row))
        row.addEventListener('change', () => this.keepDifferent(row, column))
        this.keepDifferent(column, row)
    }

    private keepDifferent(changed: HTMLSelectElement, other: HTMLSelectElement): void {
        if (changed.value !== other.value) {
            return
        }
        const alternative = Array.from(other.options).find(({ value }) => value !== changed.value)
        if (alternative) {
            other.value = alternative.value
        }
    }

    private loadTable(target: Document | HTMLElement): void {
        const form = target.querySelector<HTMLFormElement>(TABLE_FORM_SELECTOR)
        form?.querySelectorAll<HTMLSelectElement>(CELL_SELECTOR).forEach((select) => {
            this.loadCell(select, form.dataset)
        })
    }

    private loadCell(select: HTMLSelectElement, config: DOMStringMap): void {
        const filters = {
            ...parseFilters(select.closest('td')),
            ...parseFilters(select.closest('table'))
        }
        const post = (url: string | undefined, event: Event): void => {
            ajaxRequest
                .post(url, {
                    filters,
                    target: (event as CustomEvent<{ value: string }>).detail.value,
                    category: config.category,
                    criteriaField: config.criteriaField
                })
                .fail(() => dispatchEmsEvent('ems:out-of-sync', undefined))
        }

        new ChoicesAdapter(select, {
            dynamicLoading: true,
            searchApiUrl: config.apiSearch,
            searchParams: new URLSearchParams({
                environment: config.environmentName ?? '',
                category: config.category ?? ''
            }),
            type: config.typeName
        })
        select.addEventListener('addItem', (event) => post(config.addUrl, event))
        select.addEventListener('removeItem', (event) => post(config.removeUrl, event))
    }
}
