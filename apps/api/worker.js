import { JobStore } from './job-store.js';
import { cleanupArtifacts, processJob } from './processor.js';

const store = new JobStore(process.env.DATA_DIR || './data');

async function tick() {
  const jobs = await store.list();
  for (const job of jobs.filter((item) => item.status === 'queued' || item.status === 'retrying')) {
    await processJob(store, job);
  }
  await cleanupArtifacts(store);
}

setInterval(() => tick().catch(console.error), Number(process.env.WORKER_INTERVAL_MS || 15000));
tick().catch(console.error);
