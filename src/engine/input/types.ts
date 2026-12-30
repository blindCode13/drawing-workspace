/** A normalized pointer sample. x/y are pixels relative to the drawing surface. */
export interface InputSample {
  x: number;
  y: number;
  /** Normalized pressure, 0..1 (0.5 for devices without pressure). */
  pressure: number;
  tiltX: number;
  tiltY: number;
  pointerType: "mouse" | "pen" | "touch";
  timeStamp: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

export interface WheelSample {
  x: number;
  y: number;
  deltaX: number;
  deltaY: number;
  /** True when Ctrl or Cmd is held (also set by trackpad pinch). */
  zoomModifier: boolean;
  shiftKey: boolean;
}

export interface PointerInputHandler {
  /** Return false to ignore this pointer (it will not be captured). */
  onPointerDown(sample: InputSample): boolean;
  onPointerMove(samples: InputSample[]): void;
  /** Pointer moved with no button pressed (mouse or pen hover). */
  onHover(sample: InputSample): void;
  onPointerUp(sample: InputSample): void;
  onPointerCancel(): void;
  onWheel(sample: WheelSample): void;
  /** Middle mouse button pressed: drag-to-pan begins. */
  onPanStart(): void;
  /** Pointer travel in screen pixels since the previous pan event. */
  onPan(dx: number, dy: number): void;
  onPanEnd(): void;
  /** Two fingers moved: the point between them, how far it travelled, and the change in spread. */
  onPinch(x: number, y: number, dx: number, dy: number, factor: number): void;
  onPinchEnd(): void;
  onContextMenu(x: number, y: number): void;
  onDoubleClick(x: number, y: number): void;
}
