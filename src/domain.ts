export type Week = 'blue' | 'red'
export type BlockKind = 'work' | 'workout' | 'walk' | 'lunch' | 'coffee'
export type ScheduleKind = 'workout' | 'cardio' | 'general'

export interface Preset { name: string; duration: number }
export interface CustomPreset extends Preset { id: string; kind: ScheduleKind }
export interface Block extends Preset { id: string; kind: ScheduleKind; start: number }
export interface Template { blocks: Block[]; presets: Record<BlockKind, Preset>; customPresets: CustomPreset[] }
export interface ClockSample { wallMs: number; monoMs: number; bootId: string }
export interface Timer {
  date: string
  startedAt: number
  elapsedMs: number
  anchor: ClockSample | null
}
export interface WorkRecord { startedAt: number; elapsedMs: number }
export interface DayRecord { water: number; walk: boolean; workout: boolean; work: WorkRecord[] }
export interface AppState {
  version: 1
  templates: Record<Week, Template>
  days: Record<string, DayRecord>
  meetingName: string
  meetingMinutes: number
  movementMinutes: number | null
  timer: Timer | null
}

export const kinds: BlockKind[] = ['work', 'workout', 'walk', 'lunch', 'coffee']
export const workTargetMs = 8 * 60 * 60 * 1000
export const dayStart = 8 * 60
export const dayEnd = 20 * 60
export const meetingStart = 11 * 60 + 30

export function scheduleKind(name: string, previous?: string): ScheduleKind {
  const normalized = name.trim().toLowerCase()
  if (previous === 'workout' || normalized === 'workout' || normalized === 'core workout') return 'workout'
  if (previous === 'cardio' || previous === 'walk' || normalized === 'walk' || normalized === 'walking') return 'cardio'
  return 'general'
}

function newTemplate(): Template {
  return {
    blocks: [],
    customPresets: [],
    presets: {
      work: { name: 'Work', duration: 60 },
      workout: { name: 'Core workout', duration: 30 },
      walk: { name: 'Walk', duration: 20 },
      lunch: { name: 'Lunch', duration: 60 },
      coffee: { name: 'Coffee', duration: 30 },
    },
  }
}

export function initialState(): AppState {
  return { version: 1, templates: { blue: newTemplate(), red: newTemplate() }, days: {}, meetingName: 'Team meeting', meetingMinutes: 30, movementMinutes: null, timer: null }
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function weekFor(date: Date): Week {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  const monday = day - ((date.getDay() + 6) % 7) * 86400000
  const weeks = Math.round((monday - Date.UTC(2026, 11, 14)) / (7 * 86400000))
  return ((weeks % 2) + 2) % 2 === 0 ? 'blue' : 'red'
}

export function isWorkday(date: Date): boolean { return date.getDay() >= 1 && date.getDay() <= 5 }
export function isWorkoutDay(date: Date): boolean { return [1, 3, 5].includes(date.getDay()) }
export function getDay(state: AppState, key: string): DayRecord {
  return state.days[key] ??= { water: 0, walk: false, workout: false, work: [] }
}
export function timeLabel(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
export function durationBetween(anchor: ClockSample, now: ClockSample): number {
  const delta = anchor.bootId === now.bootId ? now.monoMs - anchor.monoMs : now.wallMs - anchor.wallMs
  return Math.max(0, delta)
}
export function timerElapsed(timer: Timer | null, now: ClockSample): number {
  return timer ? timer.elapsedMs + (timer.anchor ? durationBetween(timer.anchor, now) : 0) : 0
}
export function formatDuration(ms: number): string {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}
export function fits(template: Template, start: number, duration: number, meetingMinutes: number, except?: string): boolean {
  const end = start + duration
  if (start < dayStart || end > dayEnd || duration <= 0) return false
  if (start < meetingStart + meetingMinutes && end > meetingStart) return false
  return !template.blocks.some(block => block.id !== except && start < block.start + block.duration && end > block.start)
}
