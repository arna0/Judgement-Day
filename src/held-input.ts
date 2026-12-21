import { neutral, type Input } from './game.ts';

type Control = keyof Input;
// KeyboardEvent.code is a string. PointerEvent.pointerId is a number.
type Source = string | number;

/** Keeps natural aliases and pointers independent; the simulation reads one live snapshot. */
export class HeldInput {
  readonly input: Input = { ...neutral };
  private readonly sources = new Map<Source, Control>();

  press(source: Source, control: Control): void {
    const previous = this.sources.get(source);
    if (previous === control) return;
    if (previous !== undefined) this.release(source);
    this.sources.set(source, control);
    this.input[control] = true;
  }

  release(source: Source): void {
    const control = this.sources.get(source);
    if (control === undefined) return;
    this.sources.delete(source);
    for (const stillHeld of this.sources.values()) if (stillHeld === control) return;
    this.input[control] = false;
  }

  reset(): void {
    this.sources.clear();
    Object.assign(this.input, neutral);
  }
}
