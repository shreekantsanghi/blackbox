import { useState } from 'react'
import Simulation from './Simulation'
import {
  message,
  post,
  type Attempt,
  type Connections,
  type Direction,
  type ModelBench,
  type TopicLesson,
  type TopicTask,
  type TrialProps,
} from './lesson'

interface ExerciseProps {
  topic: ModelBench
  lesson: TopicLesson
  last?: Attempt
  busy: boolean
  record: (task: TopicTask) => void
}

function Inspection({ topic, lesson, last, busy, record }: ExerciseProps) {
  const previous = last?.inputs.module === 'topic' ? last.inputs.task : null
  const [part, select] = useState<string | null>(previous?.kind === 'explore' ? previous.part : null)
  const [spread, setSpread] = useState(0.7)
  return (
    <section className="panel">
      <div className="panel-label">Reference specimen</div>
      <Simulation
        kind="instrument"
        topic={topic}
        parts={lesson.parts}
        selected={part}
        onSelect={select}
        spread={spread}
      />
      <label className="model-range">
        Component separation
        <input
          type="range"
          min={0}
          max={1.6}
          step={0.05}
          value={spread}
          onChange={(e) => setSpread(+e.target.value)}
        />
      </label>
      <div className="segments" aria-label="Instrument components">
        {lesson.parts.map((p) => (
          <button key={p.id} aria-pressed={p.id === part} onClick={() => select(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="part-detail">
        {lesson.parts.find((p) => p.id === part)?.detail ??
          'Pick a component on the instrument or use its name below the view.'}
      </p>
      <h2>{lesson.question}</h2>
      <button
        className="primary"
        disabled={busy || !part}
        onClick={() => part && record({ kind: 'explore', part })}
      >
        Record observation
      </button>
    </section>
  )
}

function Construction({ topic, lesson, last, busy, record }: ExerciseProps) {
  const prior =
    last?.inputs.module === 'topic' && last.inputs.task.kind === 'construct'
      ? last.inputs.task
      : undefined
  const [slots, setSlots] = useState<(string | null)[]>(prior?.slots ?? [null, null, null])
  const [connections, setConnections] = useState<Connections>(prior?.connections ?? [])
  const [held, hold] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const { parts } = lesson
  function place(part: string | null, station: number) {
    if (part !== slots[station]) {
      const displaced = slots[station]
      setSlots(slots.map((p, i) => (i === station ? part : p === part ? null : p)))
      setConnections(connections.filter((pair) => !pair.some((p) => p === part || p === displaced)))
    }
    hold(null)
  }
  function toggle(a: string, b: string, checked: boolean) {
    setConnections(
      checked
        ? [...connections, [a, b]]
        : connections.filter((pair) => !(pair.includes(a) && pair.includes(b))),
    )
  }
  function select(part: string) {
    if (linking && !slots.includes(part)) return
    if (linking && held && held !== part) {
      toggle(held, part, !connections.some((pair) => pair.includes(held) && pair.includes(part)))
      hold(null)
    } else hold(held === part ? null : part)
  }
  function station(i: number) {
    const occupant = slots[i]
    if (linking && occupant) select(occupant)
    else if (!linking && held) place(held, i)
  }
  return (
    <section className="panel">
      <div className="panel-label">Assembly bench</div>
      <div className="segments" aria-label="Assembly tool">
        {[false, true].map((link) => (
          <button
            key={String(link)}
            aria-pressed={linking === link}
            onClick={() => {
              setLinking(link)
              hold(null)
            }}
          >
            {link ? 'Link fitted parts' : 'Fit parts'}
          </button>
        ))}
      </div>
      <Simulation
        kind="instrument"
        topic={topic}
        parts={parts}
        spread={0}
        selected={held}
        onSelect={select}
        build={{ slots, connections, linking, place: station }}
      />
      <p className="small-note">
        Choose a component and its mounting station. Connect the fitted parts, then test the build.
      </p>
      <div className="tray">
        {[...parts].reverse().map((p) => (
          <button
            key={p.id}
            draggable={!linking}
            aria-pressed={held === p.id}
            disabled={linking && !slots.includes(p.id)}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', p.id)
              hold(p.id)
            }}
            onClick={() => select(p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="assembly-stations">
        {parts.map((p, i) => (
          <div
            className="station"
            key={p.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const id = e.dataTransfer.getData('text/plain')
              if (!linking && parts.some((part) => part.id === id)) place(id, i)
            }}
          >
            <button
              className="station-target"
              disabled={linking ? !slots[i] : !held}
              aria-label={`${linking ? 'Select component at' : 'Place component in'} ${p.station}`}
              onClick={() => station(i)}
            >
              <small>
                {i + 1} / {p.station}
              </small>
              <b>{parts.find((part) => part.id === slots[i])?.name ?? 'Empty station'}</b>
            </button>
            {slots[i] && (
              <button
                className="remove-part"
                aria-label={`Clear ${p.station}`}
                onClick={() => place(null, i)}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      <fieldset>
        <legend>Connect the fitted components</legend>
        <div className="choices">
          {parts.flatMap((a, i) =>
            parts.slice(i + 1).map((b) => (
              <label key={`${a.id}-${b.id}`}>
                <input
                  type="checkbox"
                  disabled={!slots.includes(a.id) || !slots.includes(b.id)}
                  checked={connections.some((pair) => pair.includes(a.id) && pair.includes(b.id))}
                  onChange={(e) => toggle(a.id, b.id, e.target.checked)}
                />
                {a.name} ↔ {b.name}
              </label>
            )),
          )}
        </div>
      </fieldset>
      <button
        className="primary"
        disabled={busy}
        onClick={() => record({ kind: 'construct', slots, connections })}
      >
        Test assembly
      </button>
    </section>
  )
}

function Prediction({ lesson: { sweep }, busy, record, last }: ExerciseProps) {
  const prior =
    last?.inputs.module === 'topic' && last.inputs.task.kind === 'what-if'
      ? last.inputs.task
      : undefined
  const [setting, setSetting] = useState(prior?.setting ?? sweep.reference)
  const [prediction, predict] = useState<Direction | ''>(prior?.prediction ?? '')
  return (
    <section className="panel">
      <div className="panel-label">Controlled comparison</div>
      <div className="reference-readout">
        <small>Reference setting · {sweep.variable}</small>
        <strong>
          {sweep.reference} {sweep.unit}
        </strong>
      </div>
      <label className="field">
        {sweep.variable}
        <select value={setting} onChange={(e) => setSetting(+e.target.value)}>
          {sweep.settings.map((value) => (
            <option key={value} value={value}>
              {value} {sweep.unit}
            </option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend>Compared with the reference, will {sweep.quantity.toLowerCase()}…</legend>
        <div className="choices compact">
          {(['rise', 'fall', 'same'] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="prediction"
                checked={prediction === value}
                onChange={() => predict(value)}
              />
              {value === 'same' ? 'Stay the same' : value === 'rise' ? 'Rise' : 'Fall'}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="small-note">
        Change the reference setting and predict the result. Running the model records both measurements
        and the response curve.
      </p>
      <button
        className="primary"
        disabled={busy || !prediction || setting === sweep.reference}
        onClick={() => prediction && record({ kind: 'what-if', setting, prediction })}
      >
        Run prediction
      </button>
    </section>
  )
}

function Investigation({ topic, lesson, last, busy, record }: ExerciseProps) {
  const file = lesson.case
  const prior =
    last?.inputs.module === 'topic' && last.inputs.task.kind === 'investigate'
      ? last.inputs.task
      : undefined
  const [hypothesis, setHypothesis] = useState(prior?.hypothesis ?? '')
  const [cause, setCause] = useState(prior?.cause ?? '')
  const [evidence, setEvidence] = useState<string[]>(prior?.evidence ?? [])
  const [readings, setReadings] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (prior?.evidence ?? []).map((id) => [id, last!.result.readings[file.probes[id]]]),
    ),
  )
  const [pending, setPending] = useState('')
  const [notice, setNotice] = useState('Select a test to take a measurement on this case.')
  async function measure(id: string) {
    setPending(id)
    try {
      const data = await post<{ reading: string }>(`topics/${topic}/measure/${id}`)
      setReadings((previous) => ({ ...previous, [id]: data.reading }))
      setNotice(`${file.probes[id]}: ${data.reading}.`)
    } catch (error) {
      setNotice(message(error))
    } finally {
      setPending('')
    }
  }
  return (
    <section className="panel">
      <div className="panel-label">Diagnostic bench · modelled case measurements</div>
      <label className="field">
        Initial hypothesis
        <select value={hypothesis} onChange={(e) => setHypothesis(e.target.value)}>
          <option value="">Which cause would you test first?</option>
          {Object.entries(file.hypotheses).map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <div className="probe-controls">
        {Object.entries(file.probes).map(([id, label]) => (
          <button
            className="secondary"
            key={id}
            disabled={!!pending || !hypothesis}
            onClick={() => void measure(id)}
          >
            {pending === id ? 'Measuring…' : label}
          </button>
        ))}
      </div>
      <p className="probe-status" role="status">
        {notice}
      </p>
      <fieldset>
        <legend>Cite evidence for your diagnosis</legend>
        <div className="evidence-list case-readings">
          {Object.entries(file.probes).map(([id, label]) => (
            <label key={id}>
              <input
                type="checkbox"
                disabled={!readings[id]}
                checked={evidence.includes(id)}
                onChange={(e) =>
                  setEvidence(
                    e.target.checked ? [...evidence, id] : evidence.filter((item) => item !== id),
                  )
                }
              />
              <span>{label}</span>
              <strong>{readings[id] ?? 'Not measured'}</strong>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        Most likely root cause
        <select value={cause} onChange={(e) => setCause(e.target.value)}>
          <option value="">Select a diagnosis</option>
          {Object.entries(file.hypotheses).map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      </label>
      <button
        className="primary"
        disabled={busy || !cause || !hypothesis}
        onClick={() => record({ kind: 'investigate', hypothesis, cause, evidence })}
      >
        Submit diagnosis
      </button>
    </section>
  )
}

const exercises = {
  explore: Inspection,
  construct: Construction,
  'what-if': Prediction,
  investigate: Investigation,
}

export default function TopicActivity({
  step,
  save,
  ...props
}: Omit<ExerciseProps, 'record'> & {
  step: TopicTask['kind']
  save: TrialProps['save']
}) {
  const Exercise = exercises[step]
  return <Exercise {...props} record={(task) => save({ module: 'topic', topic: props.topic, task })} />
}
