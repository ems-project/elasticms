import type { TiptapEditor } from './editor.ts'

import { HistoryModule } from './module/history.ts'
import { BasicStyleModule } from './module/basic-style.ts'
import { CleanupModule } from './module/cleanup.ts'
import { ListModule } from './module/list.ts'
import { IndentModule } from './module/indent.ts'
import { JustifyModule } from './module/justify.ts'
import { InsertModule } from './module/insert.ts'
import { WysiwygProfile } from '../wysiwyg/wysiwyg.ts'
import { TableModule } from './module/table.ts'
import { ExtensionType } from './extensions.ts'
import { StylesModule } from './module/styles.ts'
import { AnchorModule } from './module/anchor.ts'
import { LinkModule } from './module/link.ts'
import { SpecialCharModule } from './module/special-char.ts'
import { FormatModule } from './module/format.ts'
import { ShowBlocksModule } from './module/show-blocks.ts'
import { DivModule } from './module/div.ts'
import { TranslationKey } from './translations.ts'
import { FindReplaceModule } from './module/find.ts'
import { ColorModule } from './module/color.ts'
import { IframeModule } from './module/iframe.ts'
import { ImageModule } from './module/image.ts'

export const Modules: TiptapModule[] = [
    AnchorModule,
    ...BasicStyleModule,
    CleanupModule,
    ColorModule,
    DivModule,
    IframeModule,
    FindReplaceModule,
    FormatModule,
    HistoryModule,
    ImageModule,
    IndentModule,
    ...InsertModule,
    JustifyModule,
    LinkModule,
    ...ListModule,
    ShowBlocksModule,
    SpecialCharModule,
    StylesModule,
    TableModule
]

export interface HtmlTransform {
    name: string
    toEditor?: (doc: Document) => void
    toOutput?: (doc: Document) => void
}

export interface ContextMenuItem {
    label: TranslationKey
    icon?: string
    parent?: TranslationKey
    parentIcon?: string
    order?: number
    command: (e: TiptapEditor, ctx?: { target?: Element | null }) => void
    disabled?: (editor: TiptapEditor) => boolean
}

export interface ContextMenu {
    node?: string
    selector?: string
    order?: number
    items: ContextMenuItem[]
}

export interface ToolbarItem {
    name: string
    icon: string
    tooltip: TranslationKey
    order?: number
    extensions?: ExtensionType[]
    command: (editor: TiptapEditor) => void
    isActive?: (editor: TiptapEditor) => boolean
    isDisabled?: (editor: TiptapEditor) => boolean
}

export interface ToolbarItemCustom {
    name: string
    create: (editor: TiptapEditor) => HTMLElement
    destroy?: (editor: TiptapEditor) => void
}

export interface Toolbar {
    group?: string
    items: (ToolbarItem | ToolbarItemCustom)[]
}

export interface TiptapModule {
    extensions?: ExtensionType[] | ((editor: TiptapEditor) => ExtensionType[])
    toolbar?: Toolbar
    contextMenu?: ContextMenu
    htmlTransforms?: HtmlTransform[]
    isEnabled?: (profile: WysiwygProfile) => boolean
}
