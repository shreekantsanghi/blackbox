import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  ClipboardList,
  Layers3,
  Lightbulb,
  RotateCcw,
  UserRound,
} from 'lucide-react'
import { Construct, Explore, Investigate, Lab, WhatIf } from './Activities'
import Feedback from './Feedback'
import Optimus from './Optimus'
import ResultPlot from './ResultPlot'
import ModelWorkbench from './ModelWorkbenches'
import MechanicsWorkbench from './MechanicsWorkbenches'
import LearningHome from './LearningHome'
import TopicActivity from './TopicActivity'
import { authHref } from './accountRoutes'
import {
  activityPage,
  isModel,
  isModule,
  message,
  modelBenches,
  modelIds,
  modules,
  openWorkspace,
  pageName,
  post,
  route,
  setActiveProfile,
  topicIntro,
  topicLocation,
  topicPage,
} from './lesson'
import type {
  Activity,
  Attempt,
  ModelBench,
  Module,
  Page,
  Progress,
  Session,
  TrialProps,
} from './lesson'

const workspaces = {
  explore: Explore,
  lab: Lab,
  construct: Construct,
  'what-if': WhatIf,
  investigate: Investigate,
}
function currentPage(): Page {
  const name = window.location.hash.slice(1)
  const location = topicLocation(name)
  if (location) return topicPage(location.topic, location.step)
  return isModule(name) ? name : 'overview'
}
function accent(module: Module) {
  return { '--accent': modules[module].color } as CSSProperties
}

function Navigation({ page, progress }: { page: Page; progress?: Progress }) {
  const location = topicLocation(page)
  const completed = location ? progress?.paths[location.topic]?.completed : progress?.completed
  return (
    <aside className="sidebar">
      <a href="#overview" className="brand" aria-label="BLACKBOX overview">
        <img src="/cube.svg" alt="" /> BLACKBOX
      </a>
      <nav aria-label="Workspace navigation">
        <a
          className="overview-link"
          href="#overview"
          aria-current={page === 'overview' ? 'page' : undefined}
        >
          <Layers3 size={18} />
          Overview
        </a>
        <div className="nav-label">
          {location ? modelBenches[location.topic].name : 'Motor'} learning path
        </div>
        {route.map((id, i) => {
          const { name, icon: Icon } = modules[id]
          const target = location ? topicPage(location.topic, id) : id
          return (
            <a
              key={id}
              href={`#${target}`}
              style={accent(id)}
              aria-current={page === target ? 'page' : undefined}
            >
              <Icon size={18} />
              <span>{name}</span>
              {completed?.[id] ? <Check size={14} aria-label="Completed" /> : <small>0{i + 1}</small>}
            </a>
          )
        })}
        <div className="nav-label">Model benches</div>
        {location && (
          <a href="#explore">
            <Layers3 size={18} />
            <span>DC motor</span>
          </a>
        )}
        {modelIds.map((id) => {
          const { name, icon: Icon } = modelBenches[id]
          return (
            <a key={id} href={`#${id}`}>
              <Icon size={18} />
              <span>{name}</span>
            </a>
          )
        })}
      </nav>
      <div className="sidebar-foot">
        <BookOpen size={17} />
        <span>
          Experiential learning
          <br />
          <small>Student workbench</small>
        </span>
      </div>
    </aside>
  )
}

function trialSettings(activity: Activity): string {
  switch (activity.module) {
    case 'topic': {
      const task = activity.task
      switch (task.kind) {
        case 'explore':
          return `Inspected component: ${task.part}.`
        case 'construct':
          return `Stations: ${task.slots.map((p) => p ?? 'empty').join(' → ')}.`
        case 'what-if':
          return `Test setting: ${task.setting}. Prediction: ${task.prediction}.`
        case 'investigate':
          return `Evidence cited: ${task.evidence.join(', ') || 'none'}.`
      }
    }
    case 'motor-lab':
      return `${activity.volts} V powered supply, ${activity.load_mnm} mN·m opposing torque.`
    case 'pendulum':
      return `${activity.length_m} m, ${activity.mass_g} g, ${activity.angle_deg}° release on ${activity.world}.`
    case 'gears':
      return `${activity.driver} → ${activity.driven} teeth, ${activity.rpm} rpm input, ${activity.torque_nm} N·m, ${activity.idler ? 'with' : 'without'} idler.`
    case 'hydraulics':
      return `${activity.input_cm2} cm² pump, ${activity.ram_cm2} cm² ram, ${activity.effort_n} N effort, ${activity.load_kg} kg load, ${activity.volume_ml} mL delivered.`
    case 'bulb':
      return `${activity.volts} V setting · ${activity.event === 'switch-on' ? 'switch on from 300 K' : 'open the switch from steady state'}.`
    case 'solar':
      return `${activity.tilt}° panel tilt, ${activity.elevation}° sun elevation, ${activity.irradiance} W/m² direct beam, ${activity.shade}% uniform shade, ${activity.cell_c} °C cells.`
    case 'explore':
      return `Selected principle: ${activity.principle}.`
    case 'lab':
      return `${activity.volts} V supply, ${activity.ohms} Ω resistor, ${activity.links.filter(Boolean).length}/3 wires connected, LED ${activity.forward ? 'forward' : 'reversed'}.`
    case 'construct':
      return `Stations: ${activity.slots.map((part) => part ?? 'empty').join(' → ')}. Shaft angle: ${activity.shaft_angle}°. ${activity.brush_leads ? `${activity.brush_leads.filter(Boolean).length}/2 brush leads connected.` : ''}`
    case 'what-if':
      return `${activity.model === 'motor' ? `Motor supply: ${activity.setting} V at ${activity.load_mnm ?? 10} mN·m` : `Resistor: ${activity.setting} Ω`}. Prediction: ${activity.prediction === 'same' ? 'no change' : activity.prediction}.`
    case 'investigate':
      return `Diagnosis: ${activity.cause.replaceAll('-', ' ')}. Evidence cited: ${activity.evidence.join(', ') || 'none'}.`
  }
}

function History({ progress }: { progress: Progress }) {
  const [older, setOlder] = useState<Attempt[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const entries = [...progress.history, ...older]
  async function loadOlder() {
    const cursor = entries.at(-1)?.id
    if (!cursor || loading) return
    setLoading(true)
    setError('')
    try {
      const more = await post<Attempt[]>(`notebook/before/${cursor}`)
      setOlder([...older, ...more])
    } catch (e) {
      setError(message(e))
    } finally {
      setLoading(false)
    }
  }
  return (
    <section className="panel history">
      <div className="flex items-center justify-between gap-3">
        <h2>Lab notebook</h2>
        <small>
          {entries.length} of {progress.total} trials
        </small>
      </div>
      {progress.history.length === 0 ? (
        <p>Your observations, test readings and diagnoses will appear here when you save a trial.</p>
      ) : (
        <ol>
          {entries.map((a) => {
            const id = a.inputs.module
            const target = activityPage(a.inputs)
            const name = isModule(target)
              ? `DC motor · ${modules[target].name}`
              : pageName(target) + (isModel(target) ? ' · Lab' : '')
            return (
              <li key={a.id}>
                <details>
                  <summary>
                    <span className="history-status">
                      {isModel(id) ? (
                        <ClipboardList size={16} />
                      ) : a.result.passed ? (
                        <CheckCircle2 size={16} />
                      ) : (
                        <RotateCcw size={16} />
                      )}
                    </span>
                    <span>
                      <b>{a.result.headline}</b>
                      <small>
                        {name} · {new Date(a.recorded_at).toLocaleString()}
                      </small>
                    </span>
                  </summary>
                  <div className="history-detail">
                    <strong>Trial settings</strong>
                    <p>{trialSettings(a.inputs)}</p>
                    <p>{a.result.detail}</p>
                    {Object.entries(a.result.readings).map(([label, value]) => (
                      <span key={label}>
                        {label}: <b>{value}</b>
                      </span>
                    ))}
                    {a.result.plot && (
                      <ResultPlot
                        plot={a.result.plot}
                        referenceLabel={
                          id === 'solar' ? 'Aimed at sun' : id === 'bulb' ? 'At switching' : 'Reference'
                        }
                        trialLabel={isModel(id) ? 'Saved reading' : 'Trial'}
                      />
                    )}
                  </div>
                </details>
                <a
                  href={`#${target}`}
                  aria-label={`Reopen ${name}`}
                  title="Open activity at its latest saved trial"
                >
                  <ArrowRight size={16} />
                </a>
              </li>
            )
          })}
        </ol>
      )}
      {entries.length < progress.total && (
        <button className="secondary" disabled={loading} onClick={loadOlder}>
          {loading ? 'Loading…' : 'Show older trials'}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

function Hint({ module, topic }: { module: Module; topic?: ModelBench }) {
  const [hint, setHint] = useState<{ source: string; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  async function show() {
    const ctl = new AbortController()
    pending.current = ctl
    setBusy(true)
    setError('')
    try {
      setHint(await post(`hints/${module}${topic ? `?topic=${topic}` : ''}`, undefined, ctl.signal))
    } catch (e) {
      if (!ctl.signal.aborted) setError(message(e))
    } finally {
      if (!ctl.signal.aborted) setBusy(false)
    }
  }
  return (
    <section className="panel support">
      <Lightbulb size={19} />
      <h3>Learning guide</h3>
      {hint ? (
        <>
          <small>{hint.source}</small>
          <p>{hint.text}</p>
        </>
      ) : (
        <>
          <p>Get a cue for the task you’re working on.</p>
          <button className="secondary" disabled={busy} onClick={show}>
            {busy ? 'Getting hint…' : 'Get a hint'}
          </button>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

function Workspace({
  module,
  topic,
  session,
  busy,
  save,
  error,
}: TrialProps & { module: Module; topic?: ModelBench; error: string }) {
  const i = route.indexOf(module)
  const info = modules[module]
  const Form = workspaces[module]
  const path = topic ? session.progress.paths[topic] : session.progress
  const last = path?.latest[module]
  const parent = i > 0 ? path?.completed[route[i - 1]] : null
  const target = (step: Module) => (topic ? topicPage(topic, step) : step)
  const next = route[i + 1]
  return (
    <div style={accent(module)}>
      <header className="work-heading">
        <div className="eyebrow">
          Activity 0{i + 1} / {info.name}
        </div>
        <h1>{topic ? `${modelBenches[topic].name} · ${info.name}` : info.title}</h1>
        <p>{topic ? topicIntro(topic, module, session.topics[topic]) : info.intro}</p>
      </header>
      <div className="workspace-grid">
        <div className="work-main">
          {topic && module !== 'lab' ? (
            <TopicActivity
              topic={topic}
              step={module}
              lesson={session.topics[topic]}
              last={last}
              busy={busy}
              save={save}
            />
          ) : (
            <Form session={session} busy={busy} save={save} />
          )}
          {error && (
            <div role="alert" className="panel error">
              {error}
            </div>
          )}
          <div aria-live="polite">
            {last && (
              <section className="panel outcome">
                <div className="eyebrow">
                  Last saved trial · {last.result.passed ? 'Complete' : 'Try again'}
                </div>
                <h2>{last.result.headline}</h2>
                <p>{last.result.detail}</p>
                {Object.keys(last.result.readings).length > 0 && (
                  <dl className="readings">
                    {Object.entries(last.result.readings).map(([name, value]) => (
                      <div key={name}>
                        <dt>{name}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {last.result.plot && <ResultPlot plot={last.result.plot} />}
              </section>
            )}
          </div>
          {path?.completed[module] && (
            <a className="continue" href={`#${next ? target(next) : 'notebook'}`}>
              {next ? `Continue to ${modules[next].name}` : 'Return to your notebook'}
              <ArrowRight size={16} />
            </a>
          )}
        </div>
        <aside className="work-aside">
          <section className="panel support">
            <ClipboardList size={19} />
            <h3>Shared learning record</h3>
            {parent ? (
              <>
                <small>Carried from {modules[route[i - 1]].name}</small>
                <p>{parent.result.headline}.</p>
                {Object.entries(parent.result.readings).map(([key, value]) => (
                  <div className="context-reading" key={key}>
                    {key}
                    <b>{value}</b>
                  </div>
                ))}
              </>
            ) : (
              <p>
                {session.user
                  ? 'Your account notebook keeps your saved work across devices.'
                  : 'Your guest notebook keeps your saved work in this browser.'}
              </p>
            )}
            <ol className="checklist">
              {route.map((id) => (
                <li key={id}>
                  {path?.completed[id] ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                  <a href={`#${target(id)}`}>{modules[id].name}</a>
                </li>
              ))}
            </ol>
          </section>
          <Hint module={module} topic={topic} />
        </aside>
      </div>
    </div>
  )
}

export default function App() {
  const [page, setPage] = useState(currentPage)
  const [session, setSession] = useState<Session | null>(null)
  const [bootError, setBootError] = useState('')
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState<{ module: Page; text: string } | null>(null)
  const [feedbackHost, setFeedbackHost] = useState<HTMLSpanElement | null>(null)
  const sending = useRef(false)
  const retries = useRef(new Map<Page, { payload: string; id: string }>())
  useEffect(() => {
    const title = page === 'overview' ? 'Learning studio' : pageName(page)
    document.title = `BLACKBOX · ${title}`
  }, [page])
  useEffect(() => {
    const visit = () => {
      setPage(currentPage())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', visit)
    return () => window.removeEventListener('hashchange', visit)
  }, [])
  useEffect(() => {
    const ctl = new AbortController()
    setBootError('')
    async function load() {
      try {
        const data = await openWorkspace(ctl.signal)
        if (!ctl.signal.aborted) {
          setActiveProfile(data.profile)
          setSession(data)
        }
      } catch (e) {
        if (!ctl.signal.aborted) setBootError(message(e))
      }
    }
    void load()
    return () => {
      ctl.abort()
      setActiveProfile(undefined)
    }
  }, [reload])

  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    async function recheck() {
      if (document.hidden) return
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal })
        if (!response.ok) return
        const identity = await response.json()
        if (
          !controller.signal.aborted &&
          (identity.user?.email ?? null) !== (session?.user?.email ?? null)
        )
          window.location.reload()
      } catch {
        /* A temporary offline period does not discard local work. */
      }
    }
    document.addEventListener('visibilitychange', recheck)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', recheck)
    }
  }, [session?.user?.email, Boolean(session)])

  async function save(activity: Activity) {
    const target = activityPage(activity)
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setSaveError(null)
    try {
      const payload = JSON.stringify(activity)
      const prior = retries.current.get(target)
      const id = prior?.payload === payload ? prior.id : crypto.randomUUID()
      retries.current.set(target, { payload, id })
      const data = await post<{ attempt: Attempt; progress: Progress }>('attempts', {
        request_id: id,
        activity,
      })
      retries.current.delete(target)
      setSession((current) => current && { ...current, progress: data.progress })
    } catch (e) {
      setSaveError({ module: target, text: message(e) })
    } finally {
      sending.current = false
      setBusy(false)
    }
  }
  const location = topicLocation(page)
  const path = location ? session?.progress.paths[location.topic] : session?.progress
  const count = Object.keys(path?.completed ?? {}).length
  const feedbackSlot = <span ref={setFeedbackHost} />
  const accountLink = (
    <a className="account-entry" href={authHref(session?.user ? 'account' : 'sign-in', page)}>
      <UserRound size={15} aria-hidden="true" />
      {session?.user ? 'My account' : 'Sign in'}
    </a>
  )
  const content =
    page === 'overview' ? (
      <LearningHome
        progress={session?.progress}
        feedback={feedbackSlot}
        account={accountLink}
        notebook={
          session ? (
            <History key={session.progress.history[0]?.id} progress={session.progress} />
          ) : (
            <section className="panel history">
              <h2>Lab notebook</h2>
              <p role="status">{bootError || 'Loading your learning record…'}</p>
              {bootError && (
                <button type="button" className="secondary" onClick={() => setReload((n) => n + 1)}>
                  Retry connection
                </button>
              )}
            </section>
          )
        }
      />
    ) : (
      <div className="shell">
        <a
          className="skip"
          href="#main"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('main')?.focus()
          }}
        >
          Skip to workspace
        </a>
        <Navigation page={page} progress={session?.progress} />
        <main id="main" tabIndex={-1}>
          <div className="topline">
            <span>
              Student workbench <i>/</i> {location ? modelBenches[location.topic].name : 'DC motor'}
            </span>
            <div className="topline-actions">
              <span className="progress-chip">{count} / 5 complete</span>
              {feedbackSlot}
              {accountLink}
            </div>
          </div>
          {!session ? (
            <section className="panel boot">
              <h1>Opening your workbench</h1>
              <p role="status">{bootError || 'Loading your learning record…'}</p>
              {bootError && (
                <button className="secondary" onClick={() => setReload((n) => n + 1)}>
                  Retry connection
                </button>
              )}
            </section>
          ) : page === 'gears' || page === 'pendulum' || page === 'hydraulics' ? (
            <MechanicsWorkbench
              key={page}
              id={page}
              session={session}
              busy={busy}
              save={save}
              error={saveError?.module === page ? saveError.text : ''}
            />
          ) : isModel(page) ? (
            <ModelWorkbench
              key={page}
              id={page}
              session={session}
              busy={busy}
              save={save}
              error={saveError?.module === page ? saveError.text : ''}
            />
          ) : (
            <Workspace
              key={page}
              topic={location?.topic}
              module={isModule(page) ? page : location!.step}
              session={session}
              save={save}
              busy={busy}
              error={saveError?.module === page ? saveError.text : ''}
            />
          )}
          <footer>
            BLACKBOX <span>Don’t just learn it. Experience it.</span>
          </footer>
        </main>
      </div>
    )
  return (
    <>
      {content}
      {session && <Feedback page={page} triggerHost={feedbackHost} />}
      <Optimus page={page} topics={session?.topics} />
    </>
  )
}
