/**
 * Geometry of the photo viewer's zoom (PLAN.md §6.10). Offsets are measured from the centre of the
 * box and applied after the scale (`translate` then `scale` in a React Native transform), so a point
 * `p` of the photo, from the centre, is drawn at `p × scale + offset`. The functions are worklets:
 * they run on the UI thread during a gesture, and are plain functions anywhere else.
 */

export const MAX_ZOOM = 5;
export const DOUBLE_TAP_ZOOM = 2.5;
/** A swipe longer than this share of the width, or faster than SWIPE_VELOCITY, turns the page. */
export const SWIPE_SHARE = 0.25;
export const SWIPE_VELOCITY = 500;

/** Size of a photo shown whole inside a box (`resizeMode="contain"`). */
export function containSize(width: number, height: number, boxWidth: number, boxHeight: number): { width: number; height: number } {
  'worklet';
  if (width <= 0 || height <= 0) return { width: boxWidth, height: boxHeight };
  const fit = Math.min(boxWidth / width, boxHeight / height);
  return { width: width * fit, height: height * fit };
}

/**
 * Keeps one axis of the offset inside the photo: zoomed, its edge never leaves the edge of the box;
 * while it fits in the box on that axis, it stays centred.
 */
export function clampOffset(offset: number, fitted: number, box: number, scale: number): number {
  'worklet';
  const max = Math.max(0, (fitted * scale - box) / 2);
  return Math.min(max, Math.max(-max, offset));
}

/**
 * The offset that keeps under the fingers the point that was at `startFocal` (from the centre) when
 * the scale was `startScale` and the offset `startOffset`, now that the fingers are at `focal` and
 * the scale is `scale`: pinching zooms on what is between the fingers and follows them as they move.
 */
export function pinchOffset(startFocal: number, startOffset: number, startScale: number, focal: number, scale: number): number {
  'worklet';
  return focal - (startFocal - startOffset) * (scale / startScale);
}

/** The page a horizontal swipe ends on: the next or the previous one, never past the ends. */
export function pageAfterSwipe(page: number, count: number, translation: number, velocity: number, width: number): number {
  'worklet';
  let next = page;
  if (translation < -width * SWIPE_SHARE || velocity < -SWIPE_VELOCITY) next = page + 1;
  else if (translation > width * SWIPE_SHARE || velocity > SWIPE_VELOCITY) next = page - 1;
  return Math.max(0, Math.min(count - 1, next));
}

/**
 * The framing of the photo of a share image (1.6.0, PLAN.md §6.8): how far in it is zoomed (1 fills
 * the image, as `cover`) and where the part that does not fit is cut, from 0 to 1 on each axis (0 keeps
 * the left or top edge, 0,5 the middle).
 */
export interface PhotoFrame {
  x: number;
  y: number;
  zoom: number;
}

export const CENTERED: PhotoFrame = { x: 0.5, y: 0.5, zoom: 1 };
export const MAX_FRAME_ZOOM = 3;

const clamp01 = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

/** Where a photo is drawn to fill a box, zoomed and moved by its frame. */
export function coverRect(
  width: number,
  height: number,
  boxWidth: number,
  boxHeight: number,
  frame: PhotoFrame,
): { left: number; top: number; width: number; height: number } {
  'worklet';
  if (width <= 0 || height <= 0) return { left: 0, top: 0, width: boxWidth, height: boxHeight };
  const fill = Math.max(boxWidth / width, boxHeight / height) * frame.zoom;
  const w = width * fill;
  const h = height * fill;
  return { left: (boxWidth - w) * frame.x, top: (boxHeight - h) * frame.y, width: w, height: h };
}

/** The share of the cut where the photo's edge is at `position` (an axis without anything cut: the middle). */
function cutAt(position: number, cut: number): number {
  'worklet';
  return cut < -0.5 ? clamp01(position / cut) : 0.5;
}

/** The frame after dragging the photo by `dx`, `dy` (units of the box) from `start`: its edges never come inside. */
export function dragFrame(start: PhotoFrame, dx: number, dy: number, width: number, height: number, boxWidth: number, boxHeight: number): PhotoFrame {
  'worklet';
  const r = coverRect(width, height, boxWidth, boxHeight, start);
  return { zoom: start.zoom, x: cutAt(r.left + dx, boxWidth - r.width), y: cutAt(r.top + dy, boxHeight - r.height) };
}

/** The frame zoomed to `zoom` (1 to MAX_FRAME_ZOOM) around the middle of the box: what is there stays there. */
export function zoomFrame(start: PhotoFrame, zoom: number, width: number, height: number, boxWidth: number, boxHeight: number): PhotoFrame {
  'worklet';
  const next = Math.min(MAX_FRAME_ZOOM, Math.max(1, zoom));
  const before = coverRect(width, height, boxWidth, boxHeight, start);
  if (before.width <= 0 || before.height <= 0) return start;
  // The point of the photo in the middle of the box, as a share of the photo.
  const u = (boxWidth / 2 - before.left) / before.width;
  const v = (boxHeight / 2 - before.top) / before.height;
  const after = coverRect(width, height, boxWidth, boxHeight, { x: 0.5, y: 0.5, zoom: next });
  return {
    zoom: next,
    x: cutAt(boxWidth / 2 - u * after.width, boxWidth - after.width),
    y: cutAt(boxHeight / 2 - v * after.height, boxHeight - after.height),
  };
}
