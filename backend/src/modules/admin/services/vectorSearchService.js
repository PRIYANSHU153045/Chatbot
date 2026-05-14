/**
 * vectorSearchService.js
 * Uses pgvector's cosine distance operator (<=> ) to find similar chunks.
 */

import pool from '../../../common/database/db.js';

/**
 * Find the top-K document chunks most similar to the query embedding.
 * @param {number[]} queryEmbedding - 384-dim float array
 * @param {number} topK - number of chunks to return (default 5)
 * @returns {Promise<Array<{id, filename, chunk_index, chunk_text, distance}>>}
 */
export async function similaritySearch(queryEmbedding, topK = 5) {
  // pgvector expects the embedding as a string like '[0.1, 0.2, ...]'
  const embeddingStr = `[${queryEmbedding.join(',')}]`;

  const client = await pool.connect();
  try {
    // IVFFlat: set probes up to 100 since the live DB was initialized with lists=100 (while having only 25 rows).
    // Probing all 100 lists ensures no chunks are hidden from the semantic search.
    await client.query('SET ivfflat.probes = 100');

    const query = `
          SELECT
            id,
            filename,
            chunk_index,
            chunk_text,
            embedding <=> $1::vector AS distance
          FROM documents
          ORDER BY distance ASC
          LIMIT $2;
        `;

    const result = await client.query(query, [embeddingStr, topK]);
    return result.rows;
  } finally {
    client.release();
  }
}
