import { useEffect, useMemo, useState } from 'react'

import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

const explanations = {
  'Mutable default argument': [
    'Use None as the default instead of a shared mutable list.',
    'Check whether the caller supplied a collection.',
    'Create a fresh list when no collection was supplied.',
    'Append the new item to the chosen list.',
    'Return the completed collection.',
  ],

  'Broad exception handling': [
    'Place the operation that may fail inside a try block.',
    'Convert the supplied value into an integer.',
    'Catch the specific exception expected from this conversion.',
    'Respond to invalid input without catching unrelated exceptions.',
  ],

  'Boolean return branches': [
    'Define a function that accepts a value.',
    'Convert the value directly into a Boolean using bool().',
  ],

  'Understanding imports': [
    'Explicitly import the function needed from the module.',
    'Separate the import from the remaining code.',
    'Call the imported function by its name.',
  ],
}

function explanationFor(title, example, index) {
  if (title === 'Python syntax error') {
    if (example.startsWith('print(')) {
      return 'Match the opening parenthesis with a closing parenthesis.'
    }

    if (example.startsWith('if ')) {
      return index === 0
        ? 'End the conditional statement with a colon.'
        : 'Indent the statement belonging to the conditional block.'
    }

    if (example.startsWith('def ')) {
      return index === 0
        ? 'Define a function before using a return statement.'
        : 'Place the return statement inside the function body.'
    }
  }

  return explanations[title]?.[index]
    ?? 'Observe how this part contributes to the example.'
}

function buildSteps(title, example) {
  const lines = example.split('\n')
  const steps = []

  let offset = 0

  for (let index = 0; index < lines.length; index++) {
    offset += lines[index].length

    if (index < lines.length - 1) {
      offset += 1
    }

    steps.push({
      end: offset,
      explanation: explanationFor(title, example, index),
    })
  }

  return steps
}

export default function Demonstration({
  title,
  original,
  example,
}) {
  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)

  const steps = useMemo(
    () => buildSteps(title, example),
    [title, example]
  )

  const total = example.length
  const finished = cursor >= total
  const running = playing && !finished

  const foundIndex = steps.findIndex(
    step => cursor <= step.end
  )

  const stepIndex = foundIndex === -1
    ? steps.length - 1
    : foundIndex

  useEffect(() => {
    if (!running) return

    const timer = window.setInterval(() => {
      setCursor(previous => Math.min(previous + 1, total))
    }, Math.max(10, 35 / speed))

    return () => window.clearInterval(timer)
  }, [running, speed, total])

  function togglePlayback() {
    if (finished) {
      setCursor(0)
      setPlaying(true)
    } else {
      setPlaying(previous => !previous)
    }
  }

  function restart() {
    setPlaying(false)
    setCursor(0)
  }

  function previousStep() {
    setPlaying(false)

    const previous = steps
      .filter(step => step.end < cursor)
      .at(-1)

    setCursor(previous?.end ?? 0)
  }

  function nextStep() {
    setPlaying(false)

    const next = steps.find(step => step.end > cursor)

    setCursor(next?.end ?? total)
  }

  return (
    <section className="demonstration">
      <h4>Interactive demonstration</h4>

      <p className="muted">
        Explore an illustrative approach at your own pace.
        Your original code will not be changed.
      </p>

      <div className="comparison-grid">
        <div>
          <h5>Original code — highlighted section</h5>
          <pre><code>{original}</code></pre>
        </div>

        <div>
          <h5>Example approach</h5>

          <pre className="demonstration-output">
            <code>{example.slice(0, cursor)}</code>
          </pre>
        </div>
      </div>

      <progress
        className="demo-progress"
        value={cursor}
        max={total}
        aria-label="Demonstration progress"
      />

      <div className="demo-explanation" aria-live="polite">
        <small>
          Step {stepIndex + 1} of {steps.length}
          {finished ? ' — Complete' : ''}
        </small>

        <p>{steps[stepIndex]?.explanation}</p>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="primary-button icon-button"
          onClick={togglePlayback}
        >
          {running
            ? <Pause size={16} />
            : <Play size={16} />}
          {finished
            ? 'Replay'
            : running ? 'Pause' : 'Play'}
        </button>

        <button
          type="button"
          className="secondary-button icon-button"
          onClick={restart}
        >
          <RotateCcw size={16} />
          Restart
        </button>

        <button
          type="button"
          className="secondary-button icon-button"
          disabled={cursor === 0}
          onClick={previousStep}
        >
          <ChevronLeft size={16} />
          Previous
        </button>

        <button
          type="button"
          className="secondary-button icon-button"
          disabled={finished}
          onClick={nextStep}
        >
          Next
          <ChevronRight size={16} />
        </button>

        <label className="demo-speed">
          Playback speed

          <select
            value={speed}
            onChange={event =>
              setSpeed(Number(event.target.value))
            }
          >
            <option value={0.25}>0.25×</option>
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={1.5}>1.5×</option>
            <option value={2}>2×</option>
          </select>
        </label>
      </div>
    </section>
  )
}
