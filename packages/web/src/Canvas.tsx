import {
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

/** Where a picture lies in its frame: scale, then offset in pixels of the frame. */
export interface Transform {
  k: number;
  x: number;
  y: number;
}

/** The whole picture in the frame, never larger than its real size. */
export function fit(width: number, height: number, w: number, h: number): Transform {
  const k = Math.min(1, w / width, h / height);
  return { k, x: (w - width * k) / 2, y: (h - height * k) / 2 };
}

/**
 * How a picture starts: in its real size, made smaller only to fit. A picture that would shrink below
 * six tenths, where its text gets hard to read, keeps its real size and starts at its left edge, to be
 * moved (narrow screens, UI-11).
 */
export function start(width: number, height: number, w: number, h: number): Transform {
  if (Math.min(w / width, h / height) >= 0.6) return fit(width, height, w, h);
  return { k: 1, x: width > w ? 0 : (w - width) / 2, y: height > h ? 0 : (h - height) / 2 };
}

export interface CanvasHandle {
  zoom(factor: number): void;
  fit(): void;
}

interface Props {
  width: number;
  height: number;
  label: string;
  /** Id of the element that says how the picture is moved with the keyboard. */
  describedBy?: string;
  /** Called by a click on the empty ground. */
  onGround?: () => void;
  ref?: Ref<CanvasHandle>;
  children: ReactNode;
}

/** The frame of a view (UI-05): it zooms, moves and fits the picture inside. It draws nothing itself. */
export function Canvas({ width, height, label, describedBy, onGround, ref, children }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<[number, number]>();
  /** Set once the user zooms or moves; until then the picture starts as `start` says. */
  const [own, setOwn] = useState<Transform>();
  const view = own ?? (size && start(width, height, ...size));
  const latest = useRef({ view, size, width, height });
  latest.current = { view, size, width, height };
  const drag = useRef<{ x: number; y: number; moved: boolean }>(undefined);
  const dragged = useRef(false);

  const zoomAt = (factor: number, cx: number, cy: number) => {
    const { view: v } = latest.current;
    if (!v) return;
    const k = Math.min(4, Math.max(0.1, v.k * factor));
    setOwn({ k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k });
  };
  const move = (dx: number, dy: number) => {
    const { view: v } = latest.current;
    if (v) setOwn({ ...v, x: v.x + dx, y: v.y + dy });
  };
  const center = (factor: number) => {
    const { size: s } = latest.current;
    if (s) zoomAt(factor, s[0] / 2, s[1] / 2);
  };
  const fitAll = () => {
    const { size: s, width: w, height: h } = latest.current;
    if (s) setOwn(fit(w, h, ...s));
  };
  useImperativeHandle(ref, () => ({ zoom: center, fit: fitAll }));

  useLayoutEffect(() => {
    const element = svg.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize([entry.contentRect.width, entry.contentRect.height]),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The wheel zooms around the pointer. React listens passively, so the page would scroll: listen directly.
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      zoomAt(event.deltaY < 0 ? 1.1 : 1 / 1.1, event.clientX - box.left, event.clientY - box.top);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  });

  return (
    // biome-ignore lint/a11y/useSemanticElements: the picture is a group of its elements, which are the controls
    <svg
      ref={svg}
      className="canvas"
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keys that zoom and move need the focus on the picture
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button === 0) drag.current = { x: event.clientX, y: event.clientY, moved: false };
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (!d) return;
        const [dx, dy] = [event.clientX - d.x, event.clientY - d.y];
        // A small movement is still a click on what lies under the pointer.
        if (!d.moved && Math.hypot(dx, dy) < 4) return;
        if (!d.moved) event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, moved: true };
        move(dx, dy);
      }}
      onPointerUp={() => {
        dragged.current = drag.current?.moved ?? false;
        drag.current = undefined;
      }}
      onPointerCancel={() => {
        drag.current = undefined;
      }}
      onClickCapture={(event) => {
        if (dragged.current) event.stopPropagation();
        dragged.current = false;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onGround?.();
      }}
      onKeyDown={(event) => {
        const step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[
          event.key
        ];
        if (step) move(step[0], step[1]);
        else if (event.key === '+' || event.key === '=') center(1.25);
        else if (event.key === '-') center(0.8);
        else if (event.key === '0') fitAll();
        else return;
        event.preventDefault();
      }}
    >
      {view && <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>{children}</g>}
    </svg>
  );
}
