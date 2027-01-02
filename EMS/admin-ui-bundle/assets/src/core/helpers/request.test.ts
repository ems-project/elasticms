import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getRequest, postRequest } from './request.ts'

const EVENTS = [
    'ems:activity:start',
    'ems:activity:stop',
    'ems:activity:messages',
    'ems:notice',
    'ems:warning',
    'ems:error',
    'ems:out-of-sync'
]

describe('request', () => {
    const fetchMock = vi.fn()
    let events: [string, unknown][]

    const record = (event: Event): void => {
        events.push([event.type, (event as CustomEvent).detail])
    }

    beforeEach(() => {
        events = []
        EVENTS.forEach((type) => document.addEventListener(type, record))
        vi.stubGlobal('fetch', fetchMock)
        fetchMock.mockResolvedValue(new Response('{"success":true}'))
    })

    afterEach(() => {
        EVENTS.forEach((type) => document.removeEventListener(type, record))
        vi.unstubAllGlobals()
        vi.restoreAllMocks()
        fetchMock.mockReset()
    })

    it('gets json as an ajax request', async () => {
        fetchMock.mockResolvedValue(new Response('{"success":true,"title":"Title"}'))

        expect(await getRequest('/extract')).toEqual({ success: true, title: 'Title' })
        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/extract', {
            method: 'GET',
            headers: { 'X-Requested-With': 'XMLHttpRequest' }
        })
    })

    it.each([
        ['a serialized form', 'title=Draft', 'title=Draft'],
        ['no data', undefined, ''],
        [
            'nested and undefined values',
            { filters: { theme: 'theme:1' }, target: 'a b', category: undefined },
            'filters%5Btheme%5D=theme%3A1&target=a+b&category='
        ]
    ])('posts %s form encoded', async (_, data, body) => {
        await postRequest('/save', data)

        expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/save', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                'X-Requested-With': 'XMLHttpRequest'
            },
            body
        })
    })

    it('dispatches the messages of a successful response', async () => {
        fetchMock.mockResolvedValue(
            new Response('{"success":true,"notice":["n"],"warning":["w"],"error":["e"]}')
        )

        await postRequest('/save')

        expect(events).toEqual([
            ['ems:activity:start', null],
            ['ems:activity:stop', null],
            ['ems:activity:messages', ['n']],
            ['ems:warning', ['w']],
            ['ems:error', ['e']]
        ])
    })

    it('dispatches the notices of an unsuccessful response', async () => {
        fetchMock.mockResolvedValue(new Response('{"success":false,"notice":["n"]}'))

        expect(await postRequest('/save')).toEqual({ success: false, notice: ['n'] })
        expect(events.slice(2)).toEqual([
            ['ems:notice', ['n']],
            ['ems:warning', []],
            ['ems:error', []]
        ])
    })

    it.each([
        ['a network error', () => Promise.reject(new TypeError('Failed to fetch'))],
        ['an http error', () => Promise.resolve(new Response('{}', { status: 500 }))],
        ['an html response', () => Promise.resolve(new Response('<html></html>'))]
    ])('resolves as failed and out of sync on %s', async (_, response) => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        fetchMock.mockImplementation(response)

        expect(await postRequest('/save')).toEqual({ success: false })
        expect(error).toHaveBeenCalledOnce()
        expect(events.map(([type]) => type)).toEqual([
            'ems:activity:start',
            'ems:activity:stop',
            'ems:out-of-sync'
        ])
    })
})
