-- Create event_options table to store customizable options for each event
CREATE TABLE event_options (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    option_text TEXT NOT NULL,
    option_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES group_events(id) ON DELETE CASCADE
);

-- Create index for better performance
CREATE INDEX idx_event_options_event_id ON event_options(event_id);

-- Update event_responses table to reference event_options instead of hardcoded responses
-- First, create a new table with the updated structure
CREATE TABLE event_responses_new (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    option_id TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES group_events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (option_id) REFERENCES event_options(id) ON DELETE CASCADE,
    UNIQUE(event_id, user_id)
);

-- Drop the old event_responses table
DROP TABLE event_responses;

-- Rename the new table
ALTER TABLE event_responses_new RENAME TO event_responses;

-- Create index for better performance
CREATE INDEX idx_event_responses_event_id ON event_responses(event_id);
CREATE INDEX idx_event_responses_user_id ON event_responses(user_id);
