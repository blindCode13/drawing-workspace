/** Pan is in screen pixels, zoom is a scale factor (1 = 100%). */
export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number;
}

export const DEFAULT_VIEWPORT: ViewportState = { panX: 0, panY: 0, zoom: 1 };
export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 32;
