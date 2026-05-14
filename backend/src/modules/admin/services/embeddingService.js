/**
 * embeddingService.js
 * Uses @xenova/transformers to run all-MiniLM-L6-v2 locally via ONNX.
 * No Python or external API required.
 */

import { pipeline } from '@xenova/transformers';

let extractor = null;

/**
 * Lazy-load the embedding pipeline (downloads the model on first call).
 */
async function getExtractor() {
    if (!extractor) {
        console.log('[Embedding] Loading model: Xenova/all-MiniLM-L6-v2 ...');
        extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
        console.log('[Embedding] Model loaded ✓');
    }
    return extractor;
}

/**
 * Generate a 384-dimensional embedding for the given text.
 * @param {string} text
 * @returns {Promise<number[]>} embedding vector
 */
export async function generateEmbedding(text) {
    const model = await getExtractor();
    const output = await model(text, { pooling: 'mean', normalize: true });
    // output.data is a Float32Array → convert to plain JS array
    return Array.from(output.data);
}
