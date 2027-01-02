import { describe, expect, it } from 'vitest'
import ProgressBar from './progress-bar.ts'

function find(progressBar: ProgressBar, selector: string): HTMLElement {
    return progressBar.element().querySelector<HTMLElement>(selector)!
}

describe('ProgressBar', () => {
    it('renders the label, status and bar', () => {
        const progressBar = new ProgressBar('progress-1', { label: 'photo.png', value: 5 })
        const bar = find(progressBar, '.progress > .progress-bar')

        expect(progressBar.element().className).toBe('core-js-progress')
        expect(Array.from(progressBar.element().children, (child) => child.tagName)).toEqual([
            'LABEL',
            'DIV',
            'DIV'
        ])
        expect(find(progressBar, 'label').textContent).toBe('photo.png')
        expect(find(progressBar, '.status').textContent).toBe('')
        expect(bar.id).toBe('progress-1')
        expect(bar.classList.contains('progress-bar-striped')).toBe(true)
        expect(bar.style.width).toBe('5%')
    })

    it('exposes the bar to assistive technology', () => {
        const progressBar = new ProgressBar('progress-1', { value: 5 })
        const bar = find(progressBar, '.progress-bar')

        expect(bar.getAttribute('role')).toBe('progressbar')
        expect(bar.getAttribute('aria-valuenow')).toBe('5')
        expect(bar.getAttribute('aria-valuemin')).toBe('0')
        expect(bar.getAttribute('aria-valuemax')).toBe('100')

        progressBar.progress(42)
        expect(bar.getAttribute('aria-valuenow')).toBe('42')
    })

    it('starts empty without options', () => {
        const progressBar = new ProgressBar('progress-1')

        expect(find(progressBar, 'label').textContent).toBe('')
        expect(find(progressBar, '.progress-bar').style.width).toBe('0%')
    })

    it('updates the width without showing the percentage by default', () => {
        const progressBar = new ProgressBar('progress-1')
        progressBar.progress(42)

        expect(find(progressBar, '.progress-bar').style.width).toBe('42%')
        expect(find(progressBar, '.progress-bar').textContent).toBe('')
    })

    it('shows the percentage when enabled', () => {
        const progressBar = new ProgressBar('progress-1', { value: 10, showPercentage: true })
        expect(find(progressBar, '.progress-bar').textContent).toBe('10%')

        progressBar.progress(42)
        expect(find(progressBar, '.progress-bar').textContent).toBe('42%')
    })

    it('renders the status as text', () => {
        const progressBar = new ProgressBar('progress-1')
        progressBar.status('<b>Uploading</b>')

        expect(find(progressBar, '.status').textContent).toBe('<b>Uploading</b>')
    })

    it('replaces the previous style', () => {
        const progressBar = new ProgressBar('progress-1')
        const { classList } = find(progressBar, '.progress-bar')

        progressBar.style('success')
        expect(classList.contains('bg-success')).toBe(true)

        progressBar.style('danger')
        expect(classList.contains('bg-success')).toBe(false)
        expect(classList.contains('bg-danger')).toBe(true)
        expect(classList.contains('progress-bar-striped')).toBe(true)
    })

    it('is chainable', () => {
        const progressBar = new ProgressBar('progress-1')

        expect(progressBar.status('Finished').style('success').progress(100)).toBe(progressBar)
    })
})
