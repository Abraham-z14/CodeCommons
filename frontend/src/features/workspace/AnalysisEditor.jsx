import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CodeMirror from '../../components/ThemedCodeMirror'
import { python } from '@codemirror/lang-python'
import { Decoration, EditorView } from '@codemirror/view'

import {
  ScanSearch,
  X,
  Lightbulb,
  BookOpen,
  Brain,
  ArrowUp,
} from 'lucide-react'

import { api } from '../../api/client'
import Demonstration from './Demonstration'

const categories = {
  incorrect: 'Incorrect',
  warning: 'Potential problem',
  simplification: 'Simplification',
  learning: 'Learning opportunity',
}

const priority = {
  incorrect: 0,
  warning: 1,
  simplification: 2,
  learning: 3,
}

function newSelection(id, line) {
  return {
    id,
    line,
    scrollRequest: { id, line },
    explained: false,
    hint: false,
    analogy: false,
    example: false,
    demonstration: false,
  }
}

function lineRange(item, totalLines) {
  return {
    start: Math.max(1, Math.min(item.line, totalLines)),
    end: Math.max(1, Math.min(item.end_line, totalLines)),
  }
}

export default function AnalysisEditor({
  code,
  onChange,
  disabled,
  onUnauthorized,
}) {
  const [result, setResult] = useState(null)
  const [selection, setSelection] = useState(null)
  const [dismissed, setDismissed] = useState([])
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')

  const requestRef = useRef(null)
  const editorRef = useRef(null)
  const diagnosticRef = useRef(null)

  const selectFinding = useCallback((id, line) => {
    setSelection(newSelection(id, line))
  }, [])

  const scrollRequest = selection?.scrollRequest

  useEffect(() => {
    if (!scrollRequest) return

    let secondFrame

    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const panel = diagnosticRef.current

        if (!panel) return

        const reducedMotion = window.matchMedia(
          '(prefers-reduced-motion: reduce)'
        ).matches

        panel.focus({ preventScroll: true })

        panel.scrollIntoView({
          behavior: reducedMotion ? 'instant' : 'smooth',
          block: 'start',
          inline: 'nearest',
        })
      })
    })

    return () => {
      window.cancelAnimationFrame(firstFrame)

      if (secondFrame !== undefined) {
        window.cancelAnimationFrame(secondFrame)
      }
    }
  }, [scrollRequest])

  useEffect(() => {
    return () => requestRef.current?.abort()
  }, [])

  const active = result?.source === code ? result : null

  const visible = useMemo(() => (
    (active?.diagnostics ?? [])
      .filter(item => !dismissed.includes(item.id))
      .sort((a, b) =>
        priority[a.category] - priority[b.category]
      )
  ), [active, dismissed])

  const selected = visible.find(
    item => item.id === selection?.id
  )

  const extensions = useMemo(() => [
    python(),

    EditorView.decorations.compute(['doc'], state => {
      if (
        !active ||
        state.doc.toString() !==
          active.source.replace(/\r\n?/g, '\n')
      ) {
        return Decoration.none
      }

      const highlighted = new Map()

      for (const item of visible) {
        const range = lineRange(item, state.doc.lines)

        for (let number = range.start;
          number <= range.end;
          number++
        ) {
          if (!highlighted.has(number)) {
            highlighted.set(number, item)
          }
        }
      }

      const decorations = Array.from(
        highlighted,
        ([number, item]) => Decoration.line({
          attributes: {
            class: `cc-diagnostic-${item.category}`,
            title: `${categories[item.category]} — Analyze?`,
            'data-analysis-line': String(number),
          },
        }).range(state.doc.line(number).from)
      )

      return Decoration.set(decorations, true)
    }),

    EditorView.domEventHandlers({
      click(event, view) {
        const element = event.target?.closest?.(
          '[data-analysis-line]'
        )

        if (!element) return false

        const number = Number(
          element.dataset.analysisLine
        )

        const item = visible.find(item => {
          const range = lineRange(
            item, view.state.doc.lines
          )

          return number >= range.start &&
            number <= range.end
        })

        if (item) {
          selectFinding(item.id, number)
        }

        return false
      },
    }),
  ], [active, visible, selectFinding])

  function clearAnalysis() {
    requestRef.current?.abort()
    requestRef.current = null

    setResult(null)
    setSelection(null)
    setDismissed([])
    setAnalyzing(false)
    setError('')
  }

  function handleChange(value) {
    clearAnalysis()
    onChange(value)
  }

  async function handleAnalyze() {
    if (disabled || analyzing || !code.trim()) return

    clearAnalysis()

    const controller = new AbortController()
    requestRef.current = controller

    const source = code

    setAnalyzing(true)

    try {
      const data = await api('/analysis', {
        method: 'POST',
        signal: controller.signal,
        body: {
          language: 'python',
          code: source,
        },
      })

      if (!controller.signal.aborted) {
        setResult({
          ...data,
          source,
        })
      }
    } catch (err) {
      if (controller.signal.aborted) return

      if (err.status === 401) {
        onUnauthorized()
      } else {
        setError(err.message)
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setAnalyzing(false)
      }
    }
  }

  function returnToCode() {
    const view = editorRef.current?.view

    if (!view || !selected) return

    const number = Math.max(
      1,
      Math.min(
        selection.line ?? selected.line,
        view.state.doc.lines
      )
    )

    const position = view.state.doc.line(number).from

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    view.focus()

    view.dispatch({
      effects: EditorView.scrollIntoView(
        position,
        { y: 'center' }
      ),
    })

    view.dom.scrollIntoView({
      behavior: reducedMotion ? 'instant' : 'smooth',
      block: 'start',
    })
  }

  function dismissSelected() {
    setDismissed(previous => [
      ...previous,
      selected.id,
    ])

    setSelection(null)
  }

  return (
    <div className="analysis-workspace">
      <div className="analysis-toolbar">
        <button
          type="button"
          className="primary-button icon-button"
          onClick={handleAnalyze}
          disabled={
            disabled ||
            analyzing ||
            !code.trim()
          }
        >
          <ScanSearch size={18} />
          {analyzing ? 'Analyzing…' : 'Analyze'}
        </button>

        {(active || analyzing) && (
          <button
            type="button"
            className="secondary-button"
            onClick={clearAnalysis}
          >
            Clear analysis
          </button>
        )}
      </div>

      <div className="diagnostic-legend">
        {Object.entries(categories).map(([key, label]) => (
          <span key={key} className={`diagnostic-label ${key}`}>
            <span className="diagnostic-dot" />
            {label}
          </span>
        ))}
      </div>

      <div className="code-editor">
        <CodeMirror
          ref={editorRef}
          value={code}
          height="420px"
          extensions={extensions}
          editable={!disabled}
          readOnly={disabled}
          onChange={handleChange}
        />
      </div>

      {error && (
        <p className="error" role="alert">{error}</p>
      )}

      <p className="analysis-status" role="status">
        {analyzing
          ? 'Examining your Python code…'
          : active
            ? active.diagnostics.length === 0
              ? 'No issues detected by the current analysis rules. This does not guarantee correctness.'
              : `${visible.length} of ${active.diagnostics.length} findings remaining. Select one to explore.`
            : 'Ready when you are. Analyze your code whenever you choose.'}
      </p>

      {active?.truncated && (
        <p className="muted">
          Only the first 100 findings are displayed.
        </p>
      )}

      {visible.length > 0 && (
        <div className="diagnostic-list">
          {visible.map(item => (
            <button
              key={item.id}
              type="button"
              className={
                `diagnostic-item ${item.category}`
              }
              aria-pressed={selection?.id === item.id}
              onClick={() =>
                selectFinding(item.id, item.line)
              }
            >
              <span className="diagnostic-dot" />

              <span>
                Line {item.line} — {categories[item.category]}
              </span>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <section
          ref={diagnosticRef}
          tabIndex={-1}
          aria-label="Selected code diagnostic"
          className={`diagnostic-detail ${selected.category}`}
        >
          <div className="diagnostic-heading">
            <strong>
              {categories[selected.category]}
              {' · Line '}
              {selection.line ?? selected.line}
            </strong>

            <button
              type="button"
              className="close-button"
              aria-label="Close diagnostic"
              onClick={() => setSelection(null)}
            >
              <X size={18} />
            </button>
          </div>

          {!selection.explained ? (
            <>
              <p>
                {selected.hint
                  ? 'Try a small clue first, or explore the full explanation.'
                  : 'Would you like to understand this finding?'}
              </p>

              <div className="form-actions">
                {selected.hint && (
                  <button
                    type="button"
                    className="primary-button icon-button"
                    aria-expanded={selection.hint}
                    onClick={() => setSelection(previous => ({
                      ...previous,
                      hint: !previous.hint,
                    }))}
                  >
                    <Lightbulb size={16} />
                    {selection.hint ? 'Hide hint' : 'Show hint'}
                  </button>
                )}

                <button
                  type="button"
                  className={selected.hint
                    ? 'secondary-button'
                    : 'primary-button'}
                  onClick={() => setSelection(previous => ({
                    ...previous,
                    explained: true,
                  }))}
                >
                  Analyze?
                </button>

                <button
                  type="button"
                  className="secondary-button"
                  onClick={dismissSelected}
                >
                  Ignore
                </button>
              </div>

              {selection.hint && selected.hint && (
                <div className="learning-detail">
                  <h4>Hint</h4>
                  <p>{selected.hint}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <h3>{selected.title}</h3>

              <p>{selected.explanation}</p>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button icon-button"
                  aria-expanded={selection.hint}
                  onClick={() => setSelection(previous => ({
                    ...previous,
                    hint: !previous.hint,
                  }))}
                >
                  <Lightbulb size={16} />
                  {selection.hint ? 'Hide hint' : 'Show hint'}
                </button>

                {selected.analogy && (
                  <button
                    type="button"
                    className="secondary-button icon-button"
                    aria-expanded={selection.analogy}
                    onClick={() => setSelection(previous => ({
                      ...previous,
                      analogy: !previous.analogy,
                    }))}
                  >
                    <Brain size={16} />
                    {selection.analogy
                      ? 'Hide analogy'
                      : 'Show analogy'}
                  </button>
                )}

                {selected.example && (
                  <button
                    type="button"
                    className="secondary-button icon-button"
                    aria-expanded={selection.demonstration}
                    onClick={() => setSelection(previous => ({
                      ...previous,
                      demonstration: !previous.demonstration,
                    }))}
                  >
                    {selection.demonstration
                      ? 'Close demonstration'
                      : 'Watch demonstration'}
                  </button>
                )}

                {selected.example && (
                  <button
                    type="button"
                    className="secondary-button icon-button"
                    aria-expanded={selection.example}
                    onClick={() => setSelection(previous => ({
                      ...previous,
                      example: !previous.example,
                    }))}
                  >
                    <BookOpen size={16} />
                    {selection.example
                      ? 'Hide example'
                      : 'Show example'}
                  </button>
                )}

                <button
                  type="button"
                  className="secondary-button"
                  onClick={dismissSelected}
                >
                  Ignore
                </button>
              </div>

              {selection.analogy && selected.analogy && (
                <div className="learning-detail analogy-detail">
                  <h4>
                    <Brain size={18} />
                    Think of it this way
                  </h4>

                  <p>{selected.analogy}</p>

                  <small>
                    A real-world comparison to help you
                    understand the programming concept.
                  </small>
                </div>
              )}

              {selection.hint && (
                <div className="learning-detail">
                  <h4>Hint</h4>
                  <p>{selected.hint}</p>
                </div>
              )}

              {selection.demonstration && selected.example && (
                <Demonstration
                  key={selected.id}
                  title={selected.title}
                  original={code
                    .replace(/\r\n?/g, '\n')
                    .split('\n')
                    .slice(
                      Math.max(0, selected.line - 1),
                      Math.max(selected.line, selected.end_line)
                    )
                    .join('\n')}
                  example={selected.example}
                />
              )}

              {selection.example && selected.example && (
                <div className="learning-detail">
                  <h4>Example approach</h4>

                  <p className="muted">
                    An illustration, not an automatic replacement
                    for your code.
                  </p>

                  <pre><code>{selected.example}</code></pre>
                </div>
              )}
            </>
          )}

          <div className="diagnostic-return">
            <button
              type="button"
              className="secondary-button icon-button"
              onClick={returnToCode}
            >
              <ArrowUp size={17} />
              Return to code
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
