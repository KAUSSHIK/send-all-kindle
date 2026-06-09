import fs from 'node:fs/promises';
import { join } from 'node:path';

export class JobStore {
  constructor(dataDir = process.env.DATA_DIR || './data') {
    this.dataDir = dataDir;
    this.path = join(dataDir, 'jobs.json');
  }

  async create(payload) {
    const jobs = await this.#read();
    const job = {
      id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
      status: 'queued',
      attempts: 0,
      maxAttempts: 3,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      payload,
      logs: []
    };
    jobs[job.id] = job;
    await this.#write(jobs);
    return job;
  }

  async get(id) {
    return (await this.#read())[id] || null;
  }

  async list() {
    return Object.values(await this.#read()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async update(id, patch) {
    const jobs = await this.#read();
    if (!jobs[id]) throw new Error(`Unknown job ${id}`);
    jobs[id] = { ...jobs[id], ...patch, updatedAt: new Date().toISOString() };
    await this.#write(jobs);
    return jobs[id];
  }

  async appendLog(id, message) {
    const job = await this.get(id);
    const logs = [...(job.logs || []), { at: new Date().toISOString(), message }];
    return this.update(id, { logs });
  }

  async #read() {
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      return JSON.parse(await fs.readFile(this.path, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return {};
      throw error;
    }
  }

  async #write(jobs) {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.writeFile(this.path, JSON.stringify(jobs, null, 2));
  }
}
