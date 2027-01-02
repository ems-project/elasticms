import { dispatchChangeEvent } from '../helpers/events.ts'
import type { EmsModule } from '../types/ems-module.ts'

interface CkEditorInstance {
    setReadOnly(readOnly: boolean): void
    setData(data: string): void
}

declare const CKEDITOR: { instances: Record<string, CkEditorInstance> } | undefined

interface MercureToken {
    url: string
    topics: string[]
}

interface MercureMessage {
    revisionId: string
    response: Record<string, string>
}

interface FieldActionResponse {
    outputFields?: string[]
}

type FieldElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

const FORM_SELECTOR = 'form[name="revision"]'
const BUTTON_SELECTOR = '.field-action'
const MERCURE_TOKEN_URL = '/mercure/token'

export default class RevisionFieldAction implements EmsModule {
    private subscribedRevisionId: string | null = null

    public load(target: Document | HTMLElement): void {
        const revisionId =
            document.querySelector<HTMLFormElement>(FORM_SELECTOR)?.dataset.revisionId
        if (!revisionId) {
            return
        }

        const buttons = Array.from(target.querySelectorAll<HTMLElement>(BUTTON_SELECTOR)).filter(
            (button) => !button.dataset.fieldActionInitialized
        )
        if (buttons.length === 0) {
            return
        }

        buttons.forEach((button) => {
            button.dataset.fieldActionInitialized = 'true'
            button.addEventListener('click', (event) => {
                event.preventDefault()
                void this.runAction(button)
            })
        })

        void this.subscribe(revisionId)
    }

    private async runAction(button: HTMLElement): Promise<void> {
        const { fieldId, revisionId } = button.dataset
        if (!fieldId || !revisionId) {
            return
        }

        try {
            const response = await fetch(`/action/revision/${revisionId}/field/${fieldId}`)
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            const { outputFields = [] } = (await response.json()) as FieldActionResponse
            outputFields.forEach((name) => this.disableField(name))
        } catch (error) {
            console.error('Failed to send action:', error)
        }
    }

    private async subscribe(revisionId: string): Promise<void> {
        if (this.subscribedRevisionId === revisionId) {
            return
        }

        this.subscribedRevisionId = revisionId

        try {
            const response = await fetch(MERCURE_TOKEN_URL)
            const { url, topics } = (await response.json()) as MercureToken
            const hubUrl = new URL(url)
            topics.forEach((topic) => hubUrl.searchParams.append('match', topic))

            const eventSource = new EventSource(hubUrl, { withCredentials: true })
            eventSource.onmessage = (event: MessageEvent<string>) => {
                const message = JSON.parse(event.data) as MercureMessage
                if (message.revisionId === revisionId) {
                    this.applyResponse(message.response)
                }
            }
            eventSource.onerror = (error) => console.error('EventSource failed:', error)
        } catch (error) {
            this.subscribedRevisionId = null
            console.error('Failed to subscribe to Mercure:', error)
        }
    }

    private applyResponse(response: Record<string, string>): void {
        Object.entries(response).forEach(([name, value]) => {
            const element = this.findField(name)
            if (!element) {
                return
            }

            const editor = this.findEditor(element)
            if (editor) {
                editor.setReadOnly(false)
                editor.setData(value)
            } else {
                element.value = value
                element.disabled = false
            }

            dispatchChangeEvent(element)
        })
    }

    private disableField(name: string): void {
        const element = this.findField(name)
        if (!element) {
            return
        }

        const editor = this.findEditor(element)
        if (editor) {
            editor.setReadOnly(true)
        } else {
            element.disabled = true
        }
    }

    private findField(name: string): FieldElement | null {
        return document.querySelector<FieldElement>(
            `[name="${CSS.escape(`revision[data]${name}`)}"]`
        )
    }

    private findEditor(element: FieldElement): CkEditorInstance | undefined {
        if (typeof CKEDITOR === 'undefined') {
            return undefined
        }

        return CKEDITOR.instances[element.id]
    }
}
