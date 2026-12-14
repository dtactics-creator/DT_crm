import { useState, useMemo, useRef, useEffect } from 'react';
import { Plus, CheckSquare, SlidersHorizontal, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import PageHeader from '../components/layout/PageHeader';
import Button from '../components/ui/Button';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FilterBar from '../components/ui/FilterBar';
import Input from '../components/ui/Input';
import { MultiSelect, SearchableSelect } from '../components/ui/SearchableSelect';
import TaskList from '../components/tasks/TaskList';
import TaskForm, { type TaskFormValues } from '../components/tasks/TaskForm';
import TaskDetail from '../components/tasks/TaskDetail';
import TaskUpdateModal from '../components/tasks/TaskUpdateModal';
import { useTasks, useCreateTask, useUpdateTask, useDeleteTask, useCreateTaskUpdate, type TaskFilters } from '../hooks/useTasks';
import { useProjects } from '../hooks/useProjects';
import { useEmployees } from '../hooks/useEmployees';
import { useClients } from '../hooks/useClients';
import { useMasters, toOptions } from '../hooks/useMasters';
import { usePermissions } from '../contexts/PermissionContext';
import { cn } from '../lib/utils';
import type { Task } from '../types';

type ScopeTab = 'all' | 'my_tasks' | 'team_tasks';

export default function Tasks() {
  const { can } = usePermissions();
  const { data: masters } = useMasters();
  const { data: projects } = useProjects();
  const { data: employees } = useEmployees();
  const { data: clients } = useClients();

  const [scope, setScope] = useState<ScopeTab>('all');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!filtersOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (filtersRef.current && !filtersRef.current.contains(e.target as Node)) {
        setFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [filtersOpen]);
  const [clientFilter, setClientFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string[]>([]);
  const [moduleFilter, setModuleFilter] = useState<string[]>([]);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [dueDateFilter, setDueDateFilter] = useState('');

  const queryFilters: TaskFilters = useMemo(
    () => ({
      scope,
      project_id: projectFilter || undefined,
      assigned_employee_id: employeeFilter || undefined,
    }),
    [scope, projectFilter, employeeFilter]
  );

  const { data: rawTasks, isLoading } = useTasks(queryFilters);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const createTaskUpdate = useCreateTaskUpdate();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [workUpdateTask, setWorkUpdateTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);

  // Client-side filtering for search, client, status, priority, module, due date
  const filteredTasks = useMemo(() => {
    return (rawTasks || []).filter((t) => {
      const q = search.toLowerCase();
      const matchQ =
        !q ||
        [t.title, t.task_no ?? '', t.project?.project_name ?? '', t.project?.client ?? '', t.description ?? ''].some(
          (x) => x.toLowerCase().includes(q)
        );

      const taskClient = (t.project?.client || '').toLowerCase();
      const selectedClientObj = clients?.find((c) => c.id === clientFilter || c.company_name === clientFilter);
      const targetClientName = (selectedClientObj?.company_name || clientFilter).toLowerCase();

      const matchClient = !clientFilter || (taskClient && (taskClient === targetClientName || taskClient.includes(targetClientName)));
      const matchStatus = statusFilter.length === 0 || statusFilter.includes(t.status);
      const matchPriority = priorityFilter.length === 0 || priorityFilter.includes(t.priority);
      const matchModule = moduleFilter.length === 0 || moduleFilter.includes(t.module ?? '');
      const matchDueDate = !dueDateFilter || (t.due_date ? t.due_date.slice(0, 10) === dueDateFilter : false);

      return matchQ && matchClient && matchStatus && matchPriority && matchModule && matchDueDate;
    });
  }, [rawTasks, search, clientFilter, statusFilter, priorityFilter, moduleFilter, dueDateFilter, clients]);

  const handleSaveTask = async (v: TaskFormValues) => {
    const payload = {
      ...(v.id ? { id: v.id } : {}),
      task_no: v.task_no || undefined,
      project_id: v.project_id,
      title: v.title,
      description: v.description || null,
      module: v.module || null,
      assigned_employee_id: v.assigned_employee_ids[0] || v.assigned_employee_id || null,
      assigned_employee_ids: v.assigned_employee_ids,
      status: v.status || 'assigned',
      priority: v.priority || 'medium',
      start_date: v.start_date || null,
      due_date: v.due_date || null,
      scheduled_date: v.start_date || null,
      start_time: v.start_time || null,
      end_time: v.end_time || null,
      estimated_hours: v.estimated_hours ? Number(v.estimated_hours) : 0,
      additional_notes: v.additional_notes || null,
      attachments: v.attachments || [],
    };

    if (v.id) {
      await updateTask.mutateAsync(payload);
    } else {
      await createTask.mutateAsync(payload);
    }
    setIsFormOpen(false);
    setEditingTask(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTask) return;
    await deleteTask.mutateAsync(deletingTask.id);
    setDeletingTask(null);
    if (selectedTask?.id === deletingTask.id) setSelectedTask(null);
  };

  const clientOptions = (clients || []).map((c) => ({ value: c.company_name || c.id, label: c.company_name || c.customer_name || 'Client' }));
  const projectOptions = (projects || []).map((p) => ({ value: p.id, label: p.project_name }));
  const employeeOptions = (employees || [])
    .filter((e) => e.status === 'active')
    .map((e) => ({ value: e.id, label: e.employee_name }));

  const handleExportTasks = () => {
    const rows = filteredTasks.map((t) => ({
      'Task No': t.task_no || '',
      Title: t.title,
      Project: t.project?.project_name || '',
      Client: t.project?.client || '',
      Module: t.module || '',
      'Assigned To': t.assigned_employees?.length
        ? t.assigned_employees.map((e) => e.employee_name).join(', ')
        : t.assigned_employee?.employee_name || '',
      Priority: t.priority,
      Status: t.status,
      'Start Date': t.start_date || '',
      'Due Date': t.due_date || '',
      'Start Time': t.start_time ? t.start_time.slice(0, 5) : '',
      'End Time': t.end_time ? t.end_time.slice(0, 5) : '',
      'Estimated Hours': t.estimated_hours || 0,
      'Logged Hours': t.logged_hours ?? 0,
    }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Tasks');
    XLSX.writeFile(wb, `tasks-report-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1500px] mx-auto">
      <PageHeader
        title="Tasks"
        subtitle="Manage and track work execution across all project engagements."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={handleExportTasks} disabled={filteredTasks.length === 0}>
              Download
            </Button>
            {can('tasks.create') && (
              <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setEditingTask(null); setIsFormOpen(true); }}>
                New Task
              </Button>
            )}
          </div>
        }
      />

      {/* Scope Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-app mb-6 pb-2">
        {[
          { key: 'all', label: 'All Tasks' },
          { key: 'my_tasks', label: 'My Tasks' },
          { key: 'team_tasks', label: 'Team Tasks' },
        ].map((tab) => {
          const active = scope === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setScope(tab.key as ScopeTab)}
              className={cn(
                'px-4 h-9 text-sm font-semibold rounded-lg transition-colors',
                active
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-600/15 dark:text-brand-300'
                  : 'text-muted-fg hover:text-base-fg hover:bg-surface-2'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search tasks, task no, projects…"
        filters={
          <div className="relative" ref={filtersRef}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFiltersOpen((o) => !o)}
              className="flex items-center gap-2 whitespace-nowrap"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
              {(clientFilter || projectFilter || moduleFilter.length > 0 || employeeFilter || statusFilter.length > 0 || priorityFilter.length > 0 || dueDateFilter) && (
                <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-brand-600 text-white">
                  {[
                    clientFilter ? 1 : 0,
                    projectFilter ? 1 : 0,
                    moduleFilter.length > 0 ? 1 : 0,
                    employeeFilter ? 1 : 0,
                    statusFilter.length > 0 ? 1 : 0,
                    priorityFilter.length > 0 ? 1 : 0,
                    dueDateFilter ? 1 : 0,
                  ].reduce((a, b) => a + b, 0)}
                </span>
              )}
            </Button>

            {filtersOpen && (
              <div className="absolute right-0 mt-2 w-[320px] sm:w-[460px] bg-surface border border-app rounded-2xl shadow-xl p-4 z-50 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-app">
                  <span className="text-xs font-bold uppercase tracking-wider text-subtle-fg">Filter Tasks</span>
                  <button
                    type="button"
                    onClick={() => {
                      setClientFilter('');
                      setProjectFilter('');
                      setModuleFilter([]);
                      setEmployeeFilter('');
                      setStatusFilter([]);
                      setPriorityFilter([]);
                      setDueDateFilter('');
                    }}
                    className="text-xs font-semibold text-brand-600 hover:underline"
                  >
                    Clear all
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-fg mb-1">Client</label>
                    <SearchableSelect
                      value={clientFilter}
                      onChange={setClientFilter}
                      options={clientOptions}
                      placeholder="All Clients"
                      clearable
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted-fg mb-1">Project</label>
                    <SearchableSelect
                      value={projectFilter}
                      onChange={setProjectFilter}
                      options={projectOptions}
                      placeholder="All Projects"
                      clearable
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted-fg mb-1">Module</label>
                    <MultiSelect
                      values={moduleFilter}
                      onChange={setModuleFilter}
                      options={toOptions(masters, 'task_module')}
                      placeholder="All Modules"
                    />
                  </div>

                  {scope !== 'my_tasks' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-muted-fg mb-1">Assigned To</label>
                      <SearchableSelect
                        value={employeeFilter}
                        onChange={setEmployeeFilter}
                        options={employeeOptions}
                        placeholder="All Assigned"
                        clearable
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-muted-fg mb-1">Status</label>
                    <MultiSelect
                      values={statusFilter}
                      onChange={setStatusFilter}
                      options={toOptions(masters, 'task_status')}
                      placeholder="All Statuses"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-muted-fg mb-1">Priority</label>
                    <MultiSelect
                      values={priorityFilter}
                      onChange={setPriorityFilter}
                      options={toOptions(masters, 'task_priority')}
                      placeholder="All Priorities"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-muted-fg mb-1">Due Date</label>
                    <Input
                      type="date"
                      value={dueDateFilter}
                      onChange={(e) => setDueDateFilter(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-app">
                  <Button type="button" size="sm" onClick={() => setFiltersOpen(false)}>
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        }
      />

      <div className="bg-surface border border-app rounded-2xl card-shadow mt-6">
        {isLoading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-6 w-6 text-subtle-fg" />}
            title={search || statusFilter.length || projectFilter || clientFilter || dueDateFilter ? 'No matching tasks' : 'No tasks created yet'}
            description={
              search || statusFilter.length || projectFilter || clientFilter || dueDateFilter
                ? 'Try adjusting your search or filters.'
                : 'Create tasks inside a project or click "New Task" above.'
            }
            action={
              can('tasks.create') ? (
                <Button icon={<Plus className="h-4 w-4" />} onClick={() => { setEditingTask(null); setIsFormOpen(true); }}>
                  New Task
                </Button>
              ) : null
            }
          />
        ) : (
          <TaskList
            tasks={filteredTasks}
            masters={masters}
            onTaskClick={(t) => setSelectedTask(t)}
            onEdit={(t) => { setEditingTask(t); setIsFormOpen(true); }}
            onDelete={(t) => setDeletingTask(t)}
            onWorkUpdate={(t) => setWorkUpdateTask(t)}
            stickyHeader
          />
        )}
      </div>

      {/* Task Creation Drawer */}
      <TaskForm
        open={isFormOpen}
        onClose={() => { setIsFormOpen(false); setEditingTask(null); }}
        initial={editingTask}
        projects={projects}
        employees={employees}
        masters={masters}
        onSubmit={handleSaveTask}
        saving={createTask.isPending || updateTask.isPending}
      />

      {/* Task Detail Drawer */}
      <TaskDetail
        open={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        masters={masters}
        onEdit={() => { setEditingTask(selectedTask); setIsFormOpen(true); }}
        onDelete={() => setDeletingTask(selectedTask)}
        onWorkUpdate={() => setWorkUpdateTask(selectedTask)}
      />

      {/* Work Update Modal */}
      <TaskUpdateModal
        open={!!workUpdateTask}
        onClose={() => setWorkUpdateTask(null)}
        task={workUpdateTask}
        masters={masters}
        saving={createTaskUpdate.isPending}
        onSubmit={async (data) => {
          await createTaskUpdate.mutateAsync(data);
          setWorkUpdateTask(null);
        }}
      />

      {/* Confirm Task Deletion */}
      <ConfirmDialog
        open={!!deletingTask}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Task"
        message={`Are you sure you want to delete task "${deletingTask?.title}"?`}
        loading={deleteTask.isPending}
      />
    </div>
  );
}

