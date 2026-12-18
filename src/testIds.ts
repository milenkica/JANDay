const namedSections: Record<string, string> = {
  'schedule-card': 'day-schedule',
  'timeline-scroll': 'schedule-timeline',
  'edit-panel': 'schedule-edit-panel',
  palette: 'template-palette',
  'water-card': 'water-card',
  'timer-card': 'work-timer',
  'duration-options': 'duration-options',
}

function preferredId(element: Element): string | null {
  const tag = element.tagName.toLowerCase()
  for (const [className, id] of Object.entries(namedSections)) {
    if (element.classList.contains(className)) return id
  }
  const action = element.getAttribute('data-action')
  if (action === 'home') return tag === 'a' ? 'brand-home' : 'nav-home'
  if (action === 'settings') return 'nav-settings'
  if (action === 'slot') return `schedule-slot-${element.getAttribute('data-start')}`
  if (action === 'block') return `scheduled-block-${element.getAttribute('data-id')}`
  if (action === 'choose') return `template-block-${element.getAttribute('data-id')}`
  if (action === 'water') return `water-bottle-${element.getAttribute('data-index')}`
  if (action === 'remove-preset') return `remove-preset-${element.getAttribute('data-id')}`
  if (action) return `action-${action}`
  if (element.hasAttribute('data-duration-picker')) return `duration-${element.closest('form')?.id ?? 'picker'}`
  if (element.hasAttribute('data-minutes')) return `duration-option-${element.getAttribute('data-minutes')}`
  if (element.hasAttribute('data-custom-duration')) return 'duration-use-custom'
  if (element.hasAttribute('data-close-duration')) return 'duration-cancel'
  const name = element.getAttribute('name')
  const form = element.closest('form')
  if (name && form?.id) return `${form.id}-${name}`
  if (element.id) return `element-${element.id}`
  return null
}

export function markTestIds(parent: ParentNode, scope: string): void {
  const counts = new Map<string, number>()
  for (const child of Array.from(parent.children)) {
    const tag = child.tagName.toLowerCase()
    const firstClass = child.getAttribute('class')?.trim().split(/\s+/)[0]
    const key = preferredId(child) ?? `${tag}${firstClass ? `-${firstClass}` : ''}`
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    const id = child.getAttribute('data-testid') ?? `${scope}-${key}${count > 1 ? `-${count}` : ''}`
    // Interactive elements have short IDs that stay stable across layout changes.
    if (!child.hasAttribute('data-testid')) {
      child.setAttribute('data-testid', preferredId(child) && count === 1 ? key : id)
    }
    markTestIds(child, child.getAttribute('data-testid')!)
  }
}

export function testableMarkup(html: string, scope: string): string {
  const template = document.createElement('template')
  template.innerHTML = html
  markTestIds(template.content, scope)
  return template.innerHTML
}
