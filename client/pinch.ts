import { pinchFactor } from "./geometry";

// This plugin typechecks without the DOM library. Declare only what this module uses.
interface PinchEvent {
  ctrlKey?: boolean;
  deltaY?: number;
  deltaMode?: number;
  scale?: number;
  clientX: number;
  clientY: number;
  preventDefault(): void;
}
type Listener = (event: PinchEvent) => void;
export interface PinchTarget {
  addEventListener(type: string, listener: Listener, options: { passive: boolean }): void;
  removeEventListener(type: string, listener: Listener): void;
  getBoundingClientRect(): { left: number; top: number };
}

/**
 * Calls `zoom` with a scale factor and the cursor position inside `node`.
 * Chromium (Paseo desktop on macOS and Windows, Chrome, Edge) and Firefox report a trackpad
 * pinch and Ctrl+wheel as a wheel event with ctrlKey. Safari reports a pinch as gesture events.
 */
export function listenForPinch(node: PinchTarget, zoom: (factor: number, x: number, y: number) => void) {
  let lastScale = 1;
  const at = (e: PinchEvent, factor: number) => {
    const box = node.getBoundingClientRect();
    zoom(factor, e.clientX - box.left, e.clientY - box.top);
  };
  const listeners: Record<string, Listener> = {
    wheel: e => {
      if (!e.ctrlKey) return;
      // Stop the browser zooming the whole app instead.
      e.preventDefault();
      at(e, pinchFactor(e.deltaY ?? 0, e.deltaMode ?? 0));
    },
    gesturestart: e => {
      e.preventDefault();
      lastScale = 1;
    },
    gesturechange: e => {
      e.preventDefault();
      const scale = e.scale ?? 1;
      at(e, scale / lastScale);
      lastScale = scale;
    },
  };
  for (const [type, listener] of Object.entries(listeners)) node.addEventListener(type, listener, { passive: false });
  return () => {
    for (const [type, listener] of Object.entries(listeners)) node.removeEventListener(type, listener);
  };
}
