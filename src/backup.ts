import { kinds } from './domain'
import type { AppState } from './domain'

export const maxBackupBytes = 5 * 1024 * 1024

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function number(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}
function name(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 100
}
function preset(value: unknown): boolean {
  return object(value) && name(value.name) && number(value.duration, 5, 720)
}
function kind(value: unknown): boolean {
  return value === 'general' || value === 'workout' || value === 'cardio'
}
function template(value: unknown): boolean {
  if (!object(value) || !object(value.presets) || !Array.isArray(value.blocks) || !Array.isArray(value.customPresets)) return false
  if (!kinds.every(key => preset((value.presets as Record<string, unknown>)[key]))) return false
  if (!value.customPresets.every(item => object(item) && preset(item) && name(item.id) && kind(item.kind))) return false
  return value.blocks.every(item => object(item) && preset(item) && name(item.id) && kind(item.kind)
    && number(item.start, 480, 1199) && item.start + (item.duration as number) <= 1200)
}
function clockSample(value: unknown): boolean {
  return object(value) && number(value.wallMs) && number(value.monoMs) && name(value.bootId)
}

export function parseBackup(text: string): AppState {
  const value: unknown = JSON.parse(text)
  if (!object(value) || value.version !== 1 || !object(value.templates)
    || !template(value.templates.blue) || !template(value.templates.red)
    || !object(value.days) || !name(value.meetingName) || !number(value.meetingMinutes, 5, 510)
    || !(value.movementMinutes === null || number(value.movementMinutes, 1, 720))
    || !(value.diary === undefined || typeof value.diary === 'string')) throw new Error('Invalid backup')
  for (const [date, day] of Object.entries(value.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !object(day) || !number(day.water, 0, 4)
      || typeof day.walk !== 'boolean' || typeof day.workout !== 'boolean' || !Array.isArray(day.work)
      || !day.work.every(work => object(work) && number(work.startedAt) && number(work.elapsedMs))) throw new Error('Invalid backup')
  }
  const timer = value.timer
  if (timer !== null && (!object(timer) || typeof timer.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(timer.date)
    || !number(timer.startedAt) || !number(timer.elapsedMs) || !(timer.anchor === null || clockSample(timer.anchor)))) throw new Error('Invalid backup')
  const state = value as unknown as AppState
  state.diary ??= ''
  // A restored stopwatch must not count time since the backup was made.
  if (state.timer) state.timer.anchor = null
  return state
}
