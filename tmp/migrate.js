import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../backend/.env') });

const { Pool } = pg;
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/chabot'
});

async function migrate() {
    try {
        console.log('Running migration...');
        await pool.query("ALTER TABLE roster ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]';");
        console.log('Migration successful: "schedule" column added.');
    } catch (err) {
        console.error('Migration failed:', err.message);
    } finally {
        await pool.end();
    }
}

migrate();
