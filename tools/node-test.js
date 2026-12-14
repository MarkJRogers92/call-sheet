// Runs node --test with one worker per core. node's own default leaves a core idle, and these files are CPU-bound
// simulations, so using every core cuts the full suite by about 7% on a four-core machine.
const { spawnSync } = require('child_process');
const os = require('os');
const cores = Math.max(1, os.availableParallelism?.() || os.cpus().length);
// Long dynasty fixtures can be memory-bound when other applications are busy.
const limit = Number(process.env.TEST_CONCURRENCY ?? cores);
if (!Number.isSafeInteger(limit) || limit < 1) throw Error('TEST_CONCURRENCY must be a positive integer.');
const workers = Math.min(limit, cores);
const res = spawnSync(process.execPath, ['--test', `--test-concurrency=${workers}`, ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(res.status ?? 1);
