import { describe, expect, it } from 'vitest'
import { stripHtmlTags } from './html.ts'

describe('stripHtmlTags', () => {
    it('removes tags and keeps text', () => {
        expect(stripHtmlTags('<p>Hello <strong>world</strong></p>')).toBe('Hello world')
    })

    it('decodes entities', () => {
        expect(stripHtmlTags('Tom &amp; Jerry')).toBe('Tom & Jerry')
    })

    it('returns plain text as is', () => {
        expect(stripHtmlTags('no html')).toBe('no html')
    })

    it('handles empty string', () => {
        expect(stripHtmlTags('')).toBe('')
    })
})
