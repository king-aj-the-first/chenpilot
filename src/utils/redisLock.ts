import { createClient, RedisClientType } from "redis";

export class RedisLock {
  client: RedisClientType;
  lockKey: string;
  ownerId: string;
  ttlMs: number;

  constructor(opts: {
    url?: string;
    lockKey: string;
    ownerId?: string;
    ttlMs?: number;
  }) {
    this.client = createClient({ url: opts.url });
    this.lockKey = opts.lockKey;
    this.ownerId = opts.ownerId || `${process.pid}-${Date.now()}`;
    this.ttlMs = opts.ttlMs || 30_000;
    this.client.connect().catch(() => {});
  }

  async acquire(): Promise<boolean> {
    const res = await this.client.set(this.lockKey, this.ownerId, {
      NX: true,
      PX: this.ttlMs,
    });
    return res === "OK";
  }

  async extend(extraMs?: number): Promise<boolean> {
    const newTtl = (extraMs || this.ttlMs) as number;
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("pexpire", KEYS[1], ARGV[2])
      else
        return 0
      end
    `;
    const res = await this.client.eval(script, {
      keys: [this.lockKey],
      arguments: [this.ownerId, String(newTtl)],
    });
    return Number(res) === 1;
  }

  async release(): Promise<boolean> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    const res = await this.client.eval(script, {
      keys: [this.lockKey],
      arguments: [this.ownerId],
    });
    return Number(res) === 1;
  }

  async isOwner(): Promise<boolean> {
    const v = await this.client.get(this.lockKey);
    return v === this.ownerId;
  }
}

export default RedisLock;
