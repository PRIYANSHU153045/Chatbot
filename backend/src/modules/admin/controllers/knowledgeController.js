import * as knowledgeService from '../services/knowledgeService.js';

export const getAllFiles = async (req, res, next) => {
    try {
        const files = await knowledgeService.getAllFiles();
        res.json({ files });
    } catch (err) { next(err); }
};

export const uploadFile = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

        const { originalname, mimetype, size } = req.file;

        // Register in DB as 'Pending'
        const fileRecord = await knowledgeService.upsertFile({
            filename: originalname,
            file_type: mimetype,
            file_size: size,
            status: 'Ingesting...'
        });

        // Simulate ingestion delay
        setTimeout(async () => {
            await knowledgeService.updateStatus(originalname, 'Ingested');
            console.log(`[KB] Ingestion complete for: ${originalname}`);
        }, 5000);

        res.status(201).json({ 
            message: 'Upload successful. Ingestion started.',
            file: fileRecord 
        });
    } catch (err) { next(err); }
};

export const deleteFile = async (req, res, next) => {
    try {
        const success = await knowledgeService.deleteFile(req.params.filename);
        if (!success) return res.status(404).json({ error: 'File not found.' });
        res.json({ message: 'File and associated data deleted.' });
    } catch (err) { next(err); }
};
