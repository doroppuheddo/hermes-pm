export type GlobalEventType =
  | 'game_save_requested'
  | 'item_acquired'
  | 'flag_changed'
  | 'minigame_requested'
  | 'puzzle_solved'
  | 'layer_switch_requested'
  | 'layer_switch_completed'
  | 'zone_exited';

export type LocalEventType =
  | 'inspect_opened'
  | 'slot_state_changed'
  | 'audio_cue_triggered'
  | 'layer_ambience_shifted'
  | 'sound_lure'
  | 'guard_alerted'
  | 'pattern_plate_pressed'
  | 'swap_blocked';

export interface EventRecord<T extends string = string> {
  scope: 'GLOBAL' | 'LOCAL';
  type: T;
  payload: Record<string, unknown>;
}

type EventListener = (record: EventRecord) => void;

export class EventBus {
  private globalListeners = new Map<GlobalEventType, Set<EventListener>>();
  private localListeners = new Map<LocalEventType, Set<EventListener>>();
  public history: EventRecord[] = [];

  public onGlobal(type: GlobalEventType, fn: EventListener): () => void {
    if (!this.globalListeners.has(type)) this.globalListeners.set(type, new Set());
    this.globalListeners.get(type)!.add(fn);
    return () => this.globalListeners.get(type)?.delete(fn);
  }

  public onLocal(type: LocalEventType, fn: EventListener): () => void {
    if (!this.localListeners.has(type)) this.localListeners.set(type, new Set());
    this.localListeners.get(type)!.add(fn);
    return () => this.localListeners.get(type)?.delete(fn);
  }

  public emitGlobal(type: GlobalEventType, payload: Record<string, unknown> = {}): void {
    const rec: EventRecord<GlobalEventType> = { scope: 'GLOBAL', type, payload };
    this.recordHistory(rec);
    this.globalListeners.get(type)?.forEach((fn) => fn(rec));
  }

  public emitLocal(type: LocalEventType, payload: Record<string, unknown> = {}): void {
    const rec: EventRecord<LocalEventType> = { scope: 'LOCAL', type, payload };
    this.recordHistory(rec);
    this.localListeners.get(type)?.forEach((fn) => fn(rec));
  }

  public clearLocalListeners(): void {
    this.localListeners.clear();
  }

  private recordHistory(rec: EventRecord): void {
    this.history.push(rec);
    if (this.history.length > 60) {
      this.history.shift();
    }
  }
}
