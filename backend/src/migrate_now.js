import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
async function migrate() {
    try {
        console.log('Running final migration on', process.env.DATABASE_URL);
        await pool.query("ALTER TABLE roster ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]';");
        console.log('COLUMN ADDED SUCCESSFULLY!');
    } catch (e) {
        console.error('MIGRATION ERROR:', e);
    } finally {
        await pool.end();
        process.exit(0);
    }
}
migrate();
