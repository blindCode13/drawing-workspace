export type Listener = () => void;

/** Minimal subscribe/notify primitive; lets any UI observe the engine without the engine knowing the UI. */
export class ChangeNotifier {
  private readonly listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(): void {
    for (const listener of [...this.listeners]) listener();
  }
}
