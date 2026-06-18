import { ref, onMounted, onUnmounted, watch } from 'vue'
import { EditorView, keymap } from '@codemirror/view'
import { EditorState } from '@codemirror/state'
import { sql } from '@codemirror/lang-sql'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search'

/**
 * CodeMirror 编辑器组合式函数
 * 封装 CodeMirror 6 的初始化和常用操作
 * @param {Object} options - 配置选项
 * @param {string} options.initialValue - 初始值
 * @param {Function} options.onChange - 内容变化回调
 * @param {Function} options.onSelectionChange - 选区变化回调
 * @param {boolean} options.readOnly - 是否只读
 * @returns {Object} - 编辑器相关方法和引用
 */
export function useCodeMirror(options = {}) {
  // DOM 容器引用
  const containerRef = ref(null)
  // 编辑器实例
  let editorView = null

  // 编辑器配置
  const {
    initialValue = '',
    onChange,
    onSelectionChange,
    readOnly = false
  } = options

  /**
   * 创建编辑器扩展
   */
  const createExtensions = () => {
    const extensions = [
      // SQL 语言支持
      sql({ dialect: 'postgresql' }),

      // 历史记录
      history(),

      // 按键映射
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...searchKeymap
      ]),

      // 高亮选中的匹配项
      highlightSelectionMatches(),

      // 主题样式
      EditorView.theme({
        '&': {
          fontSize: '14px',
          height: '100%'
        },
        '.cm-content': {
          fontFamily: 'Consolas, Monaco, "Courier New", monospace',
          padding: '8px'
        },
        '.cm-gutters': {
          backgroundColor: '#f5f7fa',
          borderRight: '1px solid #e4e7ed'
        },
        '.cm-activeLineGutter': {
          backgroundColor: '#e6f7ff'
        },
        '.cm-activeLine': {
          backgroundColor: '#f5f7fa'
        }
      }),

      // 更新监听器
      EditorView.updateListener.of((update) => {
        // 内容变化
        if (update.docChanged && onChange) {
          onChange(update.state.doc.toString())
        }

        // 选区变化
        if (update.selectionSet && onSelectionChange) {
          const selection = update.state.selection.main
          const line = update.state.doc.lineAt(selection.head)
          onSelectionChange({
            from: selection.from,
            to: selection.to,
            head: selection.head,
            line: line.number,
            column: selection.head - line.from + 1
          })
        }
      })
    ]

    // 只读模式
    if (readOnly) {
      extensions.push(EditorView.editable.of(false))
    }

    return extensions
  }

  /**
   * 初始化编辑器
   */
  const initEditor = () => {
    if (!containerRef.value) return

    const state = EditorState.create({
      doc: initialValue,
      extensions: createExtensions()
    })

    editorView = new EditorView({
      state,
      parent: containerRef.value
    })
  }

  /**
   * 获取编辑器内容
   */
  const getValue = () => {
    return editorView?.state.doc.toString() || ''
  }

  /**
   * 设置编辑器内容
   */
  const setValue = (value) => {
    if (!editorView) return

    const currentValue = editorView.state.doc.toString()
    if (currentValue === value) return

    editorView.dispatch({
      changes: {
        from: 0,
        to: editorView.state.doc.length,
        insert: value
      }
    })
  }

  /**
   * 获取选中的文本
   */
  const getSelection = () => {
    if (!editorView) return ''

    const selection = editorView.state.selection.main
    return editorView.state.doc.sliceString(selection.from, selection.to)
  }

  /**
   * 替换选中的文本
   */
  const replaceSelection = (text) => {
    if (!editorView) return

    const selection = editorView.state.selection.main
    editorView.dispatch({
      changes: {
        from: selection.from,
        to: selection.to,
        insert: text
      }
    })
  }

  /**
   * 在光标位置插入文本
   */
  const insertText = (text) => {
    if (!editorView) return

    const selection = editorView.state.selection.main
    editorView.dispatch({
      changes: {
        from: selection.head,
        to: selection.head,
        insert: text
      }
    })
  }

  /**
   * 获取光标位置
   */
  const getCursorPosition = () => {
    if (!editorView) return { line: 1, column: 1 }

    const selection = editorView.state.selection.main
    const line = editorView.state.doc.lineAt(selection.head)
    return {
      line: line.number,
      column: selection.head - line.from + 1
    }
  }

  /**
   * 设置光标位置
   */
  const setCursorPosition = (line, column) => {
    if (!editorView) return

    const lineObj = editorView.state.doc.line(line)
    const pos = Math.min(lineObj.from + column - 1, lineObj.to)

    editorView.dispatch({
      selection: { anchor: pos }
    })
  }

  /**
   * 聚焦编辑器
   */
  const focus = () => {
    editorView?.focus()
  }

  /**
   * 销毁编辑器
   */
  const destroy = () => {
    editorView?.destroy()
    editorView = null
  }

  // 生命周期
  onMounted(() => {
    initEditor()
  })

  onUnmounted(() => {
    destroy()
  })

  return {
    containerRef,
    getValue,
    setValue,
    getSelection,
    replaceSelection,
    insertText,
    getCursorPosition,
    setCursorPosition,
    focus,
    destroy
  }
}
