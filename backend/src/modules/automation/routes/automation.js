import { Router } from 'express';
import * as automationController from '../controllers/automationController.js';

const router = Router();

// POST /api/automation/s3 — Create S3 bucket
router.post('/s3', automationController.createS3Bucket);

// POST /api/automation/ecr — Create ECR repository
router.post('/ecr', automationController.createECRRepo);

// POST /api/automation/ec2 — Provision EC2 instance
router.post('/ec2', automationController.provisionEC2);

// POST /api/automation/access — Manage user access
router.post('/access', automationController.manageAccess);

// GET /api/automation/requests — List all requests for the user
router.get('/requests', automationController.listRequests);

// GET /api/automation/requests/:id — Get specific request
router.get('/requests/:id', automationController.getRequestStatus);

export default router;
