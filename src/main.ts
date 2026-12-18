import './style.css'
import { dateKey, dayEnd, dayStart, fits, formatDuration, getDay, initialState, isWorkday, kinds, meetingStart, scheduleKind, timeLabel, timerElapsed, weekFor, workTargetMs } from './domain'
import type { AppState, Block, BlockKind, ClockSample, Preset, ScheduleKind, Week } from './domain'
import { bottle, heroArt, icon } from './icons'
import { clearState, clock, exportState, isNative, loadState, readNativeBackup, requestPersistentStorage, saveState } from './storage'
import { maxBackupBytes, parseBackup } from './backup'
import { markTestIds, testableMarkup } from './testIds'

const root = document.querySelector<HTMLDivElement>('#app')!
let state: AppState = initialState()
let sample: ClockSample = { wallMs: Date.now(), monoMs: performance.now(), bootId: '' }
let sampleAt = performance.now()
let page: 'home' | 'settings' = 'home'
let editing = false
let selectedPreset: string | null = null
let selectedBlock: string | null = null
let lastBlockTap: { id: string; at: number } | null = null
let blockPointer: { id: string; pointerId: number; x: number; y: number } | null = null
let suppressClickUntil = 0
let selectedMeeting = false
let settingsWeek: Week = weekFor(new Date())
let notice = ''
let noticeUntil = 0
let noticeTimer: number | undefined
let saveQueue: Promise<void> = Promise.resolve()
let actionQueue: Promise<void> = Promise.resolve()
let lastDate = dateKey(new Date())
let replacing = false

function escape(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours ? `${hours}h` : '', rest ? `${rest}m` : ''].filter(Boolean).join(' ')
}

function durationField(minutes?: number, max = 720): string {
  return `<div class="duration-field"><span>Duration</span>
    <input type="hidden" name="duration" value="${minutes ?? ''}">
    <button type="button" class="outline-button duration-trigger" data-duration-picker data-max="${max}">${minutes ? durationLabel(minutes) : 'Choose duration'}</button>
  </div>`
}

function openDurationPicker(trigger: HTMLButtonElement): void {
  const input = trigger.closest('form')?.querySelector<HTMLInputElement>('input[name="duration"]')
  const layout = document.querySelector('.layout')
  if (!input || !layout) return
  const max = Number(trigger.dataset.max)
  const current = Number(input.value)
  const choices = [15, 30, 45, 60, 90, 120, 150, 180, 210, 240, 270, 300].filter(value => value <= max)
  const dialog = document.createElement('dialog')
  dialog.className = 'duration-dialog'
  dialog.setAttribute('data-testid', 'duration-dialog')
  dialog.setAttribute('aria-labelledby', 'duration-title')
  dialog.innerHTML = `<h2 id="duration-title">Choose duration</h2>
    <div class="duration-options">${choices.map(value => `<button type="button" data-minutes="${value}" aria-pressed="${value === current}">${durationLabel(value)}</button>`).join('')}</div>
    <div class="duration-custom"><label>Custom minutes <input type="number" min="5" max="${max}" step="5" value="${current || ''}" inputmode="numeric"></label>
      <button type="button" class="outline-button" data-custom-duration>Use custom</button></div>
    <p class="duration-error" role="status"></p>
    <button type="button" class="outline-button" data-close-duration>Cancel</button>`
  markTestIds(dialog, 'duration-dialog')
  layout.append(dialog)
  const apply = (minutes: number) => {
    input.value = String(minutes)
    input.setAttribute('value', String(minutes))
    trigger.textContent = durationLabel(minutes)
    dialog.close()
  }
  dialog.addEventListener('click', event => {
    event.stopPropagation()
    const target = event.target as HTMLElement
    const choice = target.closest<HTMLElement>('[data-minutes]')
    if (choice) return apply(Number(choice.dataset.minutes))
    if (target.closest('[data-close-duration]')) return dialog.close()
    if (target.closest('[data-custom-duration]')) {
      const custom = dialog.querySelector<HTMLInputElement>('.duration-custom input')!
      const value = Number(custom.value)
      if (!Number.isInteger(value) || value < 5 || value > max || value % 5 !== 0) {
        dialog.querySelector<HTMLElement>('.duration-error')!.textContent = `Enter 5–${max} minutes in 5-minute steps.`
        return
      }
      apply(value)
    }
  })
  dialog.addEventListener('close', () => { dialog.remove(); trigger.focus({ preventScroll: true }) }, { once: true })
  dialog.showModal()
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
    tell('Could not save to this device. Your current changes are still open here.')
  })
}

function showNotice(): void {
  const box = document.querySelector<HTMLElement>('#notice')
  if (box) {
    const message = box.querySelector<HTMLElement>('.notice-message')!
    const countdown = box.querySelector<HTMLElement>('.notice-countdown')!
    if (message.textContent !== notice) message.textContent = notice
    const remaining = `${noticeSeconds()}s`
    if (countdown.textContent !== remaining) countdown.textContent = remaining
    box.hidden = !notice
  }
}

function noticeSeconds(): number {
  return Math.max(0, Math.ceil((noticeUntil - performance.now()) / 1000))
}

function tell(message: string): void {
  window.clearInterval(noticeTimer)
  noticeTimer = undefined
  notice = message
  noticeUntil = message ? performance.now() + 5000 : 0
  showNotice()
  if (!message) return
  noticeTimer = window.setInterval(() => {
    if (noticeSeconds() === 0) {
      window.clearInterval(noticeTimer)
      noticeTimer = undefined
      notice = ''
      noticeUntil = 0
    }
    showNotice()
  }, 200)
}

function today(): Date { return new Date() }
function currentWeek(): Week { return weekFor(today()) }
function currentTemplate() { return state.templates[currentWeek()] }

function availablePreset(id: string): { preset: Preset; kind: ScheduleKind } | undefined {
  const template = currentTemplate()
  if (kinds.includes(id as BlockKind)) {
    const kind = id as BlockKind
    return { preset: template.presets[kind], kind: scheduleKind(template.presets[kind].name, kind) }
  }
  const preset = template.customPresets.find(item => item.id === id)
  return preset ? { preset, kind: preset.kind } : undefined
}

function shell(content: string): string {
  return `<div class="layout" data-theme="${currentWeek()}">
    <div class="workspace">
      <header class="workspace-bar">
        <a class="brand" href="#home" data-action="home" aria-label="JANDay home" ${page === 'home' ? 'aria-current="page"' : ''}>
          <span class="brand-mark"><span>J</span><i></i></span>
          <span class="brand-copy"><strong>JANDay</strong><small>Personal workspace</small></span>
        </a>
        <span class="local-status"><i></i> Local data</span>
        <button class="nav-item ${page === 'settings' ? 'active' : ''}" data-action="settings" ${page === 'settings' ? 'aria-current="page"' : ''}>${icon('settings')}<span>Settings</span></button>
      </header>
      <main class="content">${content}<div id="notice" class="notice" role="status" ${notice ? '' : 'hidden'}><span class="notice-message">${escape(notice)}</span><span class="notice-countdown" aria-hidden="true">${noticeSeconds()}s</span></div></main>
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
  const preset = selectedMeeting ? { name: state.meetingName, duration: state.meetingMinutes } : block ?? (selectedPreset ? availablePreset(selectedPreset)?.preset : null)
  const palette = [
    ...kinds.map(kind => ({ id: kind, kind, name: template.presets[kind].name })),
    ...template.customPresets,
  ]
  return `<div class="edit-panel">
    <p class="edit-hint">Add: tap a template block, then a time slot. Move: tap a scheduled block, then a time slot. Remove: double-tap a scheduled block, or tap it and then the top section. Tap the meeting to edit its details.</p>
    <div class="palette ${block ? 'return-target' : ''}" ${block ? 'data-action="return-block"' : ''}>${palette.map(item => `<button class="palette-item ${selectedPreset === item.id && !block ? 'chosen' : ''}" data-action="choose" data-id="${escape(item.id)}">${icon('general', 16)}${escape(item.name)}</button>`).join('')}</div>
    <form id="${selectedMeeting ? 'meeting-form' : 'block-form'}" class="block-form ${preset ? '' : 'is-placeholder'}" ${preset ? '' : 'inert aria-hidden="true"'}>
      <label>Name <input name="name" maxlength="40" required value="${escape(preset?.name ?? '')}"></label>
      ${durationField(preset?.duration, selectedMeeting ? 510 : 720)}
      <button class="small-button" type="submit" data-testid="${selectedMeeting ? 'element-meeting-form-button-small-button' : 'element-block-form-button-small-button'}" aria-label="Save details" title="Save details">${icon('save', 18)}</button>
    </form>
  </div>`
}

function nextActivity(): string {
  const date = today()
  const minute = date.getHours() * 60 + date.getMinutes()
  const entries = currentTemplate().blocks.map(block => ({ name: block.name, start: block.start }))
  if (isWorkday(date)) entries.push({ name: state.meetingName, start: meetingStart })
  const next = entries.filter(item => item.start > minute).sort((a, b) => a.start - b.start)[0]
  return next ? testableMarkup(`<span class="next-label">Next up</span><strong>${escape(next.name)}</strong><time>${timeLabel(next.start)}</time>`, 'schedule-next') : ''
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
  const blocks = template.blocks.map(block => `<button class="schedule-block ${selectedBlock === block.id && editing ? 'selected' : ''}" style="top:${percent(block.start)};height:${height(block.duration)}" data-action="block" data-id="${escape(block.id)}" ${editing ? '' : 'disabled'}>
    ${icon('general', 15)}<strong>${escape(block.name)}</strong><span>${timeLabel(block.start)}</span>
  </button>`).join('')
  const meeting = isWorkday(date) ? `<button class="schedule-block meeting ${selectedMeeting && editing ? 'selected' : ''}" style="top:${percent(meetingStart)};height:${height(state.meetingMinutes)}" data-action="meeting" ${editing ? '' : 'disabled'}>
    ${icon('people', 15)}<strong>${escape(state.meetingName)}</strong><span>11:30</span>
  </button>` : ''
  return testableMarkup(`<section class="card schedule-card ${editing ? 'is-editing' : ''}" aria-labelledby="schedule-title">
    <div class="card-heading">
      <span class="heading-icon schedule-icon">${icon('calendar')}</span>
      <div class="heading-copy"><h2 id="schedule-title">Day schedule</h2><p>08:00 – 20:00</p></div>
      <button class="outline-button" data-action="edit">${icon(editing ? 'check' : 'edit', 16)}${editing ? 'Done' : 'Edit'}</button>
    </div>
    <div class="edit-panel-host">${editPanel()}</div>
    <div class="next-up" id="next-up">${nextActivity()}</div>
    <div class="timeline-scroll" tabindex="-1"><div class="timeline">
      ${slots}<div class="timeline-end"><span class="time-label">20:00</span></div>
      ${blocks}${meeting}
    </div></div>
  </section>`, 'schedule')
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

function diaryCard(): string {
  return `<section class="card diary-card" aria-labelledby="diary-title">
    <div class="card-heading"><span class="heading-icon timer-icon">${icon('diary')}</span>
      <div class="heading-copy"><h2 id="diary-title">Dear Diary</h2><p>Saved automatically on this device</p></div>
    </div>
    <label class="diary-label" for="diary-note">Your note</label>
    <textarea id="diary-note" rows="5" placeholder="Write a note…"></textarea>
  </section>`
}

function sizeDiaryText(diary: HTMLTextAreaElement): void {
  const density = Math.max(0, Math.min(1, (diary.value.length - 80) / 520))
  diary.style.setProperty('--diary-font-size', `${24 - 8 * density}px`)
}

function customPresetList(): string {
  const presets = state.templates[settingsWeek].customPresets
  return presets.length ? `<div class="custom-list">${presets.map(item => `<div class="custom-row">
    <span class="habit-icon">${icon('general', 18)}</span><span class="habit-copy"><strong>${escape(item.name)}</strong><small>${item.duration} min</small></span>
    <button class="outline-button" data-action="remove-preset" data-id="${escape(item.id)}">Remove</button>
  </div>`).join('')}</div>` : '<p class="settings-note">No custom blocks in this template yet.</p>'
}

function settings(): string {
  return `<section class="settings-header"><h1>Settings</h1><p>Manage your local workspace preferences.</p></section>
    <section class="card settings-card">
      <div class="card-heading"><span class="heading-icon schedule-icon">${icon('calendar')}</span><div class="heading-copy"><h2>Time blocks</h2><p>Create blocks to place on the daily schedule</p></div></div>
      <form id="create-block-form" class="settings-form">
        <label>Week template <select name="week" id="settings-week">
          <option value="blue" ${settingsWeek === 'blue' ? 'selected' : ''}>Blue week</option>
          <option value="red" ${settingsWeek === 'red' ? 'selected' : ''}>Red week</option>
        </select></label>
        <label>Block name <input name="name" maxlength="40" required placeholder="e.g. Deep work"></label>
        ${durationField()}
        <button class="primary-button" type="submit">${icon('plus', 16)} Add block</button>
      </form>
      <div id="custom-presets">${testableMarkup(customPresetList(), 'settings-presets')}</div>
    </section>
    <section class="card settings-card">
      <div class="card-heading"><span class="heading-icon timer-icon">${icon('clock')}</span><div class="heading-copy"><h2>Movement reminders</h2><p>Reminders within scheduled Work blocks</p></div></div>
      <form id="movement-form" class="settings-form">
        <label>Movement reminder interval <span>Minutes within scheduled Work blocks</span><input name="movement" type="number" min="1" max="720" placeholder="Not set" value="${state.movementMinutes ?? ''}"></label>
        <button class="primary-button" type="submit">Save settings</button>
      </form>
      <p class="settings-note">Reminder delivery will be available with the Android alarm integration.</p>
    </section>
    <section class="card settings-card"><div class="card-heading"><span class="heading-icon habits-icon">${icon('download')}</span>
      <div class="heading-copy"><h2>Local data</h2><p>Export, restore, or clear this device's workspace.</p></div></div>
      <div class="data-actions">
        <button class="outline-button" data-action="export">${icon('download', 16)} Export JSON</button>
        <button class="outline-button" data-action="import">Import JSON</button>
        <button class="outline-button" data-action="reset">Reset data</button>
      </div>
      <input id="backup-file" type="file" accept=".json,application/json" hidden>
    </section>`
}

async function replaceLocalData(next: AppState | null): Promise<void> {
  replacing = true
  try {
    await saveQueue
    if (next) await saveState(next)
    else await clearState()
    state = next ?? initialState()
    editing = false
    selectedBlock = selectedPreset = null
    selectedMeeting = false
    settingsWeek = currentWeek()
    tell(next ? 'Backup imported. Any restored stopwatch is paused.' : 'Local data cleared.')
    render()
  } finally {
    replacing = false
  }
}

async function importBackup(text: string): Promise<void> {
  let next: AppState
  try { next = parseBackup(text) } catch {
    tell('This file is not a valid JANDay backup. No data was changed.')
    return
  }
  if (window.confirm('Import this backup? It will replace all local data. Any running stopwatch in the backup will be paused.')) {
    await replaceLocalData(next)
  }
}

function render(): void {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', currentWeek() === 'red' ? '#1a121a' : '#101722')
  const scrollTop = document.querySelector<HTMLElement>('.timeline-scroll')?.scrollTop ?? 0
  root.innerHTML = testableMarkup(shell(page === 'home'
    ? `${hero()}<div class="section-title"><h2>Daily overview</h2><span>Today</span></div><div class="dashboard-grid">${schedule()}<div class="side-cards">${waterCard()}${isWorkday(today()) ? timerCard() : ''}${diaryCard()}</div></div>`
    : settings()), 'app')
  const timeline = document.querySelector<HTMLElement>('.timeline-scroll')
  if (timeline) timeline.scrollTop = scrollTop
  const diary = document.querySelector<HTMLTextAreaElement>('#diary-note')
  if (diary) {
    diary.value = state.diary
    sizeDiaryText(diary)
  }
}

function anchorTimelineToNow(): void {
  const scroller = document.querySelector<HTMLElement>('.timeline-scroll')
  const timeline = scroller?.querySelector<HTMLElement>('.timeline')
  if (!scroller || !timeline) return
  const date = new Date()
  const minute = date.getHours() * 60 + date.getMinutes()
  const slotStart = Math.max(dayStart, Math.min(dayEnd - 30, dayStart + Math.floor((minute - dayStart) / 30) * 30))
  const timelineBounds = timeline.getBoundingClientRect()
  const scrollerBounds = scroller.getBoundingClientRect()
  const slotCenter = (slotStart - dayStart + 15) / (dayEnd - dayStart) * timelineBounds.height
  scroller.scrollTop += timelineBounds.top - scrollerBounds.top + slotCenter - scroller.clientHeight / 2
}

function syncAttributes(current: Element, next: Element): void {
  for (const attribute of Array.from(current.attributes)) {
    if (!next.hasAttribute(attribute.name)) current.removeAttribute(attribute.name)
  }
  for (const attribute of Array.from(next.attributes)) {
    if (current.getAttribute(attribute.name) !== attribute.value) current.setAttribute(attribute.name, attribute.value)
  }
}

function syncKeyedButtons(parent: HTMLElement, nextParent: HTMLElement, selector: string, key: (element: HTMLElement) => string): void {
  const existing = new Map(Array.from(parent.querySelectorAll<HTMLElement>(selector)).map(element => [key(element), element]))
  const nextButtons = Array.from(nextParent.querySelectorAll<HTMLElement>(selector))
  const wanted = new Set(nextButtons.map(key))
  for (const [id, element] of existing) {
    if (!wanted.has(id)) element.remove()
  }
  for (const next of nextButtons) {
    const current = existing.get(key(next))
    if (current) {
      syncAttributes(current, next)
      if (current.innerHTML !== next.innerHTML) current.innerHTML = next.innerHTML
    } else {
      parent.append(next)
    }
  }
}

function renderSchedule(): void {
  const card = document.querySelector<HTMLElement>('.schedule-card')
  const scroller = card?.querySelector<HTMLElement>('.timeline-scroll')
  if (!card || !scroller) { render(); return }

  const fragment = document.createElement('template')
  fragment.innerHTML = schedule()
  const nextCard = fragment.content.querySelector<HTMLElement>('.schedule-card')!
  const nextScroller = nextCard.querySelector<HTMLElement>('.timeline-scroll')!
  const scrollTop = scroller.scrollTop
  const wasEditing = card.classList.contains('is-editing')
  card.classList.toggle('is-editing', editing)
  const heading = card.querySelector<HTMLElement>('.card-heading button')!
  const nextHeading = nextCard.querySelector<HTMLElement>('.card-heading button')!
  if (heading.innerHTML !== nextHeading.innerHTML) heading.innerHTML = nextHeading.innerHTML
  const host = card.querySelector<HTMLElement>('.edit-panel-host')!
  const nextHost = nextCard.querySelector<HTMLElement>('.edit-panel-host')!
  if (wasEditing !== editing) {
    host.innerHTML = nextHost.innerHTML
  } else if (editing) {
    const palette = host.querySelector<HTMLElement>('.palette')!
    const nextPalette = nextHost.querySelector<HTMLElement>('.palette')!
    syncAttributes(palette, nextPalette)
    syncKeyedButtons(palette, nextPalette, '.palette-item', element => element.dataset.id!)
    const form = host.querySelector<HTMLFormElement>('.block-form')!
    const nextForm = nextHost.querySelector<HTMLFormElement>('.block-form')!
    syncAttributes(form, nextForm)
    for (const input of Array.from(form.querySelectorAll<HTMLInputElement>('input'))) {
      const nextInput = nextForm.elements.namedItem(input.name) as HTMLInputElement
      if (input.getAttribute('value') !== nextInput.getAttribute('value')) {
        input.setAttribute('value', nextInput.value)
        input.value = nextInput.value
      }
    }
    const durationTrigger = form.querySelector<HTMLButtonElement>('[data-duration-picker]')!
    const nextDurationTrigger = nextForm.querySelector<HTMLButtonElement>('[data-duration-picker]')!
    syncAttributes(durationTrigger, nextDurationTrigger)
    if (durationTrigger.textContent !== nextDurationTrigger.textContent) durationTrigger.textContent = nextDurationTrigger.textContent
    const saveButton = form.querySelector<HTMLButtonElement>('button[type="submit"]')!
    const nextSaveButton = nextForm.querySelector<HTMLButtonElement>('button[type="submit"]')!
    syncAttributes(saveButton, nextSaveButton)
    if (saveButton.innerHTML !== nextSaveButton.innerHTML) saveButton.innerHTML = nextSaveButton.innerHTML
  }
  const nextUp = card.querySelector<HTMLElement>('.next-up')!
  const nextUpContent = nextCard.querySelector<HTMLElement>('.next-up')!.innerHTML
  if (nextUp.innerHTML !== nextUpContent) nextUp.innerHTML = nextUpContent

  const timeline = scroller.querySelector<HTMLElement>('.timeline')!
  const nextTimeline = nextScroller.querySelector<HTMLElement>('.timeline')!
  const slots = Array.from(timeline.querySelectorAll<HTMLElement>('.time-slot'))
  const nextSlots = Array.from(nextTimeline.querySelectorAll<HTMLElement>('.time-slot'))
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].innerHTML !== nextSlots[i].innerHTML) slots[i].innerHTML = nextSlots[i].innerHTML
  }
  syncKeyedButtons(timeline, nextTimeline, '.schedule-block', element => element.dataset.action === 'meeting' ? 'meeting' : 'block:' + element.dataset.id)
  if (scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop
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
  const available = selectedPreset ? availablePreset(selectedPreset) : undefined
  const preset = block ?? available?.preset
  if (!preset) return tell('Choose an activity block first.')
  if (!fits(template, start, preset.duration, state.meetingMinutes, block?.id)) {
    return tell('That block would overlap another block or extend beyond the day.')
  }
  if (block) block.start = start
  else if (available) {
    const item: Block = { name: preset.name, duration: preset.duration, kind: available.kind, start, id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}` }
    template.blocks.push(item)
  }
  selectedPreset = null
  selectedBlock = null
  selectedMeeting = false
  notice = ''
  persist()
}

function returnSelectedBlock(): void {
  const template = currentTemplate()
  const block = template.blocks.find(item => item.id === selectedBlock)
  if (!block) return
  const exists = kinds.some(kind => {
    const preset = template.presets[kind]
    return preset.name === block.name && preset.duration === block.duration && scheduleKind(preset.name, kind) === block.kind
  }) || template.customPresets.some(preset =>
    preset.name === block.name && preset.duration === block.duration && preset.kind === block.kind)
  if (!exists) template.customPresets.push({
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    name: block.name, duration: block.duration, kind: block.kind,
  })
  template.blocks = template.blocks.filter(item => item.id !== block.id)
  selectedBlock = selectedPreset = null
  selectedMeeting = false
  notice = ''
  persist()
}

async function handleAction(action: string, element: HTMLElement): Promise<void> {
  if (action !== 'block') lastBlockTap = null
  if (action === 'home' || action === 'settings') {
    page = action
    if (action === 'settings') settingsWeek = currentWeek()
    editing = false
    selectedBlock = null
    selectedPreset = null
    selectedMeeting = false
    notice = ''
  } else if (action === 'edit') {
    editing = !editing
    selectedBlock = null
    selectedPreset = null
    selectedMeeting = false
    notice = ''
  } else if (action === 'choose') {
    if (selectedBlock) {
      returnSelectedBlock()
      renderSchedule()
      return
    }
    selectedPreset = element.dataset.id ?? null
    selectedBlock = null
    selectedMeeting = false
    notice = ''
  } else if (action === 'block' && editing) {
    const id = element.dataset.id!
    selectedBlock = id
    selectedPreset = null
    selectedMeeting = false
    notice = ''
  } else if (action === 'meeting' && editing) {
    selectedMeeting = !selectedMeeting
    selectedBlock = null
    selectedPreset = null
    notice = ''
  } else if (action === 'return-block' && editing) {
    returnSelectedBlock()
  } else if (action === 'remove-preset') {
    const template = state.templates[settingsWeek]
    template.customPresets = template.customPresets.filter(item => item.id !== element.dataset.id)
    persist()
    notice = ''
  } else if (action === 'slot' && editing) {
    selectSlot(Number(element.dataset.start))
  } else if (action === 'water') {
    const day = getDay(state, dateKey(today()))
    const index = Number(element.dataset.index)
    day.water = index < day.water ? index : index + 1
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
  } else if (action === 'import') {
    if (isNative()) {
      const backup = await readNativeBackup()
      if (backup !== undefined) await importBackup(backup)
    }
    return
  } else if (action === 'reset') {
    if (window.confirm('Clear all local JANDay data on this device? This cannot be undone.')) {
      await replaceLocalData(null)
    }
    return
  }
  if (['edit', 'choose', 'block', 'meeting', 'slot', 'return-block'].includes(action)) renderSchedule()
  else render()
  if (action === 'home') anchorTimelineToNow()
}

function queueAction(task: () => Promise<void>): void {
  actionQueue = actionQueue.then(task).catch(() => { tell('The action could not be completed. Please try again.') })
}

root.addEventListener('pointerdown', event => {
  suppressClickUntil = 0
  const block = (event.target as Element).closest<HTMLElement>('[data-action="block"]')
  blockPointer = editing && block?.dataset.id && event.isPrimary
    ? { id: block.dataset.id, pointerId: event.pointerId, x: event.clientX, y: event.clientY }
    : null
  if (!blockPointer) lastBlockTap = null
})

root.addEventListener('pointercancel', () => {
  blockPointer = null
  lastBlockTap = null
})

root.addEventListener('pointerup', event => {
  const pointer = blockPointer
  blockPointer = null
  if (!pointer || pointer.pointerId !== event.pointerId || Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 12) {
    lastBlockTap = null
    return
  }
  const at = performance.now()
  if (lastBlockTap?.id === pointer.id && at - lastBlockTap.at <= 500) {
    lastBlockTap = null
    suppressClickUntil = at + 500
    queueAction(async () => {
      if (!editing || !currentTemplate().blocks.some(block => block.id === pointer.id)) return
      selectedBlock = pointer.id
      returnSelectedBlock()
      renderSchedule()
    })
  } else {
    lastBlockTap = { id: pointer.id, at }
  }
})

root.addEventListener('click', event => {
  if (replacing) return
  if (suppressClickUntil > performance.now() && event.detail !== 0) {
    event.preventDefault()
    event.stopImmediatePropagation()
    suppressClickUntil = 0
    return
  }
  const target = event.target as Element
  const durationTrigger = target.closest<HTMLButtonElement>('[data-duration-picker]')
  if (durationTrigger) {
    event.preventDefault()
    openDurationPicker(durationTrigger)
    return
  }
  if (editing && selectedBlock && target.closest('.edit-panel') && !target.closest('form')) {
    event.preventDefault()
    queueAction(async () => { returnSelectedBlock(); renderSchedule() })
    return
  }
  const element = target.closest<HTMLElement>('[data-action]')
  if (!element) return
  event.preventDefault()
  if (element.dataset.action === 'import' && !isNative()) {
    document.querySelector<HTMLInputElement>('#backup-file')?.click()
    return
  }
  queueAction(() => handleAction(element.dataset.action!, element))
})

root.addEventListener('input', event => {
  if (replacing) return
  if (event.target instanceof HTMLTextAreaElement && event.target.id === 'diary-note') {
    state.diary = event.target.value
    sizeDiaryText(event.target)
    persist()
  }
})

root.addEventListener('change', event => {
  if (replacing) return
  if (event.target instanceof HTMLInputElement && event.target.id === 'backup-file') {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > maxBackupBytes) return tell('Backup exceeds the 5 MB limit.')
    queueAction(async () => importBackup(await file.text()))
    return
  }
  const target = event.target as HTMLSelectElement
  if (target.id === 'settings-week' && (target.value === 'blue' || target.value === 'red')) {
    settingsWeek = target.value
    const list = document.getElementById('custom-presets')
    if (list) list.innerHTML = testableMarkup(customPresetList(), 'settings-presets')
  }
})

root.addEventListener('submit', event => {
  if (replacing) { event.preventDefault(); return }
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
    const preset: Preset | null = block ?? (selectedPreset ? availablePreset(selectedPreset)?.preset ?? null : null)
    if (preset) {
      preset.name = name
      preset.duration = duration
      const typed = block ?? template.customPresets.find(item => item.id === selectedPreset)
      if (typed) typed.kind = scheduleKind(name, typed.kind)
      notice = ''
      persist()
      renderSchedule()
    }
  } else if (form.id === 'meeting-form') {
    const meeting = Number(data.get('duration'))
    const name = String(data.get('name') ?? '').trim()
    if (!name || !Number.isInteger(meeting) || meeting < 5 || meeting > 510) return tell('Enter a valid meeting name and duration.')
    const conflict = Object.values(state.templates).some(template => template.blocks.some(block => block.start < meetingStart + meeting && block.start + block.duration > meetingStart))
    if (conflict) return tell('Meeting duration would overlap a scheduled block.')
    state.meetingName = name
    state.meetingMinutes = meeting
    selectedMeeting = false
    notice = ''
    persist()
    renderSchedule()
  } else if (form.id === 'create-block-form') {
    const name = String(data.get('name') ?? '').trim()
    const duration = Number(data.get('duration'))
    const week = data.get('week')
    if (!name || !Number.isInteger(duration) || duration < 5 || duration > 720 || (week !== 'blue' && week !== 'red')) return tell('Enter a valid block name and duration.')
    settingsWeek = week
    state.templates[week].customPresets.push({ id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, name, duration, kind: scheduleKind(name) })
    tell('Time block added to the template.')
    persist()
    render()
  } else if (form.id === 'movement-form') {
    const movement = String(data.get('movement') ?? '') === '' ? null : Number(data.get('movement'))
    if (movement !== null && (!Number.isInteger(movement) || movement < 1 || movement > 720)) return tell('Enter a valid reminder interval.')
    state.movementMinutes = movement
    tell('Movement reminder interval saved.')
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
    anchorTimelineToNow()
    window.addEventListener('pageshow', event => {
      if (event.persisted && page === 'home') anchorTimelineToNow()
    })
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
      if (key !== lastDate) { lastDate = key; editing = false; selectedBlock = null; selectedPreset = null; selectedMeeting = false; render() }
      updateTimerDisplay()
    }, 1000)
    setInterval(() => {
      if (replacing || !state.timer?.anchor) return
      queueAction(async () => {
        if (!state.timer?.anchor) return
        const stamp = await refreshClock()
        state.timer.elapsedMs = timerElapsed(state.timer, stamp)
        state.timer.anchor = stamp
        persist()
      })
    }, 15000)
  } catch {
    root.innerHTML = testableMarkup('<main class="startup-error"><h1>Local data unavailable</h1><p>JANDay could not open its local storage. Existing data has not been replaced.</p><button class="primary-button" onclick="location.reload()">Try again</button></main>', 'app')
  }
}

void initialize()
