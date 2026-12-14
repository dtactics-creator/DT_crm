import { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, Legend,
} from 'recharts';
import { Clock, Calendar, CheckCircle2, Gauge, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { ChartCard, ChartTooltip, useChartColors } from '../charts/ChartKit';
import Button from '../ui/Button';
import Skeleton from '../ui/Skeleton';
import Input from '../ui/Input';
import { SearchableSelect } from '../ui/SearchableSelect';
import { useTaskReports } from '../../hooks/useTaskReports';
import { useEmployees } from '../../hooks/useEmployees';
import { useProjects } from '../../hooks/useProjects';
import { formatDate } from '../../lib/utils';

export default function HourlyTaskReports() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [projectId, setProjectId] = useState('');

  const { data, isLoading } = useTaskReports({
    from: from || undefined,
    to: to || undefined,
    employee_id: employeeId || undefined,
    project_id: projectId || undefined,
  });

  const { data: employees } = useEmployees();
  const { data: projects } = useProjects();
  const c = useChartColors();

  const empOpts = [
    { value: '', label: 'All Employees' },
    ...(employees || []).map((e) => ({ value: e.id, label: e.employee_name })),
  ];
  const projOpts = [
    { value: '', label: 'All Projects' },
    ...(projects || []).map((p) => ({ value: p.id, label: p.project_name })),
  ];

  const kpis = data
    ? [
        { label: 'Scheduled Hours', value: `${data.summary.scheduledHours}h`, icon: Calendar, tone: '#3366ff' },
        { label: 'Estimated Hours', value: `${data.summary.estimatedHours}h`, icon: Clock, tone: '#8b5cf6' },
        { label: 'Logged Hours', value: `${data.summary.loggedHours}h`, icon: CheckCircle2, tone: '#10b981' },
        { label: 'Utilization Rate', value: `${data.summary.utilizationRate}%`, icon: Gauge, tone: '#f59e0b' },
      ]
    : [];

  const handleDownloadReport = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    const empSheet = XLSX.utils.json_to_sheet(
      data.employeeUtilization.map((e) => ({
        Employee: e.employee_name,
        'Scheduled Hours': e.scheduledHours,
        'Estimated Hours': e.estimatedHours,
        'Logged Hours': e.loggedHours,
        'Utilization (%)': e.utilizationRate,
      }))
    );
    XLSX.utils.book_append_sheet(wb, empSheet, 'Employee Utilization');

    const projSheet = XLSX.utils.json_to_sheet(
      data.projectVariance.map((p) => ({
        Project: p.project_name,
        Tasks: p.taskCount,
        'Estimated Hours': p.estimatedHours,
        'Logged Hours': p.loggedHours,
        'Variance (h)': p.variance,
      }))
    );
    XLSX.utils.book_append_sheet(wb, projSheet, 'Project Variance');

    const taskSheet = XLSX.utils.json_to_sheet(
      data.taskVariance.map((t) => ({
        'Task No': t.task_no || '',
        Title: t.title,
        Project: t.project_name,
        Employee: t.employee_name,
        'Scheduled Date': t.scheduled_date || '',
        'Start Time': t.start_time ? t.start_time.slice(0, 5) : '',
        'End Time': t.end_time ? t.end_time.slice(0, 5) : '',
        'Estimated Hours': t.estimatedHours,
        'Logged Hours': t.loggedHours,
        'Variance (h)': t.variance,
        Status: t.status,
      }))
    );
    XLSX.utils.book_append_sheet(wb, taskSheet, 'Task Breakdown');

    const dateSuffix = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `task-hourly-report-${dateSuffix}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Filters & Download */}
      <div className="flex flex-col lg:flex-row lg:items-end gap-3 bg-surface border border-app rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-subtle-fg mb-1">From Date</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-subtle-fg mb-1">To Date</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-subtle-fg mb-1">Employee</label>
            <SearchableSelect options={empOpts} value={employeeId} onChange={setEmployeeId} placeholder="All Employees" />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-subtle-fg mb-1">Project</label>
            <SearchableSelect options={projOpts} value={projectId} onChange={setProjectId} placeholder="All Projects" />
          </div>
        </div>
        <Button type="button" onClick={handleDownloadReport} disabled={!data || isLoading} className="shrink-0">
          <Download className="h-4 w-4 mr-1.5" />
          Download Excel
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {isLoading || !data
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[104px] rounded-2xl" />)
          : kpis.map((k) => (
              <div key={k.label} className="bg-surface border border-app rounded-2xl card-shadow p-4">
                <div className="h-9 w-9 rounded-xl flex items-center justify-center mb-3" style={{ backgroundColor: `${k.tone}18` }}>
                  <k.icon className="h-4.5 w-4.5" style={{ color: k.tone }} />
                </div>
                <p className="text-[24px] font-extrabold text-base-fg tracking-tight tabular leading-none">{k.value}</p>
                <p className="text-[12px] font-semibold text-muted-fg mt-1.5">{k.label}</p>
              </div>
            ))}
      </div>

      {/* Employee Utilization Chart */}
      <ChartCard title="Employee Utilization" subtitle="Scheduled vs. Estimated vs. Logged hours per employee">
        <div className="h-[300px]">
          {isLoading ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : !data || data.employeeUtilization.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-subtle-fg">No utilization data for selected filters.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.employeeUtilization} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={c.grid} />
                <XAxis dataKey="employee_name" tick={{ fill: c.axis, fontSize: 12 }} />
                <YAxis tick={{ fill: c.axis, fontSize: 12 }} />
                <Tooltip content={<ChartTooltip />} />
                <Legend />
                <Bar dataKey="scheduledHours" name="Scheduled (h)" fill="#3366ff" radius={[4, 4, 0, 0]} />
                <Bar dataKey="estimatedHours" name="Estimated (h)" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="loggedHours" name="Logged (h)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </ChartCard>

      {/* Project Variance Table */}
      <div className="bg-surface border border-app rounded-2xl card-shadow overflow-hidden">
        <div className="px-5 py-4 border-b border-app">
          <h3 className="text-sm font-bold text-base-fg">Project Hours Variance</h3>
          <p className="text-xs text-subtle-fg">Estimated vs. Logged hours per project</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 text-subtle-fg uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3 text-right">Tasks</th>
                <th className="px-4 py-3 text-right">Estimated</th>
                <th className="px-4 py-3 text-right">Logged</th>
                <th className="px-4 py-3 text-right">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app">
              {!data || data.projectVariance.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-subtle-fg">No project data found.</td>
                </tr>
              ) : (
                data.projectVariance.map((p) => (
                  <tr key={p.project_id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-3 font-semibold text-base-fg">{p.project_name}</td>
                    <td className="px-4 py-3 text-right tabular">{p.taskCount}</td>
                    <td className="px-4 py-3 text-right tabular">{p.estimatedHours}h</td>
                    <td className="px-4 py-3 text-right tabular font-semibold">{p.loggedHours}h</td>
                    <td className={`px-4 py-3 text-right tabular font-semibold ${p.variance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {p.variance > 0 ? `+${p.variance}h` : `${p.variance}h`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Task Variance Table */}
      <div className="bg-surface border border-app rounded-2xl card-shadow overflow-hidden">
        <div className="px-5 py-4 border-b border-app">
          <h3 className="text-sm font-bold text-base-fg">Task Hourly Breakdown</h3>
          <p className="text-xs text-subtle-fg">Scheduled slot, estimated hours, and logged hours per task</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-2 text-subtle-fg uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Scheduled Slot</th>
                <th className="px-4 py-3 text-right">Est.</th>
                <th className="px-4 py-3 text-right">Logged</th>
                <th className="px-4 py-3 text-right">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app">
              {!data || data.taskVariance.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-subtle-fg">No tasks found.</td>
                </tr>
              ) : (
                data.taskVariance.map((t) => (
                  <tr key={t.task_id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-3 font-semibold text-base-fg">
                      {t.task_no ? `${t.task_no} · ` : ''}{t.title}
                    </td>
                    <td className="px-4 py-3 text-muted-fg">{t.project_name}</td>
                    <td className="px-4 py-3 text-muted-fg">{t.employee_name}</td>
                    <td className="px-4 py-3 tabular text-muted-fg">
                      {t.scheduled_date ? formatDate(t.scheduled_date) : '—'}
                      {t.start_time && t.end_time ? ` (${t.start_time.slice(0, 5)}–${t.end_time.slice(0, 5)})` : ''}
                    </td>
                    <td className="px-4 py-3 text-right tabular">{t.estimatedHours}h</td>
                    <td className="px-4 py-3 text-right tabular font-semibold">{t.loggedHours}h</td>
                    <td className={`px-4 py-3 text-right tabular font-semibold ${t.variance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {t.variance > 0 ? `+${t.variance}h` : `${t.variance}h`}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

