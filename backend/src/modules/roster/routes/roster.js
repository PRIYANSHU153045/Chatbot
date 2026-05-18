/**
 * roster.js
 * Team roster management routes.
 * Supports: CRUD, Excel upload, AI roster generation.
 */

import { Router } from 'express';
import multer from 'multer';
import XLSX from 'xlsx';
import { askOllama } from '../../chatbot/services/llmService.js';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import * as rosterService from '../services/rosterService.js';
import Groq from 'groq-sdk';

dotenv.config();

const router = Router();
const upload = multer({ dest: 'uploads/', limits: { fileSize: 10 * 1024 * 1024 } });

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

// GET /api/roster — List all members
router.get('/', async (_req, res, next) => {
    try {
        const roster = await rosterService.getAll();
        res.json({ roster });
    } catch (err) { next(err); }
});

// GET /api/roster/teams — Get valid teams list
router.get('/teams', (_req, res) => {
    res.json({ teams: rosterService.VALID_TEAMS });
});

// GET /api/roster/ad-search?q=<name> — Search Active Directory for users
// Currently returns disabled state. To enable:
//   1. Set AD_ENABLED=true in .env
//   2. Run: npm install ldapjs
//   3. Uncomment the import in this file:
//      import { searchAdUsers, isAdEnabled } from '../../auth/services/adService.js';
//   4. Replace the handler body with: const result = await searchAdUsers(query, limit); res.json(result);
router.get('/ad-search', (_req, res) => {
    res.json({
        enabled: false,
        users:   [],
        message: 'Active Directory integration is disabled. See SETUP.md Section 9 to enable.',
    });
});

// POST /api/roster — Add new member
router.post('/', async (req, res, next) => {
    try {
        const { name, team, phone, shift, schedule } = req.body;
        if (!name || !team) {
            return res.status(400).json({ error: 'Name and team are required.' });
        }
        const member = await rosterService.add({ name, team, phone, shift, schedule });
        res.status(201).json({ member });
    } catch (err) { next(err); }
});

// PUT /api/roster/:id — Update member
router.put('/:id', async (req, res, next) => {
    try {
        const updated = await rosterService.update(req.params.id, req.body);
        if (!updated) return res.status(404).json({ error: 'Member not found.' });
        res.json({ member: updated });
    } catch (err) { next(err); }
});

// DELETE /api/roster/:id — Delete member
router.delete('/:id', async (req, res, next) => {
    try {
        const success = await rosterService.remove(req.params.id);
        if (!success) return res.status(404).json({ error: 'Member not found.' });
        res.json({ message: 'Member deleted.' });
    } catch (err) { next(err); }
});

// POST /api/roster/:id/shift — Update specific date's shift
router.post('/:id/shift', async (req, res, next) => {
    try {
        const { date, shift, leaveType, isReplacement, replacing, replacedBy } = req.body;
        if (!date) return res.status(400).json({ error: 'Date is required.' });

        const updated = await rosterService.updateDateShift(req.params.id, date, {
            shift, leaveType, isReplacement, replacing, replacedBy
        });
        
        if (!updated) return res.status(404).json({ error: 'Member not found.' });
        res.json({ member: updated });
    } catch (err) { next(err); }
});

// POST /api/roster/upload — Upload Excel/CSV file
router.post('/upload', upload.single('file'), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded.' });
        }

        console.log(`[Roster] Parsing uploaded file: ${req.file.originalname}`);

        // Parse Excel/CSV
        const workbook = XLSX.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        if (rawData.length === 0) {
            return res.status(400).json({ error: 'Excel file is empty or has no data rows.' });
        }

        // Normalize column names (case-insensitive mapping)
        const members = rawData.map(row => {
            const normalized = {};
            for (const [key, value] of Object.entries(row)) {
                const lower = key.toLowerCase().trim();
                if (lower === 'name')  normalized.name  = String(value).trim();
                if (lower === 'team')  normalized.team  = String(value).trim();
                if (lower === 'phone') normalized.phone = String(value).trim();
                if (lower === 'shift') normalized.shift = String(value).trim();
            }
            return normalized;
        });

        // Bulk import with validation
        const result = await rosterService.importBulk(members);

        // Clean up uploaded file
        const fs = await import('fs');
        fs.promises.unlink(req.file.path).catch(() => {});

        res.json({
            message: `Imported ${result.inserted} of ${members.length} members.`,
            inserted: result.inserted,
            total: members.length,
            errors: result.errors
        });
    } catch (err) { next(err); }
});

// POST /api/roster/parse-ai-file — Parse file for AI generation input (doesn't save to DB)
router.post('/parse-ai-file', upload.single('file'), async (req, res, next) => {
    let tempPath = null;
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
        
        console.log(`[Roster] Parsing AI generation input: ${req.file.originalname}`);
        
        // Multer saves with no extension, some versions of XLSX prefer extension
        const ext = path.extname(req.file.originalname) || '.xlsx';
        tempPath = req.file.path + ext;
        
        // Sync rename is safer here for quick cleanup
        fs.renameSync(req.file.path, tempPath);

        const workbook = XLSX.readFile(tempPath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        console.log(`[Roster] Parsed ${rawData.length} rows from ${sheetName}`);

        const inputs = rawData.map(row => {
            const normalized = {};
            for (const [key, value] of Object.entries(row)) {
                const lower = key.toLowerCase().trim();
                if (lower === 'name') normalized.name = String(value).trim();
                if (lower === 'team') normalized.team = String(value).trim();
            }
            return normalized;
        }).filter(i => i.name && i.team);

        res.json({ inputs });
    } catch (err) {
        console.error('[Roster] Parse AI File Error:', err);
        res.status(500).json({ error: `File parsing failed: ${err.message}` });
    } finally {
        // Cleanup
        if (tempPath && fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
        } else if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
    }
});

// POST /api/roster/import — Bulk import (JSON body)
router.post('/import', async (req, res, next) => {
    try {
        const { members } = req.body;
        if (!Array.isArray(members)) {
            return res.status(400).json({ error: 'Members array is required.' });
        }
        const result = await rosterService.importBulk(members);
        res.json({ message: `Imported ${result.inserted} members.`, ...result });
    } catch (err) { next(err); }
});

// POST /api/roster/generate — AI-Based Weekly Roster Generation
router.post('/generate', async (req, res, next) => {
    try {
        const { name, team } = req.body;
        if (!name || !team) {
            return res.status(400).json({ error: 'Name and team are required.' });
        }


        const prompt = `You are a professional shift planner for an IT operations team.
Generate a 7-day weekly roster (Monday to Sunday) for the following employee:
- Name: ${name}
- Team: ${team}

Rules:
1. Each person gets exactly 2 "Off" days per week.
2. Shifts: "Day", "Night", "Off".
3. Provide a fair balance of Day and Night shifts.

Respond ONLY with a valid JSON array of 7 objects, each with {day, shift}.
Example: [{"day": "Monday", "shift": "Day"}, ...]
ONLY output the JSON array, nothing else.`;

        const raw = await askOllama(prompt);
        console.log(`[Roster] AI generated roster for ${name}: ${raw}`);

        // Parse the JSON response
        let schedule;
        try {
            const jsonMatch = raw.match(/\[[\s\S]*\]/);
            if (!jsonMatch) throw new Error('No JSON array found');
            schedule = JSON.parse(jsonMatch[0]);
        } catch (parseErr) {
            console.error('[Roster] Failed to parse AI response:', raw);
            return res.status(500).json({ error: 'AI returned invalid roster data. Please try again.' });
        }

        // Validate schedule structure
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const validShifts = ['Day', 'Night', 'Off'];
        
        const validated = days.map((day, i) => {
            const entry = schedule.find(s => s.day === day) || schedule[i];
            return {
                day,
                shift: validShifts.includes(entry?.shift) ? entry.shift : 'Day'
            };
        });

        res.json({
            name,
            team,
            schedule: validated,
            generatedAt: new Date().toISOString()
        });
    } catch (err) { next(err); }
});

// POST /api/roster/generate-team — Enterprise AI Team-based Generation (Weekly/Monthly)
router.post('/generate-team', async (req, res, next) => {
    try {
        const { team, members, generationType = 'Weekly', targetMonth = new Date().getMonth(), targetYear = new Date().getFullYear() } = req.body;
        if (!team || !members || !Array.isArray(members)) {
            return res.status(400).json({ error: 'Team name and members list are required.' });
        }

        const isMonthly = generationType.toLowerCase() === 'monthly';
        const allSchedules = {};

        if (isMonthly) {
            // Generate deterministic monthly calendar skeleton without hitting LLM
            const numDays = new Date(targetYear, targetMonth + 1, 0).getDate();
            const monthName = new Date(targetYear, targetMonth).toLocaleString('default', { month: 'short' });
            
            const calendarTemplate = [];
            for (let i = 1; i <= numDays; i++) {
                const dateObj = new Date(targetYear, targetMonth, i);
                const dayStr = dateObj.toLocaleString('default', { weekday: 'short' });
                const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
                calendarTemplate.push({
                    day: `${monthName} ${i} (${dayStr})`,
                    shift: isWeekend ? 'Off' : 'Day Shift'
                });
            }

            for (const m of members) {
                allSchedules[m.name] = calendarTemplate;
            }

            return res.json({ team, schedules: allSchedules, type: generationType });
        }

        if (!GROQ_API_KEY) return res.status(500).json({ error: 'GROQ_API_KEY missing.' });

        const daysDescriptor = 'a 7-day weekly roster';
        const numDays = 7;
        
        const batchSize = 8; 
        const groq = new Groq({ apiKey: GROQ_API_KEY });

        for (let i = 0; i < members.length; i += batchSize) {
            const batch = members.slice(i, i + batchSize);
            const memberNames = batch.map(m => m.name).join(', ');
            
            const prompt = `You are a professional enterprise shift planner and optimization engine for an elite IT operations team.
Team: ${team}
Members in this batch: ${memberNames}

Generate ${daysDescriptor} for EACH member.

ENTERPRISE SCHEDULING RULES MUST BE FOLLOWED WITH 100% ACCURACY:
1. OVERALL COVERAGE: Day Shift is the default. "Night Shift" should be assigned to a strict minimum (1-2 people maximum per team at a time).
2. STRICT WEEKLY ROTATION (NO DAILY FLIPPING): If someone is assigned to "Night Shift", they MUST do it for an entire continuous block of 5 days (e.g., their whole work week). DO NOT alternate a single person between Day and Night shift in the same week. After their 5-day Night block, they rotate back to Day Shift for subsequent weeks.
3. ON-CALL/WEEKEND SUPPORT: On weekends (Saturdays/Sundays or Day 6/7 equivalents), configure weekend coverage. Use exactly these labels for weekend support: "Weekend Support", "Available on call", "Backup", or "Escalation Support".
4. FIVE-DAY LIMIT: No employee can work more than 5 days in any rolling 7-day period. They MUST get exactly 2 "Off" status days per 7 days.
5. RECOVERY CAUTION: After a week of Night Shifts, their mandatory "Off" days must follow immediately to ensure recovery. 
6. ALLOWED SHIFTS/STATUSES: "Day Shift", "Night Shift", "Off", "Available on call", "Backup", "Weekend Support", "Escalation Support", "Leave".

OUTPUT FORMAT:
Respond ONLY with a valid JSON object where keys are member names, and values are arrays of exactly ${numDays} {day, shift} objects.
Example array element: {"day": "Day 1 (Mon)", "shift": "Day Shift"}
Calculate the day names assuming Day 1 is a Monday (e.g. Day 1 (Mon), Day 2 (Tue), Day 3 (Wed)).
Do not include markdown blocks around the JSON object. OUTPUT JSON ONLY.`;

            const completion = await groq.chat.completions.create({
                messages: [{ role: 'user', content: prompt }],
                model: GROQ_MODEL,
                temperature: 0.1, // Slight temp for strict balancing logic
                max_tokens: 6000,
                response_format: { type: 'json_object' }
            });

            const raw = completion.choices[0]?.message?.content?.trim();
            try {
                const jsonMatch = raw.match(/\{[\s\S]*\}/);
                if (!jsonMatch) throw new Error('No JSON output from AI');
                const batchSchedules = JSON.parse(jsonMatch[0]);
                Object.assign(allSchedules, batchSchedules);
            } catch (pErr) {
                console.error('[Groq JSON Parse Error] Raw:', raw);
                throw new Error(`AI returned invalid JSON validation error for batch starting with ${batch[0].name}`);
            }
        }

        res.json({ team, schedules: allSchedules, type: generationType });
    } catch (err) {
        console.error('[AI Roster Error]', err);
        res.status(500).json({ error: err.message });
    }
});

// POST /api/roster/apply-bulk — Persist list of generated schedules
router.post('/apply-bulk', async (req, res, next) => {
    try {
        const { results } = req.body; // Array of {name, team, schedule}
        if (!Array.isArray(results)) return res.status(400).json({ error: 'Invalid results format.' });

        const saved = [];
        for (const item of results) {
            const member = await rosterService.upsertWithSchedule(item.name, item.team, item.schedule);
            saved.push(member);
        }

        res.json({ message: `Successfully persisted ${saved.length} roster schedules.`, saved });
    } catch (err) { next(err); }
});

// POST /api/roster/validate-schedule — Enterprise Conflict Detection
router.post('/validate-schedule', async (req, res, next) => {
    try {
        const { schedules } = req.body;
        if (!schedules) return res.status(400).json({ error: 'Schedules data required.' });

        const conflicts = [];
        
        Object.entries(schedules).forEach(([name, schedule]) => {
           let nightStreak = 0;
           let workDays = 0;
           for(let i=0; i<schedule.length; i++) {
               const shift = schedule[i].shift;
               const isWork = !['Off', 'Leave', 'Sick Leave'].includes(shift);
               if(isWork) workDays++;
               else workDays = 0;

               if(workDays > 5) {
                   conflicts.push({ type: 'Fatigue Risk', name, day: schedule[i].day, message: 'Working more than 5 consecutive days' });
                   workDays = 0; 
               }

               if(shift === 'Night Shift') {
                   nightStreak++;
               } else {
                   if(nightStreak > 0 && isWork) {
                       conflicts.push({ type: 'Recovery Violation', name, day: schedule[i].day, message: 'Worked shift immediately after night shift without recovery' });
                   }
                   nightStreak = 0;
               }
           }
        });

        const daysCount = Object.values(schedules)[0]?.length || 0;
        for(let i=0; i<daysCount; i++) {
            let dayStaff = 0;
            let supportStaff = 0;
            
            const dayName = Object.values(schedules)[0][i]?.day || `Day ${i+1}`;

            Object.values(schedules).forEach(sched => {
                const shift = sched[i]?.shift;
                if(shift === 'Day Shift') dayStaff++;
                if(['Weekend Support', 'On Call', 'Backup', 'Emergency Support', 'Escalation Support'].includes(shift)) supportStaff++;
            });

            const isWeekend = dayName.toLowerCase().includes('saturday') || dayName.toLowerCase().includes('sunday') || ((i + 1) % 7 === 6 || (i + 1) % 7 === 0);

            if(isWeekend && supportStaff === 0) {
                 conflicts.push({ type: 'Critical Shortage', day: dayName, message: 'No Weekend/On-Call support assigned for this team' });
            }
            if(!isWeekend && dayStaff === 0) {
                 conflicts.push({ type: 'Critical Shortage', day: dayName, message: 'No Day Shift staff assigned' });
            }
        }

        res.json({ valid: conflicts.length === 0, conflicts });
    } catch (err) { next(err); }
});

export default router;
