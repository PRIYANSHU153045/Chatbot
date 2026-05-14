import pool from '../../../common/database/db.js';

/**
 * Fetch all tracked source files
 */
export async function getAllFiles() {
    const { rows } = await pool.query('SELECT * FROM source_files ORDER BY created_at DESC');
    return rows;
}

/**
 * Add or update a source file record
 */
export async function upsertFile({ filename, file_type, file_size, status = 'Pending' }) {
    const { rows } = await pool.query(`
        INSERT INTO source_files (filename, file_type, file_size, status)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (filename) 
        DO UPDATE SET file_type=$2, file_size=$3, status=$4, created_at=NOW()
        RETURNING *
    `, [filename, file_type, file_size, status]);
    return rows[0];
}

/**
 * Delete a file and all its vector chunks
 */
export async function deleteFile(filename) {
    // 1. Delete vector chunks
    await pool.query('DELETE FROM documents WHERE filename = $1', [filename]);
    
    // 2. Delete source file record
    const { rowCount } = await pool.query('DELETE FROM source_files WHERE filename = $1', [filename]);
    
    return rowCount > 0;
}

/**
 * Update ingestion status
 */
export async function updateStatus(filename, status) {
    await pool.query('UPDATE source_files SET status = $1 WHERE filename = $2', [status, filename]);
}
