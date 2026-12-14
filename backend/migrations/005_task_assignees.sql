-- Database Migration: Multiple Assignees (Team Tasks)
CREATE TABLE IF NOT EXISTS dt_task_assignees (
    task_id UUID NOT NULL REFERENCES dt_tasks(id) ON DELETE CASCADE,
    employee_id UUID NOT NULL REFERENCES crm_employees(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    PRIMARY KEY (task_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_task_assignees_employee_id ON dt_task_assignees(employee_id);

