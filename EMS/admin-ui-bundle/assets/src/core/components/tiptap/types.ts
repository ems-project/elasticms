import type { TiptapEditor } from './editor'

import { HistoryModule } from './module/history'
import { BasicStyleModule } from './module/basic-style'
import { CleanupModule } from './module/cleanup'
import { ListModule } from './module/list'
import { IndentModule } from './module/indent'
import { JustifyModule } from './module/justify'
import { InsertModule } from './module/insert'
import { WysiwygProfile } from '../wysiwyg/wysiwyg'
import { TableModule } from './module/table'
import { ExtensionType } from './extensions'
import { StylesModule } from './module/styles'
import { AnchorModule } from './module/anchor'
import { LinkModule } from './module/link'
import { SpecialCharModule } from './module/special-char'
import { FormatModule } from './module/format'
import { ShowBlocksModule } from './module/show-blocks'
import { DivModule } from './module/div'
import { TranslationKey } from './translations'
import { FindReplaceModule } from './module/find'
import { ColorModule } from './module/color'
import { IframeModule } from './module/iframe'
import { ImageModule } from './module/image'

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
