import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function migrate() {
    try {
        console.log('[KB] Running migration on', process.env.DATABASE_URL);
        
        // 1. Create source_files table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS source_files (
                id          SERIAL PRIMARY KEY,
                filename    TEXT UNIQUE NOT NULL,
                file_type   VARCHAR(50) NOT NULL,
                file_size   BIGINT DEFAULT 0,
                status      VARCHAR(50) DEFAULT 'Pending', -- Pending, Ingested, Error
                created_at  TIMESTAMPTZ DEFAULT NOW()
            );
        `);

        // 2. Clear old data from demo (optional, but good for clean start)
        // await pool.query("DELETE FROM documents;"); 

        console.log('[KB] Migration SUCCESSFUL!');
    } catch (e) {
        console.error('[KB] Migration ERROR:', e);
    } finally {
        await pool.end();
        process.exit(0);
    }
}

migrate();
