/**
 * automation.js
 * AWS automation request routes.
 */

import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { createS3Bucket, createECRRepo, provisionEC2, manageAccess, getRequestStatus, listRequests } from '../services/awsService.js';

const router = Router();

function getUserFromToken(req) {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) return 'anonymous';
    try {
        const decoded = jwt.verify(auth.split(' ')[1], process.env.JWT_SECRET || 'icici_lombard_helpdesk_secret_2025');
        return decoded.username;
    } catch {
        return 'anonymous';
    }
}

// POST /api/automation/s3 — Create S3 bucket
router.post('/s3', (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = createS3Bucket({ ...req.body, requestedBy });
    res.status(201).json(result);
});

// POST /api/automation/ecr — Create ECR repository
router.post('/ecr', (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = createECRRepo({ ...req.body, requestedBy });
    res.status(201).json(result);
});

// POST /api/automation/ec2 — Provision EC2 instance
router.post('/ec2', (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = provisionEC2({ ...req.body, requestedBy });
    res.status(201).json(result);
});

// POST /api/automation/access — Manage user access
router.post('/access', (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = manageAccess({ ...req.body, requestedBy });
    res.status(201).json(result);
});

// GET /api/automation/requests — List all requests for the user
router.get('/requests', (req, res) => {
    const username = getUserFromToken(req);
    const reqs = listRequests(username);
    res.json({ requests: reqs });
});

// GET /api/automation/requests/:id — Get specific request
router.get('/requests/:id', (req, res) => {
    const result = getRequestStatus(req.params.id);
    if (!result) return res.status(404).json({ error: 'Request not found.' });
    res.json(result);
});

export default router;
