import pg from 'pg';
const pool = new pg.Pool({ connectionString: 'postgresql://postgres:12345@localhost:5432/helpdesk' });
async function migrate() {
    try {
        await pool.query("ALTER TABLE roster ADD COLUMN IF NOT EXISTS schedule JSONB DEFAULT '[]';");
        console.log('Fixed!');
    } catch (e) {
        console.error(e);
    } finally {
        await pool.end();
        process.exit(0);
    }
}
migrate();
