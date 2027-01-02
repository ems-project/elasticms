import type { DataTableApi } from '../adapters/datatables.ts'
import type JsonMenuNestedComponent from '../components/json-menu-nested.ts'
import type { EmsFailure } from '../helpers/request.ts'

type EmsMessagesEvent = CustomEvent<string[] | null>

declare global {
    interface Window {
        jsonMenuNestedComponents: Record<string, JsonMenuNestedComponent>
        EmsListeners: typeof EmsListeners
        bootstrap: typeof import('bootstrap')
        dataTables?: Record<string, DataTableApi>
    }
    interface HTMLElementEventMap {
        'ems:change': CustomEvent<{ form: HTMLFormElement; input: HTMLElement }>
        'ems:form-fail': CustomEvent<{ form: HTMLFormElement; response: EmsFailure }>
    }
    interface DocumentEventMap {
        'ems:activity:start': CustomEvent<void>
        'ems:activity:stop': CustomEvent<void>
        'ems:activity:messages': EmsMessagesEvent
        'ems:ctrl-save': CustomEvent<{ parentEvent: KeyboardEvent }>
        'ems:dom-added': CustomEvent<{ target: HTMLElement }>
        'ems:notice': EmsMessagesEvent
        'ems:warning': EmsMessagesEvent
        'ems:error': EmsMessagesEvent
        'ems:out-of-sync': CustomEvent<void>
    }
}
