export type RGB = [number, number, number]

export function luma(color: string | RGB): number {
    const [r, g, b] = typeof color === 'string' ? hexToRGBArray(color) : color
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function hexToRGBArray(hex: string): RGB {
    const normalized = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex
    if (!/^[0-9a-f]{6}$/i.test(normalized)) {
        throw new Error(`Invalid hex color: ${hex}`)
    }
    return [0, 2, 4].map((i) => parseInt(normalized.slice(i, i + 2), 16)) as RGB
}
