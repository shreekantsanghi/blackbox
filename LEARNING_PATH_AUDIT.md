# BLACKBOX learning-path audit

Scope: six topics × five activities. The baseline is owner `main` at `6baa6c9`, which includes the merged Feedback and Optimus changes. The audit distinguishes an interaction that can be reused from a complete, reachable activity with its own notebook result.

**Result: all 30 experiences passed in a production-build Chrome journey.** The five standalone instruments gained 20 separately recorded activities. The motor kept its five existing routes and gained a motor-specific Lab measurement, brush connections in Construct and an initial hypothesis in Investigate.

## Before implementation

| Topic | Explore | Lab | Construct | What If? | Investigate |
| --- | --- | --- | --- | --- | --- |
| Pendulum | Partial: orbit, pull and release; no component identification | Working: length, mass, angle, gravity, period and energy | Missing | Partial: could compare runs; no prediction or response graph | Missing |
| DC motor | Working: motor cutaway, component selection, rotation and principle question | Partial for the topic: a working LED circuit and voltmeter; motor load testing lived in Construct and What If? | Partial: three seats, shaft alignment and powered fit test; brush connections were automatic | Working: load/voltage, Lab reference, prediction and graph; also a resistor model | Working: stopped motor, live and isolated probes, cause and evidence; no separate initial hypothesis |
| Solar panel | Partial: selectable cells, frame and junction; no separate observation | Working: tilt, beam, filter, temperature, pinned reference and power | Missing | Partial: tilt sweep and comparison, no recorded prediction | Missing |
| Gear train | Partial: orbit, tooth step and idler toggle; no component identification | Working: teeth, signed speed, ratio and torque | Partial: one-click idler; no placement or connection validation | Partial: could compare ratios; no prediction or response graph | Missing |
| Electric bulb | Partial: selectable parts and removable glass; no separate observation | Working: voltage, switch-on/off, thermal trace and sample recording | Missing | Partial: transient graphs, no recorded prediction | Missing |
| Hydraulic lift | Partial: orbit, pump and release; no component identification | Working: piston areas, effort, load, oil delivery and ram travel | Missing | Partial: could compare readings; no prediction or response graph | Missing |

The motor’s five routes and the five model benches were ten distinct entry points. Dashboard cards, a selectable mesh, a slider or a graph alone were not counted as additional modules. The audit traced the hash router and catalog through the activity controls, scene dispatcher, mesh/gesture implementations, Python models and grading, session/notebook queries, hints, Feedback and regression tests.

## After implementation: what each activity does

| Topic | Explore: identify and explain | Lab: vary and measure | Construct: fit, connect and validate | What If?: compare prediction and graph | Investigate: establish the root cause |
| --- | --- | --- | --- | --- | --- |
| Pendulum | Inspect bearing, string and bob; identify what sets effective length | Release on different worlds; measure period, speed and energy | Mount the bearing, span and bob; connect both suspension joints | Change string length; compare finite-amplitude periods | Slow timing rig: measure length and time ten swings to diagnose an overlong suspension |
| DC motor | Separate housing, armature and cap; turn the rotor and identify the torque principle | Adjust voltage and brake torque; record steady speed, current and back EMF; LED circuit remains available | Seat the field housing, armature and cap, align the shaft, connect both brush terminals, then operate the fitted motor | Change voltage at fixed load; compare speeds against the last successful Lab voltage | Stopped motor: distinguish failed supply, open lead and jam by live current and isolated continuity |
| Solar panel | Inspect frame, textured cells and junction; identify light conversion | Aim, shade or heat the panel, pin readings and measure DC output | Seat the laminate in the frame and connect the cells to the rear junction | Change uniform shade at reference sun; compare DC watts | Low output: compare irradiance at face and cells with the wattmeter to identify a uniform filter |
| Gear train | Pick the input, idler and output; identify the direction-changing intermediate wheel | Change teeth, drive speed, torque or idler; measure signed output | Fit the three wheels and mesh input–idler and idler–output | Change output teeth; compare speed **magnitude** at fixed drive speed | Overspeed: count the fitted teeth and measure output to identify an undersized driven wheel |
| Electric bulb | Separate base, leads/filament and glass; identify the temperature-dependent resistor | Change voltage, switch, replay and scrub a cold or hot transient | Seat the base, filament and glass; connect the leads and seal the envelope | Change supply voltage; compare settled electrical power | Dim lamp: check terminal voltage, settled power and cold continuity; diagnose undervoltage |
| Hydraulic lift | Inspect pump, hose and ram; identify the pressure passage | Change piston areas, effort and load; pump, hold, drain and measure travel | Fit the pump, pressure hose and ram; join both ends of the fluid path | Change pump effort; compare **available force**, independent of whether the load actually rises | No lift: measure ram face and compare capacity with weight to identify the undersized ram |

### Implementation and compatibility

- The original `#lab`, `#construct`, `#solar`, `#gears`, etc. still open the original instruments. The new activities use links such as `#solar/explore` and `#gears/investigate`. Each catalog entry also links to its first unfinished activity.
- Explore and Construct reuse the actual Lab meshes, original materials, lighting and camera controls. Three.js picking, keyboard/touch-equivalent controls and the validation request operate on the same placement/connection state. Moving a fitted part disconnects its old joints.
- The five new prediction activities hold the stated reference conditions constant and call the corresponding Lab model. The saved plot contains the computed response curve, reference and trial. The diagnostic cases record the initial hypothesis, final diagnosis and cited instrument values; revising an initially incorrect hypothesis does not penalize the learner.
- Existing attempt IDs and payloads remain valid. Old model readings count toward their own Lab; old motor assemblies retain the original fixture’s brush connections. Expand a notebook entry to see that exact trial’s settings, graph and evidence; its arrow reopens the activity at its latest saved trial. **Show older trials** goes beyond the initial 12 entries. An unsuccessful retry does not erase an earlier completion. Only an explicit save writes a trial. Optional Gemini hints and image explanations are outside all calculations and grading.
- To add a similar instrument, register its teaching data and model callbacks in `api/topic_catalog.py`, add its topic ID and catalog entry, and identify its actual component meshes and mount positions in `web/src/simulation/`. Routing, the four shared activity forms, validation and notebook presentation reuse that data. A new physical model or specialized Lab still needs its own implementation.

## Verification: all 30 experiences

Each cell below is a separate browser journey through the normal learner controls. The output values are saved readings from those journeys. **Result for every cell: pass.**

| Topic | Explore | Lab | Construct | What If? | Investigate |
| --- | --- | --- | --- | --- | --- |
| Pendulum | Picked the bearing in the separated 3D model; inspected all three explanations and identified the string | Dragged and released the bob; a 2 m string on the Moon gave a period over 6.9 s at the chosen angle | Placed bearing, string and bob; an open suspension failed; both joints passed and survived reload | At 15° on Earth, 0.50 → 2.00 m gave 1.425 → 2.849 s | 1.00 m effective length and 20.15 s for ten swings supported an overlong suspension rather than a heavier bob |
| DC motor | Picked the armature, turned the rotor, adjusted separation; gravity failed and electromagnetism passed | Open LED loop failed; closed loop at 5 V gave 9.09 mA. The dynamometer at 6.5 V and 11 mN·m gave 2,578.3 rpm and 0.55 A | Dragged the armature into its seat, placed the other parts; rejected a misaligned shaft and open brush circuit; connecting both leads enabled the powered test | Used the saved 6.5 V reference and 11 mN·m load; 12 V gave 5,204.4 rpm. Checked both predictions and the plot | A live continuity test was blocked; 0.00 A live and open continuity on isolated lead A supported the open-lead diagnosis |
| Solar panel | Picked the frame in 3D; read all three descriptions and identified the silicon cells | Dragged the tilt handle, aimed at the sun and pinned 100 W; full uniform shade gave 0 W | Placed frame, cells and junction; the disconnected panel failed; both links passed and survived reload | At fixed sun and temperature, 0 → 50% shade gave 100 → 50 W | 1,000 W/m² incident, 500 W/m² at the cells and 50 W output supported a uniform filter rather than overheated cells |
| Gear train | Picked the input wheel in 3D; inspected all wheels and identified the idler | Tapped the input to step a tooth, fitted the idler and selected 24 output teeth; measured +45 rpm and 1.00 N·m | Placed three wheels and linked the two neighbouring meshes; open train failed; connected train passed after reload | With no idler, 36 → 24 output teeth gave 30 → 45 rpm in magnitude | Counted 12:24 teeth and measured −45 rpm; diagnosed an undersized output wheel |
| Electric bulb | Picked the screw base in 3D; inspected all parts and identified the filament | Lifted the glass, paused the cold-start trace at 0 s and recorded 7.170 A at 6 V; tapping the rocker cut current to zero | Placed base, filament and glass; connected the filament to the base and sealed the glass; validated after reload | At equilibrium, 3 → 6 V gave 1.059 → 3.000 W | 3.00 V at the terminals and 1.06 W **after settling** supported undervoltage rather than a warm-up transient |
| Hydraulic lift | Picked the pump in 3D; inspected all parts and identified the pressure hose | Tapped the pump for 5.0 mm travel; insufficient effort held it there; tapped the release valve to return to 0.0 mm | Placed pump, hose and ram; an open path failed; both hose joints passed and survived reload | 50 → 100 N pump effort gave 500 → 1,000 N available ram force | A 12 cm² ram could supply only 300 N against 392.4 N of load; diagnosed an undersized ram |

### Regression checks

- **Notebook and progress:** one learner completed 5/5 for each topic. All **57 trials** (including unsuccessful attempts) were reachable across five notebook pages, with 30 distinct activity destinations. For each topic, expanding the earlier incorrect prediction showed its original prediction and graph. Dropping the response after the server committed a pendulum observation and resubmitting returned the same ID. Reopening a prediction restored the latest saved plot. Feedback, hints and Optimus did not add trials.
- **Existing records:** created a SQLite database with the actual `6baa6c9` application: all five original motor activities, five standalone Lab readings and a feedback report. Reopening it with the learning-path changes preserved all ten trials, their IDs, results and motor reference link. Original attempt and feedback retries were idempotent; each legacy instrument counted only toward its own Lab. A new topic observation saved alongside them without changing the trial schema.
- **Learner accounts:** after integration with upstream `4f71f75`, a guest saved a solar prediction and kept it when verifying an account. A second Chrome profile signed in from `#solar/what-if`, returned to that activity with its original graph, and saved a new result visible on the first device. Signing out reopened the second device’s separate guest notebook. The paginated notebook also checks the active learner profile when requesting older trials.
- **Original 3D appearance:** built `6baa6c9` separately and captured both versions’ WebGL canvases in the same Chrome renderer at 520 × 330. The five standalone Labs, motor cutaway and original LED bench were pixel-identical at matched settings. A separate frame comparison verified that keyboard orbit and zoom changed the view and reset restored it.
- **Workspace:** checked Start, Continue, Revisit and Resume destinations, original bench URLs, in-canvas gestures and separate motor Lab settings. All 30 routes were navigable at a 320 px viewport without horizontal overflow. A solar Feedback draft retained its original Explore context after opening Construct. Optimus explained silicon cells and linked from the solar bench to the gear investigation. Local hints worked with no API key.
- **Fixes verified in the UI:** the motor prediction label now targets its voltage slider; a recorded motor load carries into the voltage comparison; a motor build with an open brush lead fails validation. Topic predictions restore the learner’s prior choice on reload, and notebook rows distinguish the saved historical reading from the link to the latest activity.
- **Numerical, API and account tests:** `pytest -q` passed **91 tests** on the integrated fork: 79 workbench tests, 11 upstream account tests and one regression for topic predictions and older trials across devices. Coverage includes invalid and duplicate connections, unchanged variables, incorrect predictions, insufficient or incorrect diagnoses, learner isolation, retries and bench-specific hint context. One upstream Starlette TestClient deprecation warning remains.
- **Frontend:** `npm --prefix web run build` passed TypeScript and Vite. Vite reported its existing size warning for the lazy-loaded 3D scene chunk. The browser run used the compiled app, Chrome 158, Playwright Core 1.66 and WebGL 2 via SwiftShader.

**Coverage limits:** no requested activity remains incomplete. The diagnosis cases are fixed, reproducible teaching scenarios; the readings are simulations. Physical touch hardware, other browser engines, a live PostgreSQL server and a live Gemini service were outside this run.

### Reproducing the checks

Run `uv run --frozen pytest -q`, build with `npm --prefix web run build`, then start `uv run uvicorn api.main:app --host 127.0.0.1 --port 8174` from the repository root. Point `DATABASE_URL` at a scratch database for a repeatable browser run. With Chrome installed, the browser test can use a temporary dependency directory, for example in PowerShell:

```powershell
$qa = Join-Path $env:TEMP 'blackbox-browser-qa'
npm.cmd install --prefix $qa --no-save --no-package-lock playwright-core@1.66.0
$env:NODE_PATH = Join-Path $qa 'node_modules'
$env:BLACKBOX_URL = 'http://127.0.0.1:8174'
node tests/learning_paths.cjs
```

For a single path, append `motor`, `pendulum`, `solar`, `gears`, `bulb` or `hydraulics`. Each invocation opens a fresh browser profile. `CHROME_EXECUTABLE` can point to a nonstandard Chrome installation.
