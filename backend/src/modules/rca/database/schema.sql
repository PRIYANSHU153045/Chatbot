-- RCA Module Schema

-- Main RCA reports table
CREATE TABLE IF NOT EXISTS rca_reports (
    id          SERIAL PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    category    VARCHAR(100) NOT NULL,
    severity    VARCHAR(50) NOT NULL,
    status      VARCHAR(50) DEFAULT 'Draft', -- Draft, Pending Approval, Approved, Rejected
    description TEXT,
    root_cause  TEXT,
    impact      TEXT,
    incident_date TIMESTAMPTZ,
    detection_date TIMESTAMPTZ,
    resolution_date TIMESTAMPTZ,
    detection_method VARCHAR(100),
    why1 TEXT, why2 TEXT, why3 TEXT, why4 TEXT, why5 TEXT,
    corrective_actions JSONB DEFAULT '[]',
    created_by  VARCHAR(100),
    approved_by VARCHAR(100),
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- RCA Comments table
CREATE TABLE IF NOT EXISTS rca_comments (
    id          SERIAL PRIMARY KEY,
    rca_id      INTEGER REFERENCES rca_reports(id) ON DELETE CASCADE,
    author      VARCHAR(100) NOT NULL,
    comment     TEXT NOT NULL,
    type        VARCHAR(50) DEFAULT 'comment', -- comment, approval, rejection
    created_at  TIMESTAMPTZ DEFAULT NOW()
);
