-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Drop existing table if re-initializing
DROP TABLE IF EXISTS documents;

-- Documents table stores chunked text with embeddings
CREATE TABLE documents (
    id          SERIAL PRIMARY KEY,
    filename    TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    chunk_text  TEXT NOT NULL,
    embedding   vector(384),         -- all-MiniLM-L6-v2 outputs 384 dimensions
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- IVFFlat index for approximate nearest-neighbor search
-- lists should be ~ sqrt(num_rows). Start with 1 for small sets; increase as data grows.
CREATE INDEX ON documents USING ivfflat (embedding vector_cosine_ops) WITH (lists = 1);

-- Helpful view to inspect ingested data
CREATE OR REPLACE VIEW document_summary AS
SELECT
    filename,
    COUNT(*) AS total_chunks,
    MAX(created_at) AS ingested_at
FROM documents
GROUP BY filename
ORDER BY ingested_at DESC;

-- ════════════════════════════════════════════════════════════════
--  ROSTER TABLE
-- ════════════════════════════════════════════════════════════════
DROP TABLE IF EXISTS roster;

CREATE TABLE roster (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    team        VARCHAR(100) NOT NULL,
    phone       VARCHAR(50)  DEFAULT '',
    shift       VARCHAR(50)  DEFAULT 'Day (9AM-6PM)',
    schedule    JSONB        DEFAULT '[]',
    created_at  TIMESTAMPTZ  DEFAULT NOW()
);

-- Seed demo data
INSERT INTO roster (name, team, phone, shift) VALUES
    ('Rajesh Kumar',   'DBA',              '+91 98765 43210', 'Day (9AM-6PM)'),
    ('Priya Singh',    'Cloud Network',    '+91 98765 43211', 'Day (9AM-6PM)'),
    ('Amit Shah',      'Cloud Operation',  '+91 98765 43212', 'Day (9AM-6PM)'),
    ('Sneha Patel',    'AWS Support',      '+91 98765 43213', 'Night (10PM-7AM)'),
    ('Vikram Nair',    'EKS Support',      '+91 98765 43214', 'Day (9AM-6PM)'),
    ('Meera Joshi',    'DBA',              '+91 98765 43215', 'Rotational'),
    ('Arjun Reddy',    'DevSecOps',        '+91 98765 43216', 'Day (9AM-6PM)'),
    ('Kavitha Menon',  'Azure Support',    '+91 98765 43217', 'Night (10PM-7AM)');
