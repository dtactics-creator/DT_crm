import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { TaskReportData } from '../types';

export interface TaskReportFilters {
  from?: string;
  to?: string;
  employee_id?: string;
  project_id?: string;
}

export function useTaskReports(filters: TaskReportFilters = {}, enabled = true) {
  const qs = new URLSearchParams();
  if (filters.from) qs.set('from', filters.from);
  if (filters.to) qs.set('to', filters.to);
  if (filters.employee_id) qs.set('employee_id', filters.employee_id);
  if (filters.project_id) qs.set('project_id', filters.project_id);

  const queryStr = qs.toString();
  return useQuery<TaskReportData>({
    queryKey: ['task_reports', filters],
    queryFn: () => api.get<TaskReportData>(`/api/task-reports${queryStr ? `?${queryStr}` : ''}`),
    enabled,
  });
}

