/**
 * admin.js
 * Admin routes for rules management with granular CRUD + toggle.
 */

import { Router } from 'express';
import fs from 'fs';
import path from 'path';

const router = Router();
const rulesPath = () => path.join(process.cwd(), 'rules.json');

function readRules() {
    if (!fs.existsSync(rulesPath())) return [];
    return JSON.parse(fs.readFileSync(rulesPath(), 'utf-8'));
}

function writeRules(rules) {
    fs.writeFileSync(rulesPath(), JSON.stringify(rules, null, 4), 'utf-8');
}

// GET /api/admin/rules — Get all rules
router.get('/rules', (_req, res, next) => {
    try {
        res.json(readRules());
    } catch (err) {
        next(err);
    }
});

// POST /api/admin/rules — Overwrite all rules
router.post('/rules', (req, res, next) => {
    try {
        const newRules = req.body;
        if (!Array.isArray(newRules)) {
            return res.status(400).json({ error: 'Rules payload must be a JSON array.' });
        }
        writeRules(newRules);
        console.log(`[Admin] Updated rules.json with ${newRules.length} rules.`);
        res.json({ message: 'Rules successfully updated', count: newRules.length });
    } catch (err) {
        next(err);
    }
});

// PUT /api/admin/rules/:intent — Update a single rule by intent
router.put('/rules/:intent', (req, res, next) => {
    try {
        const rules = readRules();
        const idx = rules.findIndex(r => r.intent === req.params.intent);
        if (idx === -1) return res.status(404).json({ error: 'Rule not found.' });

        rules[idx] = { ...rules[idx], ...req.body, intent: req.params.intent };
        writeRules(rules);
        console.log(`[Admin] Updated rule: ${req.params.intent}`);
        res.json({ message: 'Rule updated', rule: rules[idx] });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/admin/rules/:intent — Delete a single rule
router.delete('/rules/:intent', (req, res, next) => {
    try {
        const rules = readRules();
        const filtered = rules.filter(r => r.intent !== req.params.intent);
        if (filtered.length === rules.length) {
            return res.status(404).json({ error: 'Rule not found.' });
        }
        writeRules(filtered);
        console.log(`[Admin] Deleted rule: ${req.params.intent}`);
        res.json({ message: 'Rule deleted' });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/admin/rules/:intent/toggle — Toggle enabled status
router.patch('/rules/:intent/toggle', (req, res, next) => {
    try {
        const rules = readRules();
        const rule = rules.find(r => r.intent === req.params.intent);
        if (!rule) return res.status(404).json({ error: 'Rule not found.' });

        rule.enabled = !rule.enabled;
        writeRules(rules);
        console.log(`[Admin] Toggled rule "${req.params.intent}" → ${rule.enabled ? 'enabled' : 'disabled'}`);
        res.json({ message: `Rule ${rule.enabled ? 'enabled' : 'disabled'}`, rule });
    } catch (err) {
        next(err);
    }
});

export default router;
