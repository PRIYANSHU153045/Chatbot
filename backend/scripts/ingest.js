import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { pipeline } from '@xenova/transformers';
import db from '../src/common/database/db.js';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// We'll read from the top-level documents folder
const DOCS_DIR = path.join(__dirname, '../../documents');

// Setup pipeline for local embeddings
let extractor;
async function getExtractor() {
    if (!extractor) {
        extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    }
    return extractor;
}

/**
 * Basic document text extraction. Supports PDF, TXT, and MD.
 * Extend this with mammoth for DOCX if needed.
 */
async function extractText(filePath) {
    const ext = path.extname(filePath).toLowerCase();

    if (ext === '.pdf') {
        const buffer = fs.readFileSync(filePath);
        const data = await pdfParse(buffer);
        return data.text;
    }
    else if (['.txt', '.md', '.markdown'].includes(ext)) {
        return fs.readFileSync(filePath, 'utf-8');
    }
    else {
        console.warn(`[Ingest] Unsupported file type: ${ext} for file ${filePath}`);
        return null;
    }
}

export async function ingestDocuments() {
    console.log(`[Ingest] Looking for documents in: ${DOCS_DIR}`);
    if (!fs.existsSync(DOCS_DIR)) {
        console.log('[Ingest] Documents directory not found. Creating it...');
        fs.mkdirSync(DOCS_DIR, { recursive: true });
        return { message: "Created empty documents directory." };
    }

    const files = fs.readdirSync(DOCS_DIR);
    if (files.length === 0) {
        console.log('[Ingest] No files found to ingest.');
        return { message: "No files found." };
    }

    const generateEmbeddings = await getExtractor();
    const textSplitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 200,
    });

    let totalChunksInserted = 0;
    const processedFiles = [];

    for (const file of files) {
        const filePath = path.join(DOCS_DIR, file);
        const stat = fs.statSync(filePath);

        if (!stat.isFile()) continue;

        // Check if file is already ingested (skip if it is)
        const checkRes = await db.query('SELECT COUNT(*) FROM documents WHERE filename = $1', [file]);
        if (parseInt(checkRes.rows[0].count) > 0) {
            console.log(`[Ingest] Skipping ${file} — already ingested.`);
            continue;
        }

        console.log(`[Ingest] Processing ${file}...`);
        const text = await extractText(filePath);
        if (!text) continue;

        // Split doc into smaller chunks
        const chunks = await textSplitter.createDocuments([text]);
        console.log(`[Ingest] Split ${file} into ${chunks.length} chunks.`);

        const insertClient = await db.connect();
        try {
            await insertClient.query('BEGIN');
            for (let i = 0; i < chunks.length; i++) {
                const chunkText = chunks[i].pageContent;
                // Generate vector embedding for this chunk
                const output = await generateEmbeddings(chunkText, { pooling: 'mean', normalize: true });
                const embeddingArray = Array.from(output.data);

                // Format for pgvector: '[val1, val2, ...]'
                const embeddingString = `[${embeddingArray.join(',')}]`;

                await insertClient.query(
                    'INSERT INTO documents (filename, chunk_index, chunk_text, embedding) VALUES ($1, $2, $3, $4)',
                    [file, i, chunkText, embeddingString]
                );
            }
            await insertClient.query('COMMIT');
            totalChunksInserted += chunks.length;
            processedFiles.push(file);
            console.log(`[Ingest] Successfully ingested ${file}.`);
        } catch (error) {
            await insertClient.query('ROLLBACK');
            console.error(`[Ingest] Error ingesting ${file}:`, error);
        } finally {
            insertClient.release();
        }
    }

    console.log(`[Ingest] Complete. Inserted ${totalChunksInserted} new chunks.`);
    return {
        processedFiles,
        chunksInserted: totalChunksInserted
    };
}
