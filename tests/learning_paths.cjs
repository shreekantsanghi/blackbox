// Run against a built workbench with playwright-core and Chrome. See LEARNING_PATH_AUDIT.md.
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const three = import('../web/node_modules/three/build/three.module.js')

const origin = process.env.BLACKBOX_URL || 'http://127.0.0.1:8174'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const radio = (page, name) => page.getByRole('radio', { name, exact: true })
const steps = ['explore', 'lab', 'construct', 'what-if', 'investigate']
const instruments = {
  pendulum: {
    name: 'Pendulum',
    first: 'Pivot bearing',
    mesh: [-1.6, 3.24, 0],
    answer: 'Suspension string',
    links: [
      [0, 1],
      [1, 2],
    ],
    setting: '2',
    direction: 'Rise',
    actual: 2.849207,
    initial: 'mass',
    cause: 'length',
    evidence: ['length', 'timer'],
  },
  solar: {
    name: 'Solar panel',
    first: 'Frame and hinge',
    mesh: [-2.7, 1.52, 0],
    answer: 'Silicon cells',
    links: [
      [0, 1],
      [1, 2],
    ],
    setting: '50',
    direction: 'Fall',
    actual: 50,
    initial: 'heat',
    cause: 'filter',
    evidence: ['light', 'power'],
  },
  gears: {
    name: 'Gear train',
    first: 'Input gear',
    mesh: [-3.616, 1.96, 0.18],
    answer: 'Idler gear',
    links: [
      [0, 1],
      [1, 2],
    ],
    setting: '24',
    direction: 'Rise',
    actual: 45,
    initial: 'slow',
    cause: 'wheel',
    evidence: ['teeth', 'output'],
  },
  bulb: {
    name: 'Electric bulb',
    first: 'Screw base',
    mesh: [-2.15, 0.86, 0.3],
    answer: 'Tungsten filament',
    links: [
      [0, 1],
      [0, 2],
    ],
    setting: '6',
    direction: 'Rise',
    actual: 3,
    initial: 'warmup',
    cause: 'supply',
    evidence: ['voltage', 'power'],
  },
  hydraulics: {
    name: 'Hydraulic lift',
    first: 'Pump piston',
    mesh: [-3.08, 1.84, 0.15],
    answer: 'Pressure hose',
    links: [
      [0, 1],
      [1, 2],
    ],
    setting: '100',
    direction: 'Rise',
    actual: 1000,
    initial: 'stop',
    cause: 'ram',
    evidence: ['bore', 'force'],
  },
}

async function save(page, label, passed) {
  const [response] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === '/api/attempts'),
    button(page, label).click(),
  ])
  assert.equal(response.status(), 200, await response.text())
  const { attempt } = await response.json()
  assert.equal(attempt.result.passed, passed, JSON.stringify(attempt))
  await page.locator('.outcome h2, .saved-title').filter({ hasText: attempt.result.headline }).waitFor()
  return attempt
}

async function moduleLink(page, topic, step) {
  const destination = topic === 'motor' ? step : step === 'lab' ? topic : `${topic}/${step}`
  await page.locator(`.sidebar a[href="#${destination}"]`).first().click()
  await page.waitForURL(`**/#${destination}`)
  await page.locator(`.sidebar a[aria-current=page][href="#${destination}"]`).waitFor()
}

async function scene(page) {
  const canvas = page.locator('.sim-surface canvas')
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForFunction(
    () => document.querySelector('.sim-surface canvas')?.getContext('webgl2')?.drawingBufferWidth > 16,
  )
  return canvas
}

// Camera framing of the original benches, used to hit the physical parts through the canvas.
const framing = {
  instrument: [9.8, 5.7, 1.7, [2.1, 3.9, 10]],
  motor: [6.9, 3.15, 1.05, [4, 3, 8]],
  assembly: [9.8, 5.9, 0.47, [1.45, 8.4, 10]],
  pendulum: [7, 4.7, 1.8, [2.2, 2, 9.5]],
  gears: [7.4, 4.55, 1.6, [2.5, 2.3, 10]],
  hydraulics: [7, 4.65, 1.5, [3.6, 3.6, 9]],
  bulb: [5.8, 4.02, 1.52, [3.1, 2.5, 8]],
  solar: [7.25, 4.85, 1.35, [4.3, 3.3, 8]],
}
async function project(page, xyz, view) {
  const { PerspectiveCamera, Vector3 } = await three
  const canvas = await scene(page)
  const box = await canvas.boundingBox()
  const camera = new PerspectiveCamera(36, box.width / box.height, 0.05, 180)
  const [width, height, center, direction] = framing[view]
  const distance = Math.max(width / camera.aspect, height) / (2 * Math.tan(Math.PI / 10))
  const target = new Vector3(0, center, 0)
  camera.position
    .set(...direction)
    .normalize()
    .multiplyScalar(distance)
    .add(target)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  const point = new Vector3(...xyz).project(camera)
  return { x: box.x + ((1 + point.x) * box.width) / 2, y: box.y + ((1 - point.y) * box.height) / 2 }
}
async function tapAt(page, xyz, view = 'instrument') {
  const point = await project(page, xyz, view)
  await page.mouse.click(point.x, point.y)
}
async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
}

async function modelLab(page, topic) {
  await scene(page)
  switch (topic) {
    case 'pendulum': {
      const angle = (25 * Math.PI) / 180
      const bob = await project(page, [1.32 * Math.sin(angle), 3.24 - 1.32 * Math.cos(angle), 0], topic)
      await drag(page, bob, { x: bob.x + 42, y: bob.y - 12 })
      await button(page, 'Hold at start').click()
      assert.notEqual(await page.getByRole('slider', { name: 'Release angle' }).inputValue(), '25')
      await button(page, 'Moon').click()
      await page.getByRole('slider', { name: 'String length' }).press('End')
      await button(page, 'Release bob').click()
      await button(page, 'Hold at start').waitFor()
      const trial = await save(page, 'Record pendulum reading', true)
      assert.equal(trial.inputs.length_m, 2)
      assert(parseFloat(trial.result.readings.Period) > 6.9)
      break
    }
    case 'solar': {
      const handle = await project(page, [2.1, 1.52 + 0.64 / Math.sqrt(2), -0.64 / Math.sqrt(2)], topic)
      await drag(page, handle, { x: handle.x, y: handle.y - 40 })
      assert(+(await page.getByRole('slider', { name: 'Panel tilt' }).inputValue()) > 45)
      await button(page, 'Aim at sun').click()
      await button(page, 'Pin reference').click()
      await page.getByRole('slider', { name: 'Uniform shade' }).press('End')
      await page.getByText('Difference: -100.00 W', { exact: true }).waitFor()
      assert.equal(
        (await save(page, 'Record solar reading', true)).result.readings['DC output'],
        '0.00 W',
      )
      break
    }
    case 'gears': {
      await tapAt(page, [-1.296, 1.96, 0.18], topic)
      await button(page, 'Run drive').waitFor()
      await button(page, 'Fit idler').click()
      await page.getByRole('combobox', { name: /^Output gear/ }).selectOption('24')
      assert.equal(
        (await save(page, 'Record gear reading', true)).result.readings['Output speed'],
        '+45.0 rpm',
      )
      break
    }
    case 'bulb': {
      await button(page, 'Lift glass envelope').click()
      await button(page, 'Switch on from cold').click()
      await button(page, 'Pause recording').click()
      await page.getByRole('slider', { name: 'Inspect sample' }).press('Home')
      await page.locator('.bench-clock').getByText('0.000 s', { exact: true }).waitFor()
      const saved = await save(page, 'Record bulb reading', true)
      assert.equal(saved.inputs.sample, 0)
      assert.equal(saved.result.readings.Current, '7.170 A')
      await tapAt(page, [1.3, 0.67, 0.07], topic)
      await page.locator('.model-readouts').getByText('0.000 A', { exact: true }).waitFor()
      break
    }
    case 'hydraulics': {
      await button(page, 'Pump one stroke').waitFor()
      await tapAt(page, [-1.48, 1.84, 0.1], topic)
      await page.locator('.model-readouts').getByText('5.0 mm', { exact: true }).waitFor()
      await page.getByRole('slider', { name: 'Pump effort' }).press('Home')
      await button(page, 'Pump one stroke').click()
      await page
        .getByText('The load holds. Increase effort or use a larger ram.', { exact: true })
        .waitFor()
      assert.equal(
        (await save(page, 'Record lift reading', true)).result.readings['Ram travel'],
        '5.0 mm',
      )
      await tapAt(page, [-0.18, 0.56, 0.94], topic)
      await page.locator('.model-readouts').getByText('0.0 mm', { exact: true }).waitFor()
      break
    }
  }
}

async function instrumentPath(page, topic, lesson) {
  const spec = instruments[topic]
  await page.goto(`${origin}/#overview`)
  await page.getByRole('link', { name: new RegExp(`Start ${spec.name} path`) }).click()
  await scene(page)
  await page.getByRole('slider', { name: 'Component separation' }).press('End')
  await tapAt(page, spec.mesh)
  await page.locator('.segments button[aria-pressed=true]').filter({ hasText: spec.first }).waitFor()
  await save(page, 'Record observation', false)
  for (const part of lesson.parts) {
    await button(page, part.name).click()
    assert.equal(await page.locator('.part-detail').innerText(), part.detail)
  }
  await button(page, spec.answer).click()
  let committedId
  if (topic === 'pendulum') {
    // The server commits, but the connection drops before the browser receives the result.
    await page.route(
      '**/api/attempts',
      async (route) => {
        const committed = await route.fetch()
        assert(committed.ok())
        committedId = (await committed.json()).attempt.id
        await route.abort('failed')
      },
      { times: 1 },
    )
    await button(page, 'Record observation').click()
    await page.locator('.work-main [role=alert]').waitFor()
  }
  const observed = await save(page, 'Record observation', true)
  if (committedId) assert.equal(observed.id, committedId)
  console.log(`${topic}/explore: mesh pick, explanation, wrong and correct observation`)
  await page.locator('.sidebar a[href="#overview"]').first().click()
  await page.getByRole('link', { name: new RegExp(`Continue ${spec.name} path`) }).click()
  await page.waitForURL(`**/#${topic}`)
  await modelLab(page, topic)
  console.log(`${topic}/lab: adjusted instrument, calculated reading, notebook save`)

  await moduleLink(page, topic, 'construct')
  const dock = (i) => [(i - 1) * 2.7, 3.8, 0.45]
  for (const [i, part] of lesson.parts.entries()) {
    await tapAt(page, [(i - 1) * 2.7, 1.35, 2.52])
    await page.locator('.tray button[aria-pressed=true]').filter({ hasText: part.name }).waitFor()
    await tapAt(page, dock(i))
    await page.locator('.station-target').nth(i).getByText(part.name, { exact: true }).waitFor()
  }
  await save(page, 'Test assembly', false)
  await button(page, 'Link fitted parts').click()
  for (const [a, b] of spec.links) {
    await tapAt(page, dock(a))
    await tapAt(page, dock(b))
  }
  const built = await save(page, 'Test assembly', true)
  assert.equal(built.inputs.task.connections.length, 2)
  await page.reload()
  await page.getByRole('heading', { name: 'Assembly connected' }).waitFor()
  assert.equal(
    await page
      .getByRole('group', { name: 'Connect the fitted components' })
      .getByRole('checkbox', { checked: true })
      .count(),
    2,
  )
  console.log(
    `${topic}/construct: three in-canvas placements, disconnected test, in-canvas links, validated after reload`,
  )

  await moduleLink(page, topic, 'what-if')
  assert(await button(page, 'Run prediction').isDisabled())
  await page.getByRole('combobox').selectOption(spec.setting)
  await radio(page, 'Stay the same').check()
  const miss = await save(page, 'Run prediction', false)
  await radio(page, spec.direction).check()
  const hit = await save(page, 'Run prediction', true)
  assert.deepEqual(miss.result.plot, hit.result.plot)
  assert(Math.abs(hit.result.plot.trial[1] - spec.actual) < 1e-5)
  await page.locator('.outcome .plot svg[role=img]').waitFor()
  console.log(`${topic}/what-if: both predictions, reference/trial graph, ${hit.result.readings.Trial}`)

  await moduleLink(page, topic, 'investigate')
  await page.getByLabel('Initial hypothesis').selectOption(spec.initial)
  await page.getByLabel('Most likely root cause').selectOption(spec.cause)
  await save(page, 'Submit diagnosis', false)
  for (const id of spec.evidence) {
    const name = lesson.case.probes[id]
    const row = page.locator('.evidence-list label').filter({ hasText: name })
    assert(await row.getByRole('checkbox').isDisabled())
    await button(page, name).click()
    await row.getByRole('checkbox').check()
  }
  const closed = await save(page, 'Submit diagnosis', true)
  assert.notEqual(
    closed.result.readings['Initial hypothesis'],
    closed.result.readings['Final diagnosis'],
  )
  await page.getByText('5 / 5 complete', { exact: true }).waitFor()
  console.log(
    `${topic}/investigate: revised hypothesis, incomplete evidence rejected, supported diagnosis`,
  )
}

async function motorPath(page) {
  await page.goto(`${origin}/#overview`)
  await page.getByRole('link', { name: /Start DC motor path/ }).click()
  await scene(page)
  await page.locator('.sim-surface').press('ArrowRight')
  await button(page, 'Zoom in').click()
  await button(page, 'Toggle reference grid').click()
  assert.equal(await button(page, 'Toggle reference grid').getAttribute('aria-pressed'), 'false')
  await button(page, 'Reset camera').click()
  await tapAt(page, [-0.5, 1.36, 0.1], 'motor')
  await page.getByRole('button', { name: 'Armature', exact: true, pressed: true }).waitFor()
  await button(page, 'Turn rotor').click()
  await page.getByLabel('Part separation').press('Home')
  await radio(page, 'Gravity').check()
  await save(page, 'Record observation', false)
  await radio(page, 'Electromagnetism').check()
  await save(page, 'Record observation', true)
  console.log('motor/explore: cutaway, rotor, component selection and observation')

  await moduleLink(page, 'motor', 'lab')
  await save(page, 'Save circuit trial', false)
  await page.getByLabel('Return wire', { exact: true }).check()
  await button(page, 'Use voltmeter').click()
  await page.locator('[data-reading=voltmeter]').getByText('5.00 V', { exact: true }).waitFor()
  assert.equal((await save(page, 'Save circuit trial', true)).result.readings.Current, '9.09 mA')
  await button(page, 'Motor dynamometer').click()
  await button(page, '+ 0.5 V').click()
  await page.getByRole('slider', { name: 'Shaft load' }).press('ArrowRight')
  await button(page, 'Cut power').click()
  await button(page, 'Apply power').click()
  const measured = await save(page, 'Record powered operating point', true)
  assert.equal(measured.result.readings['Winding current'], '0.55 A')
  await page.reload()
  await button(page, 'Record powered operating point').waitFor()
  await button(page, 'LED circuit').click()
  assert(await page.getByLabel('Return wire', { exact: true }).isChecked())
  console.log(
    'motor/lab: open/closed LED loop, voltmeter, loaded dynamometer, both instruments restored',
  )

  await moduleLink(page, 'motor', 'construct')
  await scene(page)
  const armature = await project(page, [0, 0.91, 1.38], 'assembly')
  const seat = await project(page, [0, 0.27, -1.32], 'assembly')
  await drag(page, armature, seat)
  await page.locator('.station-target').nth(1).getByText('Armature', { exact: true }).waitFor()
  for (const [part, seat] of [
    ['Magnet housing', 'Field frame'],
    ['Brush cap', 'End closure'],
  ]) {
    await button(page, part).click()
    await button(page, `Place component in ${seat}`).click()
  }
  await save(page, 'Test assembly', false)
  await button(page, 'Rotate armature').click()
  assert.equal((await save(page, 'Test assembly', false)).result.headline, 'Brush circuit is open')
  await tapAt(page, [0.8, 1.87, -2.35], 'assembly')
  await page.getByRole('checkbox', { name: 'Supply to brush A', checked: true }).waitFor()
  await page.getByRole('checkbox', { name: 'Brush B to return' }).check()
  await save(page, 'Test assembly', true)
  await button(page, 'Stop and edit build').waitFor()
  console.log(
    'motor/construct: 3D drag, three seats, shaft alignment, brush circuit, fitted dynamometer',
  )

  await moduleLink(page, 'motor', 'what-if')
  await page.locator('.reference-readout').getByText('6.5 V', { exact: true }).waitFor()
  const voltage = page.getByRole('slider', { name: /Trial supply voltage/ })
  await voltage.press('End')
  assert.equal(await voltage.inputValue(), '12')
  await radio(page, 'Fall').check()
  await save(page, 'Run prediction', false)
  await radio(page, 'Rise').check()
  const prediction = await save(page, 'Run prediction', true)
  assert.equal(prediction.result.plot.baseline[0], 6.5)
  assert.equal(prediction.result.plot.trial[0], 12)
  assert.equal(prediction.inputs.load_mnm, measured.inputs.load_mnm)
  await page.locator('.outcome .plot svg').waitFor()
  console.log('motor/what-if: recorded reference, new voltage, predictions and graph')

  await moduleLink(page, 'motor', 'investigate')
  await page.getByLabel('Initial hypothesis').selectOption('dead-supply')
  await page.getByLabel('Most likely root cause').selectOption('lead-a-open')
  await save(page, 'Submit diagnosis', false)
  await button(page, 'Probe series current').click()
  await button(page, 'Probe lead a continuity').click()
  await page.getByText('Isolate the power before probing lead continuity.', { exact: true }).waitFor()
  await button(page, 'Isolate power').click()
  await button(page, 'Probe lead a continuity').click()
  for (const name of ['Series current', 'Lead A continuity']) {
    await page.locator('.evidence-list label').filter({ hasText: name }).getByRole('checkbox').check()
  }
  await save(page, 'Submit diagnosis', true)
  await page.getByText('5 / 5 complete', { exact: true }).waitFor()
  console.log(
    'motor/investigate: live and isolated tests, revised hypothesis, evidence-based diagnosis',
  )
}

async function sharedFeatures(page) {
  await page.goto(`${origin}/#solar/explore`)
  await button(page, 'Feedback').click()
  const dialog = page.getByRole('dialog', { name: 'Help improve the workbench' })
  await dialog.getByText('Suggest an idea', { exact: true }).click()
  await dialog.getByRole('textbox').fill('Keep my solar inspection context when I switch benches.')
  await button(page, 'Close feedback').click()
  await moduleLink(page, 'solar', 'construct')
  await button(page, 'Feedback').click()
  await dialog.getByText('About: Solar panel · Explore', { exact: true }).waitFor()
  const [response] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === '/api/feedback'),
    button(page, 'Send feedback').click(),
  ])
  assert.equal(response.status(), 200, await response.text())
  assert.equal(response.request().postDataJSON().page, 'solar/explore')
  await button(page, 'Back to workbench').click()
  await button(page, 'Get a hint').click()
  await page
    .locator('.work-aside')
    .getByText(/Field guide|Gemini/, { exact: true })
    .waitFor()

  await button(page, 'Open Optimus').click()
  const question = page.getByRole('textbox', { name: 'Ask Optimus a question' })
  await question.fill('What do the silicon cells do?')
  await question.press('Enter')
  await page
    .locator('.optimus-reply')
    .last()
    .getByText(/photons generate charge carriers/)
    .waitFor()
  await question.fill('Where can I investigate the gear train?')
  await question.press('Enter')
  await page.locator('.optimus-reply').last().getByText(/output is turning too fast/).waitFor()
  await page.getByRole('link', { name: 'Open Gear train · Investigate' }).click()
  await page.getByRole('heading', { name: 'Gear train · Investigate' }).waitFor()
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor()
  await page.getByRole('link', { name: 'Back to the studio' }).click()
  await page.getByRole('heading', { name: 'Gear train · Investigate' }).waitFor()
  console.log(
    'Shared tools: Feedback retained its topic, a hint loaded, Optimus linked to the gear case, and returning from sign-in reopened it.',
  )
}

async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    executablePath: process.env.CHROME_EXECUTABLE,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 820 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(origin)
    const session = async () => (await page.request.post(`${origin}/api/session`)).json()
    await page.getByRole('button', { name: 'Feedback', exact: true }).waitFor()
    const { topics, profile } = await session()
    const requested = process.argv.slice(2)
    const selected = requested.length ? requested : ['motor', ...Object.keys(instruments)]
    for (const topic of selected) {
      if (topic === 'motor') await motorPath(page)
      else await instrumentPath(page, topic, topics[topic])
    }
    const { progress } = await session()
    for (const topic of selected) {
      const path = topic === 'motor' ? progress : progress.paths[topic]
      assert.deepEqual(Object.keys(path.completed).sort(), [...steps].sort())
    }
    await page.getByRole('link', { name: 'Return to your notebook' }).click()
    const history = page.locator('.history')
    await history.locator('li').first().waitFor({ state: 'attached' })
    assert.equal(await history.locator('li').count(), Math.min(12, progress.total))
    while (await history.getByRole('button', { name: 'Show older trials' }).count()) {
      const length = await history.locator('li').count()
      const [request] = await Promise.all([
        page.waitForRequest((r) => new URL(r.url()).pathname.startsWith('/api/notebook/before/')),
        button(page, 'Show older trials').click(),
      ])
      assert.equal(await request.headerValue('x-blackbox-profile'), profile)
      await history.locator('li').nth(length).waitFor({ state: 'attached' })
    }
    assert.equal(await history.locator('li').count(), progress.total)
    const total = selected.length * 5
    assert.equal(
      new Set(await history.locator('li > a').evaluateAll((links) => links.map((a) => a.hash))).size,
      total,
    )
    for (const topic of selected) {
      const name = topic === 'motor' ? 'DC motor' : instruments[topic].name
      const predictionRows = history.locator('li').filter({
        has: page.getByRole('link', { name: `Reopen ${name} · What If?`, exact: true }),
      })
      const original = predictionRows.last()
      await original.locator('summary').click()
      await original.locator('.history-detail').getByText(/Prediction: (fall|same)\./).waitFor()
      await original.locator('svg[role=img] polyline').waitFor()
      const revisit = page.getByRole('link', { name: new RegExp(`Revisit ${name} path`) })
      assert.equal(await revisit.getAttribute('href'), topic === 'motor' ? '#explore' : `#${topic}/explore`)
    }
    const latestTopic = selected.at(-1)
    const resume = page.locator('.home-resume')
    assert.equal(await resume.getAttribute('href'), latestTopic === 'motor' ? '#investigate' : `#${latestTopic}/investigate`)
    await history
      .getByRole('link', { name: /Reopen .* · What If\?$/ })
      .first()
      .click()
    await page.locator('.outcome .plot svg').waitFor()
    await page.reload()
    await page.getByText('5 / 5 complete', { exact: true }).waitFor()
    await sharedFeatures(page)
    assert.equal((await session()).progress.total, progress.total)
    await page.setViewportSize({ width: 320, height: 568 })
    for (const topic of selected) {
      await page.goto(`${origin}/#${topic === 'motor' ? 'explore' : topic}`)
      for (const step of steps) {
        await moduleLink(page, topic, step)
        assert(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `320px ${topic}/${step}`,
        )
      }
    }
    assert.deepEqual(errors, [])
    console.log(
      `PASS: ${total}/${total} experiences; ${progress.total} notebook trials, reload and 320px navigation.`,
    )
  } finally {
    await browser.close()
  }
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
