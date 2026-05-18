/**
 * logger.js — Structured logger for ICICI Lombard Helpdesk
 *
 * Every log line goes to stdout as JSON → picked up by kubectl logs
 * and any log aggregator (CloudWatch, Loki, Datadog).
 *
 * S3 logging is optional — only activates when LOG_BUCKET is set
 * AND @aws-sdk/client-s3 is installed. Never crashes on startup.
 *
 * S3 path: s3://{LOG_BUCKET}/logs/{service}/{info|error}/YYYY-MM-DD.log
 *
 * Env vars:
 *   LOG_LEVEL=info          (debug|info|warn|error)
 *   LOG_BUCKET=my-s3-bucket (omit to disable S3 logging)
 *   LOG_S3_PREFIX=logs
 *   AWS_REGION=ap-south-1
 */

const LEVEL_ORDER = { debug: 0, info: 1, warn: 2, error: 3 };
const MIN_LEVEL   = LEVEL_ORDER[process.env.LOG_LEVEL?.toLowerCase()] ?? 1;
const LOG_BUCKET  = process.env.LOG_BUCKET || '';
const S3_PREFIX   = (process.env.LOG_S3_PREFIX || 'logs').replace(/\/$/, '');
const FLUSH_MS    = 30_000;

/* ── S3 client (lazy — loaded only if bucket is configured) ─── */
let s3Client   = null;
let s3Ready    = false;

async function initS3() {
    if (!LOG_BUCKET || s3Ready) return;
    try {
        const { S3Client } = await import('@aws-sdk/client-s3');
        s3Client = new S3Client({ region: process.env.AWS_REGION || 'ap-south-1' });
        s3Ready  = true;
        process.stdout.write(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', service: 'logger', message: `S3 logging enabled → s3://${LOG_BUCKET}/${S3_PREFIX}/` }) + '\n');
    } catch {
        // @aws-sdk/client-s3 not installed — stdout-only mode
        process.stdout.write(JSON.stringify({ timestamp: new Date().toISOString(), level: 'warn', service: 'logger', message: 'S3 logging disabled — @aws-sdk/client-s3 not installed. Run: npm i @aws-sdk/client-s3' }) + '\n');
        LOG_BUCKET && (s3Ready = true); // mark ready so we don't retry on every flush
    }
}

/* ── In-memory buffer ────────────────────────────────────────── */
const buffers = {}; // "service|level" → string[]

function addToBuffer(service, level, line) {
    const key = `${service}|${level}`;
    if (!buffers[key]) buffers[key] = [];
    buffers[key].push(line);
}

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

async function flushToS3() {
    if (!LOG_BUCKET) return;
    await initS3();
    if (!s3Client) return;

    try {
        const { GetObjectCommand, PutObjectCommand } = await import('@aws-sdk/client-s3');

        for (const [key, lines] of Object.entries(buffers)) {
            if (!lines.length) continue;
            const [service, level] = key.split('|');
            const chunk = lines.splice(0).join('\n') + '\n'; // drain buffer atomically

            const objectKey = `${S3_PREFIX}/${service}/${level}/${todayStr()}.log`;
            let existing = '';
            try {
                const get = await s3Client.send(new GetObjectCommand({ Bucket: LOG_BUCKET, Key: objectKey }));
                existing = await get.Body.transformToString();
            } catch { /* file doesn't exist yet */ }

            await s3Client.send(new PutObjectCommand({
                Bucket:      LOG_BUCKET,
                Key:         objectKey,
                Body:        existing + chunk,
                ContentType: 'text/plain',
            }));
        }
    } catch (err) {
        process.stderr.write(`[Logger] S3 flush failed: ${err.message}\n`);
    }
}

/* ── Core write ──────────────────────────────────────────────── */
function write(service, level, message, meta = {}) {
    if (LEVEL_ORDER[level] < MIN_LEVEL) return;

    const entry = {
        timestamp: new Date().toISOString(),
        level,
        service,
        message,
        pid: process.pid,
        ...meta,
    };

    const line = JSON.stringify(entry);

    // stdout/stderr — kubectl logs picks this up automatically
    if (level === 'error' || level === 'warn') {
        process.stderr.write(line + '\n');
    } else {
        process.stdout.write(line + '\n');
    }

    // S3 buffer (no-op when LOG_BUCKET not set)
    if (LOG_BUCKET) {
        addToBuffer(service, level === 'error' ? 'error' : 'info', line);
    }
}

/* ── Flush timer + graceful shutdown ─────────────────────────── */
if (LOG_BUCKET) {
    initS3(); // try once at startup (non-blocking)
    setInterval(flushToS3, FLUSH_MS);
    const shutdown = async () => { await flushToS3(); process.exit(0); };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT',  shutdown);
}

/* ══════════════════════════════════════════════════════════════
   Public API
   ══════════════════════════════════════════════════════════════ */
export function createLogger(service) {
    return {
        debug:   (msg, meta) => write(service, 'debug', msg, meta),
        info:    (msg, meta) => write(service, 'info',  msg, meta),
        warn:    (msg, meta) => write(service, 'warn',  msg, meta),
        error:   (msg, meta) => write(service, 'error', msg, meta),
        request: (method, path, status, ms) =>
            write(service, status >= 400 ? 'warn' : 'info', `${method} ${path} ${status}`, { duration_ms: ms }),
    };
}

export const logger = createLogger('app');

export const loggers = {
    auth:       createLogger('auth'),
    tickets:    createLogger('tickets'),
    rca:        createLogger('rca'),
    roster:     createLogger('roster'),
    knowledge:  createLogger('knowledge'),
    dynatrace:  createLogger('dynatrace'),
    automation: createLogger('automation'),
    users:      createLogger('users'),
    chat:       createLogger('chat'),
};
