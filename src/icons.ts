const paths: Record<string, string> = {
  general: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 10h8m-8 4h5"/>',
  home: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
  settings: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/><path d="m9.4 3-.5 2.1-2 .9-1.9-.9-2.1 3.6 1.7 1.4v2l-1.7 1.4L5 17.1l1.9-.9 2 .9.5 2.1h4.2l.5-2.1 2-.9 1.9.9 2.1-3.6-1.7-1.4v-2l1.7-1.4L18 5.1l-1.9.9-2-.9-.5-2.1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  water: '<path d="M12 3c-2 4-7 8.2-7 12a7 7 0 0 0 14 0c0-3.8-5-8-7-12z"/><path d="M8.5 15.5a3.5 3.5 0 0 0 3.5 3.5"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M9 2h6m-3 3V2m6 5 2-2m-8 4v4l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  save: '<path d="M4 3h13l4 4v14H3V3z"/><path d="M7 3v6h9V3M7 21v-8h10v8M13 5v2"/>',
  diary: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M8 3v18M11 8h6m-6 4h6"/>',
  habits: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m7 12 3 3 7-7"/>',
  edit: '<path d="m14 5 5 5M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11z"/>',
  play: '<path d="m8 5 11 7-11 7z"/>',
  pause: '<path d="M8 5v14m8-14v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',
  workout: '<path d="M7 8v8m10-8v8M4 10v4m16-4v4M7 12h10"/>',
  walk: '<circle cx="14" cy="4" r="2"/><path d="m12 8-3 5 4 2 2 6m-3-13 3 4 4 1M9 13l-3 7"/>',
  lunch: '<path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18m10 0V3c-4 3-4 9 0 10"/>',
  coffee: '<path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a2 2 0 0 1 0 4h-2M8 3v2m5-2v2"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  device: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
}

export function icon(name: string, size = 20): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.clock}</svg>`
}

export function bottle(filled: boolean): string {
  return `<svg viewBox="0 0 32 54" fill="none" aria-hidden="true"><path d="M12 3h8v8l5 7a6 6 0 0 1 1 3v25a5 5 0 0 1-5 5H11a5 5 0 0 1-5-5V21a6 6 0 0 1 1-3l5-7z" fill="${filled ? 'var(--water-fill)' : 'var(--bottle-empty)'}" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 7h8M7 29h18M7 40h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".75"/></svg>`
}

export const heroArt = `<svg class="hero-art" viewBox="0 0 360 200" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
  <defs><radialGradient id="sunGlow"><stop stop-color="var(--sun-core)"/><stop offset="1" stop-color="var(--sun-edge)"/></radialGradient></defs>
  <g stroke="white" stroke-opacity=".19"><circle cx="229" cy="104" r="48"/><circle cx="229" cy="104" r="66"/><circle cx="229" cy="104" r="84"/><circle cx="229" cy="104" r="102"/><circle cx="229" cy="104" r="120"/><circle cx="229" cy="104" r="138"/><circle cx="229" cy="104" r="156"/></g>
  <circle cx="229" cy="104" r="34" fill="url(#sunGlow)"/><circle cx="220" cy="94" r="12" fill="var(--sun-core)" fill-opacity=".35"/>
  <g stroke="var(--sun-core)" stroke-width="3" stroke-linecap="round"><path d="M229 60v-8m0 104v-8m44-44h8m-104 0h8m75-31 6-6m-74 74 6-6m62 0 6 6m-74-74 6 6"/></g>
  <g fill="var(--sun-core)"><path d="m114 42 2.5 6.5L123 51l-6.5 2.5L114 60l-2.5-6.5L105 51l6.5-2.5z"/><path d="m319 133 1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8z"/></g>
  <circle cx="145" cy="145" r="3" fill="white" fill-opacity=".7"/><circle cx="297" cy="35" r="3" fill="white" fill-opacity=".6"/>
</svg>`
