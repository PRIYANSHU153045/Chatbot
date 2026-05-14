/**
 * awsService.js
 * Mock AWS automation service.
 * Returns simulated responses. Replace with real AWS SDK calls in production.
 * 
 * Production swap: Use @aws-sdk/client-s3, @aws-sdk/client-ecr, @aws-sdk/client-ec2
 */

import crypto from 'crypto';

// ── In-Memory Request Tracking ──────────────────────────────────────────────
const requests = new Map();

function generateId(prefix) {
    return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

/**
 * Simulate S3 bucket creation.
 */
export function createS3Bucket({ bucketName, region, environment, requestedBy }) {
    const id = generateId('s3');
    const result = {
        requestId: id,
        service: 'S3',
        action: 'CreateBucket',
        status: 'Provisioned',
        details: {
            bucketName: `icici-${environment?.toLowerCase() || 'dev'}-${bucketName}`,
            region: region || 'ap-south-1',
            environment: environment || 'DEV',
            arn: `arn:aws:s3:::icici-${environment?.toLowerCase() || 'dev'}-${bucketName}`,
            versioning: true,
            encryption: 'AES-256'
        },
        requestedBy,
        createdAt: new Date().toISOString(),
        message: `S3 bucket "icici-${environment?.toLowerCase() || 'dev'}-${bucketName}" has been created successfully in ${region || 'ap-south-1'}.`
    };
    requests.set(id, result);
    console.log(`[AWS] S3 bucket created: ${result.details.bucketName}`);
    return result;
}

/**
 * Simulate ECR repository creation.
 */
export function createECRRepo({ repoName, environment, requestedBy }) {
    const id = generateId('ecr');
    const result = {
        requestId: id,
        service: 'ECR',
        action: 'CreateRepository',
        status: 'Provisioned',
        details: {
            repositoryName: `icici/${repoName}`,
            repositoryUri: `123456789.dkr.ecr.ap-south-1.amazonaws.com/icici/${repoName}`,
            environment: environment || 'DEV',
            scanOnPush: true,
            imageTagMutability: 'IMMUTABLE'
        },
        requestedBy,
        createdAt: new Date().toISOString(),
        message: `ECR repository "icici/${repoName}" created. Push images to: 123456789.dkr.ecr.ap-south-1.amazonaws.com/icici/${repoName}`
    };
    requests.set(id, result);
    console.log(`[AWS] ECR repo created: icici/${repoName}`);
    return result;
}

/**
 * Simulate EC2 instance provisioning.
 */
export function provisionEC2({ instanceType, os, environment, vpc, requestedBy }) {
    const id = generateId('ec2');
    const instanceId = `i-${crypto.randomBytes(8).toString('hex')}`;
    const result = {
        requestId: id,
        service: 'EC2',
        action: 'RunInstances',
        status: 'Pending Approval',
        details: {
            instanceId,
            instanceType: instanceType || 't3.medium',
            os: os || 'Amazon Linux 2',
            environment: environment || 'DEV',
            vpc: vpc || 'vpc-default',
            privateIp: `10.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
            securityGroup: 'sg-default',
            keyPair: `icici-${environment?.toLowerCase() || 'dev'}-key`
        },
        requestedBy,
        createdAt: new Date().toISOString(),
        message: `EC2 instance request submitted. Instance type: ${instanceType || 't3.medium'}, OS: ${os || 'Amazon Linux 2'}. Awaiting manager approval.`
    };
    requests.set(id, result);
    console.log(`[AWS] EC2 provisioning requested: ${instanceType || 't3.medium'}`);
    return result;
}

/**
 * Simulate IAM access management.
 */
export function manageAccess({ action, username, service, role, requestedBy }) {
    const id = generateId('iam');
    const result = {
        requestId: id,
        service: 'IAM',
        action: action === 'remove' ? 'RemoveAccess' : 'GrantAccess',
        status: action === 'remove' ? 'Completed' : 'Pending Approval',
        details: {
            targetUser: username,
            targetService: service,
            role: role || 'ReadOnly',
            action: action === 'remove' ? 'De-induction' : 'Induction'
        },
        requestedBy,
        createdAt: new Date().toISOString(),
        message: action === 'remove'
            ? `Access for ${username} to ${service} has been revoked.`
            : `Access request for ${username} to ${service} (${role || 'ReadOnly'}) submitted for approval.`
    };
    requests.set(id, result);
    console.log(`[AWS] Access ${action}: ${username} → ${service}`);
    return result;
}

/**
 * Get request status by ID.
 */
export function getRequestStatus(requestId) {
    return requests.get(requestId) || null;
}

/**
 * List all requests for a user.
 */
export function listRequests(username) {
    return Array.from(requests.values())
        .filter(r => r.requestedBy === username)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
