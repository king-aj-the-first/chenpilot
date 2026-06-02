import fs from "fs/promises";
import path from "path";

export type ReconciliationReport = {
  timestamp: number;
  drift: Array<{
    key: string;
    local: string;
    chain: string;
    severity: "info" | "warning" | "critical";
  }>;
};

type ChainState = {
  balances?: Record<string, string>;
  vaults?: Record<string, unknown>;
};

export class Reconciler {
  localSnapshotPath: string;

  constructor(localSnapshotPath?: string) {
    this.localSnapshotPath =
      localSnapshotPath || path.resolve(process.cwd(), "data/local-state.json");
  }

  async loadLocal(): Promise<ChainState> {
    try {
      const raw = await fs.readFile(this.localSnapshotPath, "utf8");
      return JSON.parse(raw) as ChainState;
    } catch {
      return {};
    }
  }

  async fetchOnChain(): Promise<ChainState> {
    // TODO: implement real RPC / contract calls. For scaffold return mocked data
    return {
      balances: { alice: "1000", bob: "500" },
      vaults: {},
    };
  }

  async detectDrift(local: ChainState, chain: ChainState) {
    const report: ReconciliationReport = { timestamp: Date.now(), drift: [] };
    // compare balances
    const keys = new Set([
      ...Object.keys(local.balances || {}),
      ...Object.keys(chain.balances || {}),
    ]);
    for (const k of keys) {
      const l = local.balances?.[k] || "0";
      const c = chain.balances?.[k] || "0";
      if (l !== c) {
        report.drift.push({
          key: `balances.${k}`,
          local: l,
          chain: c,
          severity: "warning",
        });
      }
    }
    return report;
  }

  async run(): Promise<ReconciliationReport> {
    const local = await this.loadLocal();
    const chain = await this.fetchOnChain();
    const report = await this.detectDrift(local, chain);
    const out = path.resolve(process.cwd(), "data/reconciliation-report.json");
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, JSON.stringify(report, null, 2), "utf8");
    return report;
  }
}

export default Reconciler;
