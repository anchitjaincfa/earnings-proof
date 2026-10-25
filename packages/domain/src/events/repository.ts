import type{DealId,DealRepository,DomainEvent}from"../contracts";import{foldEvents}from"./reducer";
export class InMemoryDealRepository implements DealRepository{
  readonly #events=new Map<DealId,readonly DomainEvent[]>();
  async load(id:DealId):Promise<readonly DomainEvent[]>{const events=this.#events.get(id)??[];foldEvents(events);return events;}
  async append(id:DealId,expectedSeq:number,events:readonly DomainEvent[]):Promise<void>{
    const existing=this.#events.get(id)??[];if((existing.at(-1)?.seq??0)!==expectedSeq)throw new Error("CONFLICT");
    const eventIds=new Set(existing.map(e=>e.id));const commandIds=new Set(existing.map(e=>e.commandId));let seq=expectedSeq;
    for(const event of events){if(event.seq!==++seq)throw new Error("INVALID_EVENT_SEQUENCE");if(eventIds.has(event.id))throw new Error("DUPLICATE_EVENT");eventIds.add(event.id);if(commandIds.has(event.commandId))throw new Error("DUPLICATE_COMMAND");}
    const created=events.find(e=>e.type==="DealCreated");if(created&&created.type==="DealCreated"&&created.deal.id!==id)throw new Error("DEAL_ID_MISMATCH");
    const combined=[...existing,...events];foldEvents(combined);this.#events.set(id,combined);
  }
}
