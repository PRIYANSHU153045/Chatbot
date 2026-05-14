import jwt from 'jsonwebtoken';
import * as awsService from '../../../common/services/awsService.js';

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

export const createS3Bucket = (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = awsService.createS3Bucket({ ...req.body, requestedBy });
    res.status(201).json(result);
};

export const createECRRepo = (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = awsService.createECRRepo({ ...req.body, requestedBy });
    res.status(201).json(result);
};

export const provisionEC2 = (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = awsService.provisionEC2({ ...req.body, requestedBy });
    res.status(201).json(result);
};

export const manageAccess = (req, res) => {
    const requestedBy = getUserFromToken(req);
    const result = awsService.manageAccess({ ...req.body, requestedBy });
    res.status(201).json(result);
};

export const listRequests = (req, res) => {
    const username = getUserFromToken(req);
    const reqs = awsService.listRequests(username);
    res.json({ requests: reqs });
};

export const getRequestStatus = (req, res) => {
    const result = awsService.getRequestStatus(req.params.id);
    if (!result) return res.status(404).json({ error: 'Request not found.' });
    res.json(result);
};
