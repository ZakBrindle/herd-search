import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MapView } from '../festivals/festivals';
import { moveView, type ViewLimits } from '../utils/mapView';

const SLIDE = 'width 0.35s ease, transform 0.35s ease';
/** Finger wobble allowed in a tap, in pixels. */
const TAP_SLOP = 8;

const placeLayer = (v: MapView) => ({ width: `${100 / v.size}%`, transform: `translate3d(${-100 * v.x}%, ${-100 * v.y}%, 0)` });

interface Options {
    view: MapView;
    onChange: (view: MapView) => void;
    minZoom: number;
    maxZoom: number;
    /** The map has the screen to itself: a plain mouse wheel zooms, and edges can be dragged inwards. */
    fullscreen?: boolean;
}

/**
 * Pinch to zoom and drag to move, for a map drawn in a "layer" inside a "frame".
 * The layer's parent must have the shape of the map; the frame is where gestures are picked up.
 * During a gesture the layer is moved directly and React only hears the result, because redrawing the app on every move is too slow.
 */
export function useMapGestures(options: Options) {
    const [frame, frameRef] = useState<HTMLElement | null>(null);
    const [layer, layerRef] = useState<HTMLElement | null>(null);
    const latest = useRef(options);
    useEffect(() => { latest.current = options; });
    /** True from the first drag or pinch until the next touch, so the end of a gesture is not taken for a tap. */
    const movedRef = useRef(false);

    const limits = (): ViewLimits => {
        const { minZoom, maxZoom, fullscreen } = latest.current, box = layer!.parentElement!.getBoundingClientRect(), area = frame!.getBoundingClientRect();
        const size = { width: area.width / box.width, height: area.height / box.height };
        return { minZoom: Math.min(minZoom, size.width, size.height), maxZoom, frame: size, loose: fullscreen };
    };

    useEffect(() => {
        if (!frame || !layer) return;
        const fingers = new Map<number, { x: number; y: number }>();
        let live: MapView | null = null;
        let start = { x: 0, y: 0 };
        // Zoom is worked out from where the pinch began. Fingers report one at a time, so adding up steps would drift at the zoom limits.
        let pinch: { spread: number; size: number } | null = null;
        let settle: ReturnType<typeof setTimeout> | undefined;

        const spot = (p: { x: number; y: number }) => {
            const box = layer.parentElement!.getBoundingClientRect();
            return { x: (p.x - box.left) / box.width, y: (p.y - box.top) / box.height };
        };
        const measure = () => {
            const all = [...fingers.values()], n = all.length;
            const middle = { x: all.reduce((s, p) => s + p.x, 0) / n, y: all.reduce((s, p) => s + p.y, 0) / n };
            return { middle, spread: n > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
        };
        const show = (view: MapView) => {
            live = view;
            layer.style.transition = 'none';
            Object.assign(layer.style, placeLayer(view));
        };
        const finish = () => {
            if (!live) return;
            latest.current.onChange(live);
            live = null;
            clearTimeout(settle);
            settle = setTimeout(() => { layer.style.transition = SLIDE; }, 60);
        };

        const down = (e: PointerEvent) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (fingers.size === 0) { movedRef.current = false; start = { x: e.clientX, y: e.clientY }; }
            if (fingers.size < 2) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            pinch = null;
        };
        const move = (e: PointerEvent) => {
            if (!fingers.has(e.pointerId)) return;
            if (!movedRef.current && fingers.size === 1 && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= TAP_SLOP) return;
            const before = measure();
            fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const after = measure();
            if (!movedRef.current) {
                movedRef.current = true;
                // Only now, so that a plain tap still reaches the marker or button under it
                fingers.forEach((_, id) => { try { frame.setPointerCapture(id); } catch { /* finger already lifted */ } });
            }
            const view = live ?? latest.current.view;
            if (!pinch && before.spread > 0) pinch = { spread: before.spread, size: view.size };
            const zoom = pinch && after.spread > 0 ? view.size * after.spread / (pinch.size * pinch.spread) : 1;
            show(moveView(view, spot(before.middle), spot(after.middle), zoom, limits()));
        };
        const up = (e: PointerEvent) => {
            if (!fingers.delete(e.pointerId)) return;
            pinch = null;
            if (fingers.size === 0) finish();
        };
        const click = (e: MouseEvent) => {
            if (!movedRef.current || e.detail === 0) return; // detail 0 is a click from the keyboard
            e.stopPropagation();
            e.preventDefault();
        };
        let wheelDone: ReturnType<typeof setTimeout> | undefined;
        const wheel = (e: WheelEvent) => {
            if (!e.ctrlKey && !latest.current.fullscreen) return; // a trackpad pinch arrives as ctrl + wheel
            e.preventDefault();
            const at = spot({ x: e.clientX, y: e.clientY });
            show(moveView(live ?? latest.current.view, at, at, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.003)), limits()));
            clearTimeout(wheelDone);
            wheelDone = setTimeout(() => { if (fingers.size === 0) finish(); }, 150);
        };
        /** Stops the browser from zooming the page instead. */
        const holdPage = (e: TouchEvent) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); };
        const stop = (e: Event) => e.preventDefault();

        frame.addEventListener('pointerdown', down);
        frame.addEventListener('pointermove', move);
        frame.addEventListener('pointerup', up);
        frame.addEventListener('pointercancel', up);
        window.addEventListener('pointerup', up);
        frame.addEventListener('click', click, true);
        frame.addEventListener('wheel', wheel, { passive: false });
        frame.addEventListener('touchstart', holdPage, { passive: false });
        frame.addEventListener('touchmove', holdPage, { passive: false });
        frame.addEventListener('gesturestart', stop); // Safari
        return () => {
            clearTimeout(settle);
            clearTimeout(wheelDone);
            frame.removeEventListener('pointerdown', down);
            frame.removeEventListener('pointermove', move);
            frame.removeEventListener('pointerup', up);
            frame.removeEventListener('pointercancel', up);
            window.removeEventListener('pointerup', up);
            frame.removeEventListener('click', click, true);
            frame.removeEventListener('wheel', wheel);
            frame.removeEventListener('touchstart', holdPage);
            frame.removeEventListener('touchmove', holdPage);
            frame.removeEventListener('gesturestart', stop);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- limits() only reads refs and these two elements
    }, [frame, layer]);

    /** Keeps the middle of the screen where it is. */
    const zoomBy = (factor: number) => {
        if (!frame || !layer) return;
        const middle = { x: 0.5, y: 0.5 };
        options.onChange(moveView(options.view, middle, middle, factor, limits()));
    };

    const layerStyle: CSSProperties = { position: 'absolute', top: 0, left: 0, transformOrigin: '0 0', transition: SLIDE, ...placeLayer(options.view) };
    return { frameRef, layerRef, layerStyle, movedRef, zoomBy };
}
