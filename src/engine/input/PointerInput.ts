import type { InputSample, PointerInputHandler, WheelSample } from "./types";

const LINE_HEIGHT_PX = 16;

/**
 * Captures Pointer Events (mouse, touch, stylus) from an element and converts
 * them to normalized samples. Knows nothing about documents or rendering.
 */
export class PointerInput {
  private element: SVGSVGElement | null = null;
  private handler: PointerInputHandler | null = null;
  private activePointerId: number | null = null;
  private panPointerId: number | null = null;
  private lastPan = { x: 0, y: 0 };
  /** Fingers on the surface. A second one turns the gesture into pan and zoom. */
  private touches = new Map<number, { x: number; y: number }>();
  private pinching = false;

  attach(element: SVGSVGElement, handler: PointerInputHandler): void {
    this.detach();
    this.element = element;
    this.handler = handler;
    element.addEventListener("pointerdown", this.handlePointerDown);
    element.addEventListener("pointermove", this.handlePointerMove);
    element.addEventListener("pointerup", this.handlePointerUp);
    element.addEventListener("pointercancel", this.handlePointerCancel);
    element.addEventListener("wheel", this.handleWheel, { passive: false });
    // The workspace has its own context menu, and middle drag must not autoscroll.
    element.addEventListener("contextmenu", this.handleContextMenu);
    element.addEventListener("dblclick", this.handleDoubleClick);
    element.addEventListener("auxclick", this.suppressDefault);
    element.addEventListener("mousedown", this.suppressMiddleMouseDown);
  }

  detach(): void {
    const element = this.element;
    if (element) {
      element.removeEventListener("pointerdown", this.handlePointerDown);
      element.removeEventListener("pointermove", this.handlePointerMove);
      element.removeEventListener("pointerup", this.handlePointerUp);
      element.removeEventListener("pointercancel", this.handlePointerCancel);
      element.removeEventListener("wheel", this.handleWheel);
      element.removeEventListener("contextmenu", this.handleContextMenu);
      element.removeEventListener("dblclick", this.handleDoubleClick);
      element.removeEventListener("auxclick", this.suppressDefault);
      element.removeEventListener("mousedown", this.suppressMiddleMouseDown);
    }
    if (this.panPointerId !== null) this.handler?.onPanEnd();
    this.element = null;
    this.handler = null;
    this.activePointerId = null;
    this.panPointerId = null;
    this.touches.clear();
    this.pinching = false;
  }

  /** The middle of the first two fingers and the distance between them. */
  private spread() {
    const [a, b] = [...this.touches.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) };
  }

  /** Returns true when the press belongs to a two-finger gesture. */
  private touchDown(event: PointerEvent): boolean {
    this.touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.touches.size < 2) return false;
    event.preventDefault();
    try {
      this.element!.setPointerCapture(event.pointerId);
    } catch {
      // The gesture still works while the fingers stay over the surface.
    }
    if (!this.pinching) {
      // Whatever the first finger had started (a stroke, a marquee) was never meant.
      if (this.activePointerId !== null) this.handler!.onPointerCancel();
      this.activePointerId = null;
      this.pinching = true;
    }
    return true;
  }

  private touchMove(event: PointerEvent): boolean {
    if (!this.touches.has(event.pointerId)) return false;
    const before = this.pinching ? this.spread() : null;
    this.touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!before) return false;
    if (this.touches.size < 2) return true;
    const after = this.spread();
    const rect = this.element!.getBoundingClientRect();
    const factor = before.distance > 0 && after.distance > 0 ? after.distance / before.distance : 1;
    this.handler!.onPinch(after.x - rect.left, after.y - rect.top, after.x - before.x, after.y - before.y, factor);
    return true;
  }

  private touchEnd(event: PointerEvent): boolean {
    if (!this.touches.delete(event.pointerId) || !this.pinching) return false;
    if (this.touches.size < 2) {
      this.pinching = false;
      this.handler?.onPinchEnd();
    }
    return true;
  }

  private normalize(event: PointerEvent, rect: DOMRect): InputSample {
    const pointerType =
      event.pointerType === "pen" || event.pointerType === "touch" ? event.pointerType : "mouse";
    const hasPressure = pointerType === "pen" && event.pressure > 0;
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      pressure: hasPressure ? event.pressure : 0.5,
      tiltX: event.tiltX,
      tiltY: event.tiltY,
      pointerType,
      timeStamp: event.timeStamp,
      shiftKey: event.shiftKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
    };
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    const { element, handler } = this;
    if (!element || !handler) return;
    if (event.pointerType === "touch" && this.touchDown(event)) return;
    // Recover if a pan's release event was lost: a new press while the pan button isn't held ends it.
    if (this.panPointerId !== null) {
      if (((event.buttons ?? 0) & 4) === 0) {
        this.panPointerId = null;
        handler.onPanEnd();
      }
    }
    if (this.activePointerId !== null || this.panPointerId !== null) return; // one gesture at a time

    // Middle mouse button: drag to pan. The right button opens the context menu.
    if (event.pointerType === "mouse" && event.button === 1) {
      event.preventDefault();
      this.panPointerId = event.pointerId;
      this.lastPan = { x: event.clientX, y: event.clientY };
      try {
        element.setPointerCapture(event.pointerId);
      } catch {
        // Panning still works without capture while the pointer stays over the surface.
      }
      handler.onPanStart();
      return;
    }
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const sample = this.normalize(event, element.getBoundingClientRect());
    if (!handler.onPointerDown(sample)) return;

    event.preventDefault();
    this.activePointerId = event.pointerId;
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Capture can fail if the pointer is already gone; drawing still works.
    }
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const { element, handler } = this;
    if (!element || !handler) return;
    if (this.touchMove(event)) return;

    if (event.pointerId === this.panPointerId) {
      handler.onPan(event.clientX - this.lastPan.x, event.clientY - this.lastPan.y);
      this.lastPan = { x: event.clientX, y: event.clientY };
      return;
    }

    const rect = element.getBoundingClientRect();
    if (event.pointerId !== this.activePointerId) {
      // Hover: no button down. Touch has no hover state.
      if (this.activePointerId === null && event.pointerType !== "touch") {
        handler.onHover(this.normalize(event, rect));
      }
      return;
    }
    // Coalesced events give every hardware sample between frames for smoother strokes.
    const coalesced = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [];
    const source = coalesced.length > 0 ? coalesced : [event];
    handler.onPointerMove(source.map((e) => this.normalize(e, rect)));
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const { element, handler } = this;
    if (this.touchEnd(event)) return;
    if (element && handler && event.pointerId === this.panPointerId) {
      if (event.button === 1) {
        this.panPointerId = null;
        handler.onPanEnd();
      }
      return;
    }
    if (!element || !handler || event.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    handler.onPointerUp(this.normalize(event, element.getBoundingClientRect()));
  };

  private readonly handlePointerCancel = (event: PointerEvent): void => {
    if (this.touchEnd(event)) return;
    if (event.pointerId === this.panPointerId) {
      this.panPointerId = null;
      this.handler?.onPanEnd();
      return;
    }
    if (event.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.handler?.onPointerCancel();
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    if (!this.element || this.activePointerId !== null || this.panPointerId !== null) return;
    const rect = this.element.getBoundingClientRect();
    this.handler?.onContextMenu(event.clientX - rect.left, event.clientY - rect.top);
  };

  private readonly handleDoubleClick = (event: MouseEvent): void => {
    if (!this.element || event.button !== 0) return;
    const rect = this.element.getBoundingClientRect();
    this.handler?.onDoubleClick(event.clientX - rect.left, event.clientY - rect.top);
  };

  private readonly suppressDefault = (event: Event): void => {
    event.preventDefault();
  };

  private readonly suppressMiddleMouseDown = (event: MouseEvent): void => {
    if (event.button === 1) event.preventDefault(); // stops browser autoscroll
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    const { element, handler } = this;
    if (!element || !handler) return;
    event.preventDefault();
    const rect = element.getBoundingClientRect();
    const scale = event.deltaMode === 1 ? LINE_HEIGHT_PX : event.deltaMode === 2 ? rect.height : 1;
    const sample: WheelSample = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      deltaX: event.deltaX * scale,
      deltaY: event.deltaY * scale,
      zoomModifier: event.ctrlKey || event.metaKey,
      shiftKey: event.shiftKey,
    };
    handler.onWheel(sample);
  };
}
