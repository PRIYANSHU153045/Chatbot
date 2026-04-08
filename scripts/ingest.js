/**
 * scripts/ingest.js
 * Reads all documents from the documents/ folder, extracts text,
 * splits into chunks, generates embeddings, and stores in PostgreSQL.
 *
 * Run: node scripts/ingest.js
 * Or:  POST /api/ingest
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import pool from '../backend/src/db.js';
import { generateEmbedding } from '../backend/src/services/embeddingService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DOCS_DIR = path.resolve(__dirname, '../documents');

// ── Text chunker ─────────────────────────────────────────────────────────────
/**
 * Split text into overlapping chunks.
 * @param {string} text
 * @param {number} chunkSize   - characters per chunk (~500 tokens ≈ 2000 chars)
 * @param {number} overlapSize - overlap between adjacent chunks
 * @returns {string[]}
 */
function splitIntoChunks(text, chunkSize = 1800, overlapSize = 200) {
    const chunks = [];
    let start = 0;

    while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        const chunk = text.slice(start, end).trim();
        if (chunk.length > 50) chunks.push(chunk); // skip tiny chunks
        start += chunkSize - overlapSize;
    }

    return chunks;
}

// ── Text extractors ───────────────────────────────────────────────────────────
async function extractText(filePath, ext) {
    switch (ext) {
        case '.pdf': {
            const buffer = await fs.readFile(filePath);
            const data = await pdfParse(buffer);
            return data.text;
        }
        case '.docx': {
            const buffer = await fs.readFile(filePath);
            const result = await mammoth.extractRawText({ buffer });
            return result.value;
        }
        case '.txt':
        case '.md':
            return fs.readFile(filePath, 'utf-8');
        default:
            console.warn(`[Ingest] Skipping unsupported file type: ${ext}`);
            return null;
    }
}

// ── Main ingestion function ───────────────────────────────────────────────────
export async function ingestDocuments() {
    const files = await fs.readdir(DOCS_DIR);
    let totalChunks = 0;
    let processedFiles = 0;

    for (const filename of files) {
        const ext = path.extname(filename).toLowerCase();
        const filePath = path.join(DOCS_DIR, filename);

        console.log(`\n📄 Processing: ${filename}`);

        // Extract text
        const text = await extractText(filePath, ext);
        if (!text || text.trim().length === 0) {
            console.log(`   ⚠ No text extracted — skipping.`);
            continue;
        }

        // Split into chunks
        const chunks = splitIntoChunks(text);
        console.log(`   ✂  Split into ${chunks.length} chunk(s)`);

        // Delete existing entries for this file (idempotent re-ingestion)
        await pool.query('DELETE FROM documents WHERE filename = $1', [filename]);

        // Embed and store each chunk
        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            const embedding = await generateEmbedding(chunk);
            const embStr = `[${embedding.join(',')}]`;

            await pool.query(
                `INSERT INTO documents (filename, chunk_index, chunk_text, embedding)
         VALUES ($1, $2, $3, $4::vector)`,
                [filename, i, chunk, embStr]
            );

            process.stdout.write(`   ✓ Chunk ${i + 1}/${chunks.length} embedded\r`);
        }
        console.log(`   ✅ ${filename} — ${chunks.length} chunk(s) stored`);
        totalChunks += chunks.length;
        processedFiles++;
    }

    console.log(`\n🎉 Ingestion complete! ${processedFiles} files, ${totalChunks} total chunks.\n`);
    return { processedFiles, totalChunks };
}

// ── CLI entry point ───────────────────────────────────────────────────────────
// Only run directly if this file is the entry point
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    ingestDocuments()
        .then(() => process.exit(0))
        .catch((err) => {
            console.error('[Ingest] Fatal error:', err);
            process.exit(1);
        });
}
