/** Fixed-size ring buffer of recent frames. get(0) is the newest; larger delays clamp to the oldest kept. */
export class FrameRing<T> {
  private items: T[] = [];
  private head = 0; // index of the newest item
  constructor(private capacity: number) {}

  push(item: T): void {
    if (this.items.length < this.capacity) {
      this.items.push(item);
      this.head = this.items.length - 1;
    } else {
      this.head = (this.head + 1) % this.capacity;
      this.items[this.head] = item;
    }
  }

  get(delay: number): T | undefined {
    const n = this.items.length;
    if (n === 0) return undefined;
    const d = Math.min(Math.max(0, delay), n - 1);
    return this.items[(this.head - d + n) % n];
  }

  size(): number {
    return this.items.length;
  }

  clear(): void {
    this.items = [];
    this.head = 0;
  }
}
