import { describe, expect, it } from 'vitest'
import { hexToRGBArray, luma } from './color.ts'

describe('hexToRGBArray', () => {
    it('parses 6 digit hex', () => {
        expect(hexToRGBArray('ff8000')).toEqual([255, 128, 0])
    })

    it('expands 3 digit hex', () => {
        expect(hexToRGBArray('f80')).toEqual([255, 136, 0])
    })

    it('is case insensitive', () => {
        expect(hexToRGBArray('FF8000')).toEqual([255, 128, 0])
    })

    it.each(['', 'ff', 'ff80', 'ff80001', 'gg0000', '#fff'])(
        'throws on invalid input "%s"',
        (hex) => {
            expect(() => hexToRGBArray(hex)).toThrow(`Invalid hex color: ${hex}`)
        }
    )
})

describe('luma', () => {
    it('returns 0 for black', () => {
        expect(luma('000')).toBe(0)
    })

    it('returns 255 for white', () => {
        expect(luma('ffffff')).toBeCloseTo(255)
    })

    it('accepts an RGB array', () => {
        expect(luma([255, 128, 0])).toBeCloseTo(luma('ff8000'))
    })

    it('weights green higher than red and blue', () => {
        expect(luma('00ff00')).toBeGreaterThan(luma('ff0000'))
        expect(luma('ff0000')).toBeGreaterThan(luma('0000ff'))
    })
})
