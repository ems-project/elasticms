import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Tooltip as BootstrapTooltip } from 'bootstrap'
import Tooltip from './tooltip'

vi.mock('bootstrap', () => ({
    Tooltip: vi.fn(),
}))

describe('Tooltip', () => {
    let module: Tooltip

    beforeEach(() => {
        module = new Tooltip()
    })

    afterEach(() => {
        document.body.innerHTML = ''
        vi.clearAllMocks()
    })

    it('creates a bootstrap tooltip for every data-toggle="tooltip" element', () => {
        document.body.innerHTML = `
            <span id="first" data-toggle="tooltip" title="one"></span>
            <a id="second" data-toggle="tooltip" title="two"></a>
        `

        module.load(document)

        expect(BootstrapTooltip).toHaveBeenCalledTimes(2)
        expect(BootstrapTooltip).toHaveBeenCalledWith(document.getElementById('first'))
        expect(BootstrapTooltip).toHaveBeenCalledWith(document.getElementById('second'))
    })

    it('ignores elements without data-toggle="tooltip"', () => {
        document.body.innerHTML = '<span title="plain"></span><span data-toggle="modal"></span>'

        module.load(document)

        expect(BootstrapTooltip).not.toHaveBeenCalled()
    })

    it('only initializes tooltips inside the given target', () => {
        document.body.innerHTML = `
            <div id="scope"><span id="inside" data-toggle="tooltip"></span></div>
            <span id="outside" data-toggle="tooltip"></span>
        `

        module.load(document.getElementById('scope') as HTMLElement)

        expect(BootstrapTooltip).toHaveBeenCalledTimes(1)
        expect(BootstrapTooltip).toHaveBeenCalledWith(document.getElementById('inside'))
    })
})
