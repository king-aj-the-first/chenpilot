import fs from "fs/promises";
import path from "path";

export type Cursor = { ledger: number; tx_id?: string };

type RawEvent = Record<string, unknown>;

export class Indexer {
  cursorPath: string;
  running = false;

  constructor(cursorPath?: string) {
    this.cursorPath =
      cursorPath || path.resolve(process.cwd(), "data/indexer-cursor.json");
  }

  async loadCursor(): Promise<Cursor | null> {
    try {
      const raw = await fs.readFile(this.cursorPath, "utf8");
      return JSON.parse(raw) as Cursor;
    } catch {
      return null;
    }
  }

  async persistCursor(cursor: Cursor) {
    await fs.mkdir(path.dirname(this.cursorPath), { recursive: true });
    await fs.writeFile(
      this.cursorPath,
      JSON.stringify(cursor, null, 2),
      "utf8"
    );
  }

  normalizeEvent(raw: RawEvent) {
    // Minimal normalization: canonical keys, typed ledger and timestamp
    return {
      id: (raw.id || raw.tx_id || null) as string | null,
      ledger: Number(raw.ledger || raw.ledger_seq || 0),
      type: (raw.type || raw.event || "unknown") as string,
      payload: (raw.payload || raw) as RawEvent,
      ts: (raw.timestamp as number) || Date.now(),
    };
  }

  async processEvent(evt: RawEvent) {
    const e = this.normalizeEvent(evt);
    // TODO: feed to downstream hooks: reconciliation, analytics, notifications
    console.log("indexed:", e.type, "ledger", e.ledger, "id", e.id);
    await this.persistCursor({ ledger: e.ledger, tx_id: e.id ?? undefined });
  }

  async replay(from?: Cursor, handler?: (evt: RawEvent) => Promise<void>) {
    // For quick scaffolding: read a local snapshot file with historical events
    const replayFile = path.resolve(process.cwd(), "data/indexer-replay.json");
    try {
      const raw = await fs.readFile(replayFile, "utf8");
      const events = JSON.parse(raw) as RawEvent[];
      for (const r of events) {
        const e = this.normalizeEvent(r);
        if (from && e.ledger <= from.ledger) continue;
        if (handler) await handler(e);
      }
    } catch {
      console.warn("no replay file found, skipping replay");
    }
  }

  async start() {
    this.running = true;
    const cursor = (await this.loadCursor()) || { ledger: 0 };
    console.log("Starting indexer from cursor:", cursor);

    // In real implementation we'd attach to Stellar/Soroban stream here.
    // This scaffolding simulates progress by replaying a local file and
    // then entering a loop that would process forthcoming events.
    await this.replay(cursor, async (evt) => await this.processEvent(evt));

    // Simulate a small poll loop for new events
    let ledger = cursor.ledger;
    while (this.running) {
      ledger += 1;
      const fake: RawEvent = {
        id: `sim-${ledger}`,
        ledger,
        type: "ledger-close",
        payload: {},
      };
      await this.processEvent(fake);
      await new Promise((r) => setTimeout(r, 250));
      if (ledger - cursor.ledger > 10) break; // one-shot run for scaffold
    }

    console.log("Indexer run complete");
  }

  stop() {
    this.running = false;
  }
}

export default Indexer;
