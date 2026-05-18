import pool from '../../../common/database/db.js';

/* ══════════════════════════════════════════════════════════════
   KNOWLEDGE BASE TABLES
   Requires the pgvector extension to be installed in PostgreSQL.
   Install: CREATE EXTENSION IF NOT EXISTS vector;
   ══════════════════════════════════════════════════════════════ */
export async function initKnowledgeTables() {
    try {
        await pool.query(`CREATE EXTENSION IF NOT EXISTS vector`);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS source_files (
                id         SERIAL PRIMARY KEY,
                filename   TEXT UNIQUE NOT NULL,
                file_type  VARCHAR(50) NOT NULL,
                file_size  BIGINT DEFAULT 0,
                status     VARCHAR(50) DEFAULT 'Pending',
                created_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        /* 384-dim embeddings from Xenova/all-MiniLM-L6-v2 */
        await pool.query(`
            CREATE TABLE IF NOT EXISTS documents (
                id          SERIAL PRIMARY KEY,
                filename    TEXT NOT NULL,
                chunk_index INT  NOT NULL DEFAULT 0,
                chunk_text  TEXT NOT NULL,
                embedding   vector(384),
                created_at  TIMESTAMPTZ DEFAULT NOW()
            )
        `);

        await pool.query(`
            CREATE INDEX IF NOT EXISTS documents_embedding_idx
            ON documents USING ivfflat (embedding vector_cosine_ops)
            WITH (lists = 100)
        `);

        console.log('[Knowledge] Tables ready');
    } catch (err) {
        console.error('[Knowledge] Failed to init tables:', err.message);
    }
}
