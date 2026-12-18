import './style.css'
import { dateKey, dayEnd, dayStart, fits, formatDuration, getDay, initialState, isWorkoutDay, isWorkday, kinds, meetingStart, timeLabel, timerElapsed, weekFor, workTargetMs } from './domain'
import type { AppState, Block, BlockKind, ClockSample, Preset, Week } from './domain'
import { bottle, heroArt, icon } from './icons'
import { clock, exportState, loadState, requestPersistentStorage, saveState } from './storage'

const root = document.querySelector<HTMLDivElement>('#app')!
let state: AppState = initialState()
let sample: ClockSample = { wallMs: Date.now(), monoMs: performance.now(), bootId: '' }
let sampleAt = performance.now()
let page: 'home' | 'settings' = 'home'
let editing = false
let selectedKind: BlockKind | null = null
let selectedBlock: string | null = null
let notice = ''
let saveQueue: Promise<void> = Promise.resolve()
let actionQueue: Promise<void> = Promise.resolve()
let lastDate = dateKey(new Date())

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function now(): ClockSample {
  return { wallMs: Date.now(), monoMs: sample.monoMs + performance.now() - sampleAt, bootId: sample.bootId }
}

async function refreshClock(): Promise<ClockSample> {
  sample = await clock()
  sampleAt = performance.now()
  return sample
}

function persist(): void {
  const snapshot = structuredClone(state)
  saveQueue = saveQueue.then(() => saveState(snapshot)).catch(() => {
    notice = 'Could not save to this device. Your current changes are still open here.'
    showNotice()
  })
}

function showNotice(): void {
  const box = document.querySelector<HTMLElement>('#notice')
  if (box) {
    box.textContent = notice
    box.hidden = !notice
  }
}

function tell(message: string): void {
  notice = message
  showNotice()
}

function today(): Date { return new Date() }
function currentWeek(): Week { return weekFor(today()) }
function currentTemplate() { return state.templates[currentWeek()] }

function shell(content: string): string {
  return `<div class="layout" data-theme="${currentWeek()}">
    <aside class="sidebar">
      <a class="brand" href="#home" data-action="home" aria-label="JANDay home">
        <span class="brand-mark"><span>J</span><i></i></span>
        <span class="brand-copy"><strong>JANDay</strong><small>Personal workspace</small></span>
      </a>
      <div class="nav-label">WORKSPACE</div>
      <nav class="navigation" aria-label="Main navigation">
        <button class="nav-item ${page === 'home' ? 'active' : ''}" data-action="home" ${page === 'home' ? 'aria-current="page"' : ''}>${icon('home')}<span>Home</span></button>
        <button class="nav-item ${page === 'settings' ? 'active' : ''}" data-action="settings" ${page === 'settings' ? 'aria-current="page"' : ''}>${icon('settings')}<span>Settings</span></button>
      </nav>
      <div class="sidebar-footer"><span class="device-icon">${icon('device', 19)}</span><span><strong>Local workspace</strong><small>Private to this device</small></span></div>
    </aside>
    <div class="workspace">
      <header class="workspace-bar"><span>${page === 'home' ? 'Home' : 'Settings'}</span><span class="local-status"><i></i> Local data</span></header>
      <main class="content">${content}<div id="notice" class="notice" role="status" ${notice ? '' : 'hidden'}>${escape(notice)}</div></main>
    </div>
  </div>`
}

function hero(): string {
  const date = today()
  const label = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(date)
  return `<section class="hero">
    <div class="hero-copy">
      <div class="week-badge"><span class="week-dot"></span>${currentWeek().toUpperCase()} WEEK</div>
      <h1>Your day, in focus.</h1>
      <p>${escape(label)} <span class="hero-separator">·</span> Daily overview</p>
    </div>${heroArt}
  </section>`
}

function percent(minutes: number): string { return `${((minutes - dayStart) / (dayEnd - dayStart) * 100).toFixed(5)}%` }
function height(minutes: number): string { return `${(minutes / (dayEnd - dayStart) * 100).toFixed(5)}%` }

function editPanel(): string {
  if (!editing) return ''
  const template = currentTemplate()
  const block = template.blocks.find(item => item.id === selectedBlock)
  const preset = block ?? (selectedKind ? template.presets[selectedKind] : null)
  return `<div class="edit-panel">
    <p class="edit-hint">Choose a block, then tap a time slot. Tap a scheduled block to move or remove it.</p>
    <div class="palette">${kinds.map(kind => `<button class="palette-item ${selectedKind === kind && !block ? 'chosen' : ''}" data-action="choose" data-kind="${kind}">${icon(kind, 16)}${escape(template.presets[kind].name)}</button>`).join('')}</div>
    ${preset ? `<form id="block-form" class="block-form">
      <label>Name <input name="name" maxlength="40" required value="${escape(preset.name)}"></label>
      <label>Minutes <input name="duration" type="number" min="5" max="720" step="5" required value="${preset.duration}"></label>
      <button class="small-button" type="submit">Save details</button>
    </form>` : ''}
  </div>`
}

function nextActivity(): string {
  const date = today()
  const minute = date.getHours() * 60 + date.getMinutes()
  const entries = currentTemplate().blocks.map(block => ({ name: block.name, start: block.start }))
  if (isWorkday(date)) entries.push({ name: state.meetingName, start: meetingStart })
  const next = entries.filter(item => item.start > minute).sort((a, b) => a.start - b.start)[0]
  return next ? `<span class="next-label">Next up</span><strong>${escape(next.name)}</strong><time>${timeLabel(next.start)}</time>` : ''
}

function schedule(): string {
  const date = today()
  const template = currentTemplate()
  const slots = Array.from({ length: 24 }, (_, i) => {
    const start = dayStart + i * 30
    const hour = i % 2 === 0
    const label = hour ? `<span class="time-label">${timeLabel(start)}</span>` : ''
    const content = editing
      ? `<button class="slot-button" data-action="slot" data-start="${start}" aria-label="Place block at ${timeLabel(start)}"></button>`
      : ''
    return `<div class="time-slot ${hour ? 'hour' : 'half'}" style="top:${percent(start)}">${label}${content}</div>`
  }).join('')
  const blocks = template.blocks.map(block => `<button class="schedule-block kind-${block.kind} ${selectedBlock === block.id && editing ? 'selected' : ''}" style="top:${percent(block.start)};height:${height(block.duration)}" data-action="block" data-id="${escape(block.id)}" ${editing ? '' : 'disabled'}>
    ${icon(block.kind, 15)}<strong>${escape(block.name)}</strong><span>${timeLabel(block.start)}</span>
  </button>`).join('')
  const meeting = isWorkday(date) ? `<div class="schedule-block meeting" style="top:${percent(meetingStart)};height:${height(state.meetingMinutes)}">
    ${icon('people', 15)}<strong>${escape(state.meetingName)}</strong><span>11:30</span>
  </div>` : ''
  return `<section class="card schedule-card" aria-labelledby="schedule-title">
    <div class="card-heading">
      <span class="heading-icon schedule-icon">${icon('calendar')}</span>
      <div class="heading-copy"><h2 id="schedule-title">Day schedule</h2><p>08:00 – 20:00</p></div>
      <button class="outline-button" data-action="edit">${icon(editing ? 'check' : 'edit', 16)}${editing ? 'Done' : 'Edit'}</button>
    </div>
    ${editPanel()}
    <div class="next-up" id="next-up">${nextActivity()}</div>
    <div class="timeline-scroll"><div class="timeline">
      ${slots}<div class="timeline-end"><span class="time-label">20:00</span></div>
      ${blocks}${meeting}
    </div></div>
  </section>`
}

function waterCard(): string {
  const water = getDay(state, dateKey(today())).water
  return `<section class="card water-card" aria-labelledby="water-title">
    <div class="card-heading"><span class="heading-icon water-icon">${icon('water')}</span>
      <div class="heading-copy"><h2 id="water-title">Water</h2><p>Daily hydration</p></div>
      <div class="water-total"><strong>${(water * 0.5).toFixed(1)}</strong><span> / 2 L</span></div>
    </div>
    <div class="bottles">${[0, 1, 2, 3].map(i => `<button class="bottle ${i < water ? 'filled' : ''}" data-action="water" data-index="${i}" aria-label="${i < water ? 'Remove' : 'Log'} water bottle ${i + 1}" aria-pressed="${i < water}">${bottle(i < water)}<span>500 ml</span></button>`).join('')}</div>
    <p class="card-footnote">Tap a bottle to log 500 ml</p>
  </section>`
}

function timerValues() {
  const key = state.timer?.date ?? dateKey(today())
  const records = state.days[key]?.work ?? []
  const total = records.reduce((sum, item) => sum + item.elapsedMs, 0) + timerElapsed(state.timer, now())
  const remaining = Math.max(0, workTargetMs - total)
  return { key, total, remaining, progress: Math.min(100, total / workTargetMs * 100) }
}

function finishLabel(remaining: number): string {
  if (!state.timer?.anchor) return state.timer ? 'Resume to estimate' : 'Start to estimate'
  if (remaining === 0) return 'Target reached'
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(Date.now() + remaining))
}

function timerCard(): string {
  const { key, total, remaining, progress } = timerValues()
  const running = !!state.timer?.anchor
  return `<section class="card timer-card" aria-labelledby="timer-title">
    <div class="card-heading"><span class="heading-icon timer-icon">${icon('timer')}</span>
      <div class="heading-copy"><h2 id="timer-title">Work timer</h2><p>${key === dateKey(today()) ? '8 hour daily target' : `Session from ${escape(key)}`}</p></div>
      <span class="state-pill ${running ? 'running' : ''}">${running ? 'Running' : state.timer ? 'Paused' : 'Ready'}</span>
    </div>
    <div class="timer-display" id="timer-display">${formatDuration(total)}</div>
    <div class="progress-track" role="progressbar" aria-label="Daily work target" aria-valuenow="${Math.round(progress)}" aria-valuemin="0" aria-valuemax="100"><span id="timer-progress" style="width:${progress}%"></span></div>
    <div class="timer-meta"><span>Remaining <strong id="timer-remaining">${formatDuration(remaining)}</strong></span><span>Est. finish <strong id="timer-finish">${finishLabel(remaining)}</strong></span></div>
    <div class="timer-actions">${!state.timer
      ? `<button class="primary-button" data-action="start">${icon('play', 16)} Start work</button>`
      : `<button class="primary-button" data-action="${running ? 'pause' : 'resume'}">${icon(running ? 'pause' : 'play', 16)} ${running ? 'Pause' : 'Resume'}</button><button class="outline-button" data-action="finish">${icon('stop', 16)} Finish</button>`}</div>
    <p class="card-footnote">Pause for lunch, workouts, and breaks.</p>
  </section>`
}

function habitsCard(): string {
  const day = getDay(state, dateKey(today()))
  const habit = (kind: 'walk' | 'workout', title: string, subtitle: string, done: boolean) =>
    `<button class="habit-row ${done ? 'done' : ''}" data-action="habit" data-kind="${kind}" aria-pressed="${done}">
      <span class="habit-icon">${icon(kind, 19)}</span><span class="habit-copy"><strong>${title}</strong><small>${subtitle}</small></span><span class="habit-check">${done ? icon('check', 16) : ''}</span>
    </button>`
  return `<section class="card habits-card" aria-labelledby="habits-title">
    <div class="card-heading"><span class="heading-icon habits-icon">${icon('habits')}</span>
      <div class="heading-copy"><h2 id="habits-title">Daily habits</h2><p>Mark as completed</p></div></div>
    <div class="habit-list">${habit('walk', 'Walking', '20 minutes', day.walk)}
    ${isWorkoutDay(today()) ? habit('workout', 'Core workout', 'Monday, Wednesday, Friday', day.workout) : ''}</div>
  </section>`
}

function settings(): string {
  return `<section class="settings-header"><h1>Settings</h1><p>Manage your local workspace preferences.</p></section>
    <section class="card settings-card">
      <div class="card-heading"><span class="heading-icon schedule-icon">${icon('calendar')}</span><div class="heading-copy"><h2>Schedule & reminders</h2><p>Preferences for your daily plan</p></div></div>
      <form id="settings-form" class="settings-form">
        <label>Team meeting name <input name="meetingName" maxlength="40" required value="${escape(state.meetingName)}"></label>
        <label>Team meeting duration <span>Minutes, starting at 11:30 on workdays</span><input name="meeting" type="number" min="5" max="510" step="5" required value="${state.meetingMinutes}"></label>
        <label>Movement reminder interval <span>Minutes within scheduled Work blocks</span><input name="movement" type="number" min="1" max="720" placeholder="Not set" value="${state.movementMinutes ?? ''}"></label>
        <button class="primary-button" type="submit">Save settings</button>
      </form>
      <p class="settings-note">Reminder delivery will be available with the Android alarm integration.</p>
    </section>
    <section class="card settings-card"><div class="card-heading"><span class="heading-icon habits-icon">${icon('download')}</span>
      <div class="heading-copy"><h2>Export data</h2><p>Save a local JSON copy of your workspace.</p></div></div>
      <button class="outline-button" data-action="export">${icon('download', 16)} Export JSON</button>
    </section>`
}

function render(): void {
  const scrollTop = document.querySelector<HTMLElement>('.timeline-scroll')?.scrollTop ?? 0
  root.innerHTML = shell(page === 'home'
    ? `${hero()}<div class="section-title"><h2>Daily overview</h2><span>Today</span></div><div class="dashboard-grid">${schedule()}<div class="side-cards">${waterCard()}${timerCard()}${habitsCard()}</div></div>`
    : settings())
  const timeline = document.querySelector<HTMLElement>('.timeline-scroll')
  if (timeline) timeline.scrollTop = scrollTop
}

function updateTimerDisplay(): void {
  const { total, remaining, progress } = timerValues()
  const set = (id: string, value: string) => { const node = document.getElementById(id); if (node) node.textContent = value }
  set('timer-display', formatDuration(total))
  set('timer-remaining', formatDuration(remaining))
  set('timer-finish', finishLabel(remaining))
  const bar = document.getElementById('timer-progress')
  if (bar) {
    bar.style.width = `${progress}%`
    bar.parentElement?.setAttribute('aria-valuenow', String(Math.round(progress)))
  }
  const next = document.getElementById('next-up')
  if (next) {
    const markup = nextActivity()
    if (next.innerHTML !== markup) next.innerHTML = markup
  }
}

function selectSlot(start: number): void {
  const template = currentTemplate()
  const block = template.blocks.find(item => item.id === selectedBlock)
  const preset = block ?? (selectedKind ? template.presets[selectedKind] : null)
  if (!preset) return tell('Choose an activity block first.')
  if (!fits(template, start, preset.duration, state.meetingMinutes, block?.id)) {
    return tell('That block would overlap another block or extend beyond the day.')
  }
  if (block) block.start = start
  else if (selectedKind) {
    const item: Block = { ...preset, kind: selectedKind, start, id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}` }
    template.blocks.push(item)
  }
  selectedKind = null
  selectedBlock = null
  notice = ''
  persist()
}

async function handleAction(action: string, element: HTMLElement): Promise<void> {
  if (action === 'home' || action === 'settings') {
    page = action
    editing = false
    selectedBlock = null
    selectedKind = null
    notice = ''
  } else if (action === 'edit') {
    editing = !editing
    selectedBlock = null
    selectedKind = null
    notice = ''
  } else if (action === 'choose') {
    selectedKind = element.dataset.kind as BlockKind
    selectedBlock = null
    notice = ''
  } else if (action === 'block' && editing) {
    const id = element.dataset.id!
    if (selectedBlock === id) {
      currentTemplate().blocks = currentTemplate().blocks.filter(block => block.id !== id)
      selectedBlock = null
      persist()
    } else {
      selectedBlock = id
    }
    selectedKind = null
    notice = ''
  } else if (action === 'slot' && editing) {
    selectSlot(Number(element.dataset.start))
  } else if (action === 'water') {
    const day = getDay(state, dateKey(today()))
    const index = Number(element.dataset.index)
    day.water = index < day.water ? index : index + 1
    persist()
  } else if (action === 'habit') {
    const day = getDay(state, dateKey(today()))
    const kind = element.dataset.kind as 'walk' | 'workout'
    day[kind] = !day[kind]
    persist()
  } else if (['start', 'pause', 'resume', 'finish'].includes(action)) {
    const stamp = await refreshClock()
    if (action === 'start' && !state.timer) {
      state.timer = { date: dateKey(new Date(stamp.wallMs)), startedAt: stamp.wallMs, elapsedMs: 0, anchor: stamp }
    } else if (action === 'pause' && state.timer?.anchor) {
      state.timer.elapsedMs = timerElapsed(state.timer, stamp)
      state.timer.anchor = null
    } else if (action === 'resume' && state.timer && !state.timer.anchor) {
      state.timer.anchor = stamp
    } else if (action === 'finish' && state.timer) {
      getDay(state, state.timer.date).work.push({ startedAt: state.timer.startedAt, elapsedMs: timerElapsed(state.timer, stamp) })
      state.timer = null
    }
    persist()
  } else if (action === 'export') {
    const saved = await exportState(state)
    tell(saved ? 'JSON export saved.' : 'Export cancelled.')
    return
  }
  render()
}

function queueAction(task: () => Promise<void>): void {
  actionQueue = actionQueue.then(task).catch(() => { tell('The action could not be completed. Please try again.') })
}

root.addEventListener('click', event => {
  const element = (event.target as Element).closest<HTMLElement>('[data-action]')
  if (!element) return
  event.preventDefault()
  queueAction(() => handleAction(element.dataset.action!, element))
})

root.addEventListener('submit', event => {
  const form = event.target as HTMLFormElement
  event.preventDefault()
  const data = new FormData(form)
  if (form.id === 'block-form') {
    const name = String(data.get('name') ?? '').trim()
    const duration = Number(data.get('duration'))
    if (!name || !Number.isInteger(duration) || duration < 5) return tell('Enter a name and valid duration.')
    const template = currentTemplate()
    const block = template.blocks.find(item => item.id === selectedBlock)
    if (block && !fits(template, block.start, duration, state.meetingMinutes, block.id)) return tell('That duration overlaps another block or extends beyond the day.')
    const preset: Preset | null = block ?? (selectedKind ? template.presets[selectedKind] : null)
    if (preset) { preset.name = name; preset.duration = duration; notice = ''; persist(); render() }
  } else if (form.id === 'settings-form') {
    const meetingName = String(data.get('meetingName') ?? '').trim()
    const meeting = Number(data.get('meeting'))
    const movement = String(data.get('movement') ?? '') === '' ? null : Number(data.get('movement'))
    if (!meetingName || !Number.isInteger(meeting) || meeting < 5 || meeting > 510 || (movement !== null && (!Number.isInteger(movement) || movement < 1))) return tell('Enter valid settings.')
    const conflict = Object.values(state.templates).some(template => template.blocks.some(block => block.start < meetingStart + meeting && block.start + block.duration > meetingStart))
    if (conflict) return tell('Meeting duration would overlap a scheduled block.')
    state.meetingName = meetingName
    state.meetingMinutes = meeting
    state.movementMinutes = movement
    notice = 'Settings saved.'
    persist()
    render()
  }
})

async function initialize(): Promise<void> {
  try {
    state = await loadState() ?? initialState()
    await refreshClock()
    requestPersistentStorage()
    render()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        queueAction(async () => {
          await refreshClock()
          updateTimerDisplay()
        })
      }
    })
    setInterval(() => {
      const key = dateKey(today())
      if (key !== lastDate) { lastDate = key; editing = false; selectedBlock = null; selectedKind = null; render() }
      updateTimerDisplay()
    }, 1000)
    setInterval(() => {
      if (!state.timer?.anchor) return
      queueAction(async () => {
        if (!state.timer?.anchor) return
        const stamp = await refreshClock()
        state.timer.elapsedMs = timerElapsed(state.timer, stamp)
        state.timer.anchor = stamp
        persist()
      })
    }, 15000)
  } catch {
    root.innerHTML = '<main class="startup-error"><h1>Local data unavailable</h1><p>JANDay could not open its local storage. Existing data has not been replaced.</p><button class="primary-button" onclick="location.reload()">Try again</button></main>'
  }
}

void initialize()
