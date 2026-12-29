// The sums behind pinching and dragging a map. No React or DOM here, so tests can load it directly.
import type { MapView } from '../festivals/festivals.ts';

type Spot = { x: number; y: number };

export interface ViewLimits {
    minZoom: number;
    maxZoom: number;
    /** Size of the screen area relative to the map at 100%. 1 x 1 on the page; taller in full screen on a phone. */
    frame: { width: number; height: number };
    /** Lets an edge of the map be dragged as far as the middle of the screen, clear of the buttons round the outside. */
    loose?: boolean;
}

const between = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** Keeps the zoom in range and the map in the frame. A side that is smaller than the frame is centred in it. */
export const fitView = (view: MapView, { minZoom, maxZoom, frame, loose }: ViewLimits): MapView => {
    const size = between(view.size, 1 / maxZoom, 1 / minZoom);
    const place = (start: number, share: number) => {
        const half = share * size / 2, middle = start + view.size / 2;
        if (loose && !(half >= 0.5 && size >= 1)) return between(middle, 0, 1) - size / 2;
        return (half >= 0.5 ? 0.5 : between(middle, half, 1 - half)) - size / 2;
    };
    return { name: '', x: place(view.x, frame.width), y: place(view.y, frame.height), size };
};

/**
 * Moves and zooms so that the bit of map that was under `from` ends up under `to`.
 * Both are positions on screen, as shares of the map's box at 100% zoom.
 */
export const moveView = (view: MapView, from: Spot, to: Spot, zoomBy: number, limits: ViewLimits): MapView => {
    const size = between(view.size / zoomBy, 1 / limits.maxZoom, 1 / limits.minZoom);
    return fitView({ name: '', x: view.x + from.x * view.size - to.x * size, y: view.y + from.y * view.size - to.y * size, size }, limits);
};
