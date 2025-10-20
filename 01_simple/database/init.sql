-- Database Initialization Script for Items Table
-- This script creates the schema for our demo application
-- It will run automatically when PostgreSQL starts for the first time

-- Purpose: This table stores user-submitted items with timestamps
-- Why UUID for ID: UUIDs are globally unique and don't require coordination
--                  between multiple API instances (important for horizontal scaling)
-- Why TIMESTAMP: Allows us to sort items chronologically and use as Redis score
-- Why NOT NULL on text: Every item must have content - business logic requirement

CREATE TABLE IF NOT EXISTS items (
    -- Primary key: UUID v4 provides globally unique identifiers
    -- Benefits: No auto-increment conflicts when scaling, better for distributed systems
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Item content: VARCHAR with reasonable limit to prevent abuse
    -- NOT NULL constraint ensures data integrity at database level
    text VARCHAR(500) NOT NULL,

    -- Timestamp: Tracks when item was created
    -- DEFAULT CURRENT_TIMESTAMP: Automatically set by database, reduces application logic
    -- Used for sorting items and as score in Redis sorted set
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create index on created_at for faster sorting queries
-- Why: Our GET /api/items endpoint retrieves items ordered by creation time
-- This index dramatically speeds up ORDER BY created_at queries
CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at DESC);

-- Note: In a real production system, you'd also want:
-- 1. Additional indexes based on query patterns
-- 2. Constraints for data validation
-- 3. Audit columns (updated_at, updated_by, etc.)
-- 4. Proper migration system instead of CREATE IF NOT EXISTS
-- For this demo, we keep it simple to focus on Docker/K8s concepts
