const mouse = '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M5 11h14M12 2v9"/>'
const icons = {
  pause: '<rect x="5" y="4" width="5" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1" fill="currentColor" stroke="none"/>',
  play: '<path d="M6 4v16l13-8z" fill="currentColor"/>',
  step: '<path d="M4 5v14l10-7zM19 5v14"/>',
  reset: '<path d="M3 4v6h6M4 9a8.5 8.5 0 1 1 .5 7"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5"/>',
  volume: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  camp: '<g stroke="none" shape-rendering="crispEdges"><path fill="#e8a359" d="M2 17h6v-2h8v2h6v3h-7v2H9v-2H2z"/><path fill="#ff6c31" d="M6 14V9h3V6h2V2h3v5h2v3h2v5h-2v2H8v-3z"/><path fill="#ffdd70" d="M10 16v-4h2V9h2v4h1v3z"/></g>',
  lava: '<g stroke="none" shape-rendering="crispEdges"><path fill="#a39bbb" d="M2 20v-4h3v-4h2V9h2V7h7v4h2v4h2v2h2v3z"/><path fill="#ff5e31" d="M8 7h9v5h-3v3h-3v4H8v-5h3v-4H8zM6 2h2v2H6zm6 1h2v2h-2zm5-2h2v3h-2z"/><path fill="#ffbd50" d="M10 7h4v3h-4z"/></g>',
  rain: '<g stroke="none" shape-rendering="crispEdges"><path fill="#83dbee" d="M2 11h3V9h3V7h3V5h3v2h3v2h3v2h2v2h-2v7H4v-7H2zm5 2v5h10v-5z"/><path fill="#b1ef54" d="M2 3h2v4H2zm5-2h2v3H7zm12 1h2v4h-2zM9 14h3v2h3v2H9z"/></g>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.8 2.8 0 1 1 4.6 2.2Q12 12.5 12 14m0 3h.01"/>',
  particles: '<path stroke="none" fill="currentColor" d="M3 5h5v5H3zm9-3h4v4h-4zm4 7h6v6h-6zM9 12h4v4H9zm-7 3h4v4H2zm10 3h5v4h-5z"/>',
  brush: '<path d="M9 13 19 3a2 2 0 0 1 3 3L12 16M9 13c-6-1-4 6-7 7 6 2 11 0 10-4z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  mouseLeft: mouse + '<path d="M12 3Q6 3 6 10h6z" fill="currentColor"/>',
  mouseRight: mouse + '<path d="M12 3q6 0 6 7h-6z" fill="currentColor"/>',
  wheel: '<rect x="5" y="2" width="14" height="20" rx="7"/><path stroke-width="3" d="M12 6v4"/>',
}

export function icon(name: keyof typeof icons) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
}

export function mountIcons() {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach(node => {
    node.innerHTML = icon(node.dataset.icon as keyof typeof icons)
  })
}
