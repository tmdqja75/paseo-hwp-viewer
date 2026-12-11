export const gap = 8;
export const minZoom = 0.25;
export const maxZoom = 4;

export function scaleFor(viewport: number, widest: number, manual: number | null) {
  return manual ?? Math.max(1, viewport - 2 * gap) / widest;
}

export function stepZoom(scale: number, direction: 1 | -1) {
  const quarter = direction > 0 ? Math.floor(scale * 4) + 1 : Math.ceil(scale * 4) - 1;
  return Math.max(minZoom, Math.min(maxZoom, quarter / 4));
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
