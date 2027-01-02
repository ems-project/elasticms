import { defineConfig } from 'vite'
import liveReload from 'vite-plugin-live-reload'

const componentChunks = ['MediaLibrary', 'Tiptap', 'UI', 'Wysiwyg']
    .map(name => ({ name: name.toLowerCase(), test: new RegExp(`components/${name}`) }))

export default defineConfig({
    base: './',
    build: {
        chunkSizeWarningLimit: 1700,
        manifest: true,
        outDir: '../public',
        sourcemap: false,
        emptyOutDir: true,
        copyPublicDir: true,
        rolldownOptions: {
            onwarn(warning, warn) {
                if (
                    warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
                    warning.message.includes('ace-builds')
                ) {
                    return
                }

                warn(warning)
            },
            input: {
                app: 'src/app.ts',
                swaggerui: 'src/swagger-ui.ts',
                inline_editor: 'src/core/inline-editor/editor.ts',
                inline_editor_iframe: 'src/core/inline-editor/iframe.ts',
                core_bundle: 'src/core-bundle.ts'
            },
            output: {
                codeSplitting: {
                    groups: [
                        ...componentChunks,
                        {
                            name: 'component-media-library',
                            test: /modules\/component-media-library/
                        },
                        { name: 'form-wysiwyg', test: /modules\/form-wysiwyg/ }
                    ]
                }
            }
        }
    },
    dev: {
        sourcemap: {
            css: true
        }
    },
    plugins: [
        liveReload('../templates/**/*.twig'),
        liveReload('../../core-bundle/templates/**/*.twig')
    ],
    resolve: {
        extensions: ['.js', '.ts'],
        alias: {
            '@fonts': new URL('./public/fonts', import.meta.url).pathname,
            '@images': new URL('./public/images', import.meta.url).pathname,
            '@tabler-icons': new URL('./node_modules/@tabler/icons/icons', import.meta.url).pathname,
            '@swagger-ui': new URL('./node_modules/swagger-ui/dist/swagger-ui-bundle.js', import.meta.url).pathname,
            '@css': new URL('./css', import.meta.url).pathname
        }
    },
    server: {
        host: '0.0.0.0',
        origin: 'http://localhost:5173',
        port: 5173,
        strictPort: true,
        hmr: true,
        watch: {
            usePolling: true
        }
    }
})
