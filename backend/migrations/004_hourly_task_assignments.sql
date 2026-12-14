-- Database Migration: Hourly Task Assignments & Time Logs
ALTER TABLE dt_tasks
  ADD COLUMN IF NOT EXISTS scheduled_date DATE,
  ADD COLUMN IF NOT EXISTS start_time TIME,
  ADD COLUMN IF NOT EXISTS end_time TIME;

CREATE INDEX IF NOT EXISTS idx_tasks_scheduled_date ON dt_tasks(scheduled_date);

CREATE TABLE IF NOT EXISTS dt_task_time_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES dt_tasks(id) ON DELETE CASCADE,
    employee_id UUID REFERENCES crm_employees(id) ON DELETE SET NULL,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    start_time TIME,
    end_time TIME,
    hours NUMERIC(6, 2) NOT NULL CHECK (hours > 0),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_task_time_logs_task_id ON dt_task_time_logs(task_id);
CREATE INDEX IF NOT EXISTS idx_task_time_logs_employee_date ON dt_task_time_logs(employee_id, log_date);

