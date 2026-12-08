declare module 'datatables.net-plugins/i18n/*.mjs' {
    import type { Config } from 'datatables.net'
    const language: Config['language']
    export default language
}
