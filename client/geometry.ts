export const gap = 8;
export const minZoom = 0.25;
export const maxZoom = 4;

export function scaleFor(viewport: number, widest: number, manual: number | null) {
  return manual ?? Math.max(1, viewport - 2 * gap) / widest;
}

export function stepZoom(scale: number, direction: 1 | -1) {
  const quarter = direction > 0 ? Math.floor(scale * 4) + 1 : Math.ceil(scale * 4) - 1;
  return clampZoom(quarter / 4);
}

export function pageInput(input: string, count: number) {
  const value = Number(input.trim());
  return /^\d+$/.test(input.trim()) && value >= 1 && value <= count ? value : null;
}

export function pageOffsets(pages: readonly {height: number}[], scale: number) {
  let y = 0;
  return pages.map(page => {
    const top = y;
    y += page.height * scale + gap;
    return top;
  });
}

export function pageAt(tops: number[], y: number) {
  let low = 0;
  let high = tops.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (tops[mid] <= y) low = mid + 1;
    else high = mid;
  }
  return Math.max(1, low);
}

/** The scroll offset that keeps the same spot of the same page in view after a scale change. */
export function keepPosition(y: number, before: number[], after: number[], ratio: number) {
  const page = pageAt(before, y) - 1;
  return after[page] + (y - before[page]) * ratio;
}

export function clampZoom(scale: number) {
  return Math.max(minZoom, Math.min(maxZoom, scale));
}

/** Scale factor for one wheel event: trackpad pinch sends small deltas, a mouse notch is capped. */
export function pinchFactor(deltaY: number, deltaMode: number) {
  const pixels = deltaY * (deltaMode === 1 ? 16 : 1);
  return Math.exp(-Math.max(-25, Math.min(25, pixels)) * 0.01);
}

interface Layout { tops: number[]; scale: number }

/** Scroll offsets that keep the document point under `anchor` (viewport coordinates) in place. */
export function scrollAfterZoom(scroll: { x: number; y: number }, anchor: { x: number; y: number },
  viewport: number, widest: number, before: Layout, after: Layout) {
  const left = (scale: number) => (Math.max(viewport, widest * scale + 2 * gap) - widest * scale) / 2;
  const across = (scroll.x + anchor.x - left(before.scale)) / before.scale;
  return {
    x: Math.max(0, left(after.scale) + across * after.scale - anchor.x),
    y: Math.max(0, keepPosition(scroll.y + anchor.y, before.tops, after.tops, after.scale / before.scale) - anchor.y),
  };
}
