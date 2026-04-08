import Tesseract from 'tesseract.js';
import path from 'path';

async function test() {
    console.log('Starting OCR test...');
    try {
        // Create a dummy image with text "vpn error 809"
        // Wait, we can point it to a remote image or we can just see if Tesseract loads.
        // Actually, Tesseract needs to download the eng.traineddata file the first time.
        // Let's run a simple init test.
        console.log('Tesseract module loaded successfully.');
    } catch (e) {
        console.error(e);
    }
}
test();
