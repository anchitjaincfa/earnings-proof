import type { DealId, DealRepository, DomainEvent } from "../contracts";

export class InMemoryDealRepository implements DealRepository {
  readonly #events = new Map<DealId, readonly DomainEvent[]>();
  async load(id: DealId): Promise<readonly DomainEvent[]> { return this.#events.get(id) ?? []; }
  async append(id: DealId, expectedSeq: number, events: readonly DomainEvent[]): Promise<void> {
    const existing = this.#events.get(id) ?? [];
    if ((existing.at(-1)?.seq ?? 0) !== expectedSeq) throw new Error("CONFLICT");
    if (events.length && events[0]?.seq !== expectedSeq + 1) throw new Error("INVALID_EVENT_SEQUENCE");
    const ids = new Set(existing.map((event) => event.commandId));
    for (const event of events) {
      if (ids.has(event.commandId)) throw new Error("DUPLICATE_COMMAND");
      ids.add(event.commandId);
    }
    this.#events.set(id, [...existing, ...events]);
  }
}
