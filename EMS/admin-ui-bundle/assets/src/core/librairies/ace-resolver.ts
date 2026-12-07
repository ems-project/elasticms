import ace from 'ace-builds'
import jsonWorkerUrl from 'ace-builds/src-noconflict/worker-json.js?url'

const loaders = import.meta.glob('/node_modules/ace-builds/src-noconflict/{mode,theme,ext}-*.js')

Object.entries(loaders).forEach(([path, loader]) => {
    const match = path.match(/\/(mode|theme|ext)-([^/]+)\.js$/)

    if (match) {
        ace.config.setModuleLoader(`ace/${match[1]}/${match[2]}`, loader)
    }
})

ace.config.setModuleUrl('ace/mode/json_worker', jsonWorkerUrl)
