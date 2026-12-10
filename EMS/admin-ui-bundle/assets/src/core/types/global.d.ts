import type { DataTableApi } from '../adapters/datatables'
import type JsonMenuNestedComponent from '../core/components/jsonMenuNestedComponent'

type EmsMessagesEvent = CustomEvent<string[] | null>

declare global {
    interface Window {
        jsonMenuNestedComponents: Record<string, JsonMenuNestedComponent>
        EmsListeners: typeof EmsListeners
        dataTables?: Record<string, DataTableApi>
    }
    interface HTMLElementEventMap {
        'ems:change': CustomEvent<{ form: HTMLFormElement; input: HTMLElement }>
        'ems:form-fail': CustomEvent<{ form: HTMLFormElement; response: Response }>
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
