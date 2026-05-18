/**
 * teamController.js
 * Handles all HTTP logic for the /api/teams routes.
 * Delegates DB work to teamService.
 */

import * as teamService from '../services/teamService.js';

/** GET /api/teams — list all teams with member counts */
export async function listTeams(req, res, next) {
    try {
        const teams = await teamService.getAllTeams();
        res.json({ teams });
    } catch (err) { next(err); }
}

/** GET /api/teams/:id — single team + its members */
export async function getTeam(req, res, next) {
    try {
        const team = await teamService.getTeamWithMembers(req.params.id);
        if (!team) return res.status(404).json({ error: 'Team not found.' });
        res.json({ team });
    } catch (err) { next(err); }
}

/** GET /api/teams/names — flat list of team name strings (for dropdowns) */
export async function getTeamNames(req, res, next) {
    try {
        const names = await teamService.getTeamNames();
        res.json({ teams: names });
    } catch (err) { next(err); }
}

/** POST /api/teams — create a new team */
export async function createTeam(req, res, next) {
    try {
        const { name, description } = req.body;
        if (!name || !name.trim()) return res.status(400).json({ error: 'Team name is required.' });
        const team = await teamService.createTeam(name, description);
        res.status(201).json({ team });
    } catch (err) {
        if (err.code === '23505') return res.status(409).json({ error: 'A team with this name already exists.' });
        next(err);
    }
}

/** PUT /api/teams/:id — rename / update description */
export async function updateTeam(req, res, next) {
    try {
        const team = await teamService.updateTeam(req.params.id, req.body);
        res.json({ team });
    } catch (err) {
        if (err.message === 'Team not found.') return res.status(404).json({ error: err.message });
        next(err);
    }
}

/** DELETE /api/teams/:id — remove a custom team */
export async function deleteTeam(req, res, next) {
    try {
        await teamService.deleteTeam(req.params.id);
        res.json({ message: 'Team deleted.' });
    } catch (err) {
        if (err.message.includes('not found') || err.message.includes('Default') || err.message.includes('member')) {
            return res.status(400).json({ error: err.message });
        }
        next(err);
    }
}
