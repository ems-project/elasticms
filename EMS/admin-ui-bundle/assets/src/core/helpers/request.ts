import { dispatchEmsEvent } from './events.ts'

interface Messages {
    notice?: string[] | null
    warning?: string[] | null
    error?: string[] | null
}

export type EmsFailure = Messages & { success: false }
export type EmsResponse<T extends object = object> = (Messages & { success: true } & T) | EmsFailure
export type RequestData = { [key: string]: string | undefined | RequestData }

export function getRequest<T extends object>(url: string): Promise<EmsResponse<T>> {
    return request<T>(url, { method: 'GET' })
}

export function postRequest<T extends object>(
    url: string,
    data: string | RequestData = {}
): Promise<EmsResponse<T>> {
    return request<T>(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: typeof data === 'string' ? data : encode(data).toString()
    })
}

async function request<T extends object>(
    url: string,
    options: RequestInit
): Promise<EmsResponse<T>> {
    dispatchEmsEvent('ems:activity:start', undefined)
    const response = await fetchJson<T>(url, options)
    dispatchEmsEvent('ems:activity:stop', undefined)

    if (!response) {
        dispatchEmsEvent('ems:out-of-sync', undefined)
        return { success: false }
    }

    dispatchEmsEvent(
        response.success ? 'ems:activity:messages' : 'ems:notice',
        response.notice ?? []
    )
    dispatchEmsEvent('ems:warning', response.warning ?? [])
    dispatchEmsEvent('ems:error', response.error ?? [])

    return response
}

async function fetchJson<T extends object>(
    url: string,
    options: RequestInit
): Promise<EmsResponse<T> | null> {
    try {
        const response = await fetch(url, {
            ...options,
            headers: { ...options.headers, 'X-Requested-With': 'XMLHttpRequest' }
        })
        if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`)
        }

        return (await response.json()) as EmsResponse<T>
    } catch (error) {
        console.error(error)
        return null
    }
}

function encode(
    data: RequestData,
    prefix = '',
    parameters = new URLSearchParams()
): URLSearchParams {
    Object.entries(data).forEach(([key, value]) => {
        const name = prefix ? `${prefix}[${key}]` : key
        if (typeof value === 'object') {
            encode(value, name, parameters)
        } else {
            parameters.append(name, value ?? '')
        }
    })

    return parameters
}
