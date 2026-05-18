/**
 * teams.js — /api/teams router
 * All team management endpoints (CRUD + member listing).
 */

import { Router } from 'express';
import * as teamController from '../controllers/teamController.js';

const router = Router();

// GET  /api/teams          → all teams + member counts
router.get('/',        teamController.listTeams);

// GET  /api/teams/names    → flat name array for dropdowns
router.get('/names',   teamController.getTeamNames);

// GET  /api/teams/:id      → single team + members
router.get('/:id',     teamController.getTeam);

// POST /api/teams          → create team
router.post('/',       teamController.createTeam);

// PUT  /api/teams/:id      → rename / update description
router.put('/:id',     teamController.updateTeam);

// DELETE /api/teams/:id    → delete custom team
router.delete('/:id',  teamController.deleteTeam);

export default router;
