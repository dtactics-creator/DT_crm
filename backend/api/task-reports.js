import { supabase, preflight, fail } from './_lib.js';
import { requirePermission } from './_permissions.js';

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function slotHours(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const parse = (t) => {
    const m = String(t).match(/^(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const s = parse(startTime);
  const e = parse(endTime);
  if (s === null || e === null || e <= s) return 0;
  return round2((e - s) / 60);
}

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  const user = await requirePermission(req, res, 'reports.view');
  if (!user) return;

  try {
    const { from, to, employee_id, project_id } = req.query || {};

    let tasksQ = supabase
      .from('dt_tasks')
      .select('id, task_no, title, project_id, assigned_employee_id, status, scheduled_date, start_time, end_time, estimated_hours')
      .is('deleted_at', null);

    if (employee_id) tasksQ = tasksQ.eq('assigned_employee_id', employee_id);
    if (project_id) tasksQ = tasksQ.eq('project_id', project_id);

    let logsQ = supabase.from('dt_task_time_logs').select('*');
    if (employee_id) logsQ = logsQ.eq('employee_id', employee_id);
    if (from) logsQ = logsQ.gte('log_date', from);
    if (to) logsQ = logsQ.lte('log_date', to);

    const [tasksRes, logsRes, projectsRes, empRes] = await Promise.all([
      tasksQ,
      logsQ,
      supabase.from('dt_projects').select('id, project_name').is('deleted_at', null),
      supabase.from('crm_employees').select('id, employee_name').is('deleted_at', null),
    ]);

    if (tasksRes.error) throw tasksRes.error;
    if (logsRes.error) throw logsRes.error;
    if (projectsRes.error) throw projectsRes.error;
    if (empRes.error) throw empRes.error;

    let tasks = tasksRes.data || [];
    if (from) tasks = tasks.filter((t) => !t.scheduled_date || t.scheduled_date >= from);
    if (to) tasks = tasks.filter((t) => !t.scheduled_date || t.scheduled_date <= to);

    const taskIdsSet = new Set(tasks.map((t) => t.id));
    const logs = (logsRes.data || []).filter((l) => !project_id || taskIdsSet.has(l.task_id));

    const projectMap = Object.fromEntries((projectsRes.data || []).map((p) => [p.id, p.project_name]));
    const empMap = Object.fromEntries((empRes.data || []).map((e) => [e.id, e.employee_name]));

    const loggedByTask = {};
    const loggedByEmp = {};
    for (const l of logs) {
      const h = Number(l.hours || 0);
      loggedByTask[l.task_id] = (loggedByTask[l.task_id] || 0) + h;
      if (l.employee_id) {
        loggedByEmp[l.employee_id] = (loggedByEmp[l.employee_id] || 0) + h;
      }
    }

    let totalScheduled = 0;
    let totalEstimated = 0;
    let totalLogged = 0;

    const empStats = {};
    const ensureEmp = (id) => {
      if (!empStats[id]) {
        empStats[id] = {
          employee_id: id,
          employee_name: empMap[id] || 'Unassigned',
          scheduledHours: 0,
          estimatedHours: 0,
          loggedHours: 0,
        };
      }
      return empStats[id];
    };

    const projStats = {};
    const ensureProj = (id) => {
      if (!projStats[id]) {
        projStats[id] = {
          project_id: id,
          project_name: projectMap[id] || 'Unknown Project',
          taskCount: 0,
          estimatedHours: 0,
          loggedHours: 0,
        };
      }
      return projStats[id];
    };

    const taskVariance = tasks.map((t) => {
      const sched = slotHours(t.start_time, t.end_time);
      const est = Number(t.estimated_hours || 0);
      const logged = round2(loggedByTask[t.id] || 0);

      totalScheduled += sched;
      totalEstimated += est;
      totalLogged += logged;

      if (t.assigned_employee_id) {
        const es = ensureEmp(t.assigned_employee_id);
        es.scheduledHours += sched;
        es.estimatedHours += est;
      }

      const ps = ensureProj(t.project_id);
      ps.taskCount += 1;
      ps.estimatedHours += est;
      ps.loggedHours += logged;

      return {
        task_id: t.id,
        task_no: t.task_no,
        title: t.title,
        project_name: projectMap[t.project_id] || 'Unknown',
        employee_name: t.assigned_employee_id ? empMap[t.assigned_employee_id] || 'Unassigned' : 'Unassigned',
        scheduled_date: t.scheduled_date,
        start_time: t.start_time,
        end_time: t.end_time,
        estimatedHours: round2(est),
        loggedHours: logged,
        variance: round2(logged - est),
        status: t.status,
      };
    });

    for (const [eid, h] of Object.entries(loggedByEmp)) {
      const es = ensureEmp(eid);
      es.loggedHours += h;
    }

    const employeeUtilization = Object.values(empStats)
      .map((e) => {
        const base = e.scheduledHours > 0 ? e.scheduledHours : e.estimatedHours;
        return {
          ...e,
          scheduledHours: round2(e.scheduledHours),
          estimatedHours: round2(e.estimatedHours),
          loggedHours: round2(e.loggedHours),
          utilizationRate: base > 0 ? Math.round((e.loggedHours / base) * 100) : 0,
        };
      })
      .sort((a, b) => b.loggedHours - a.loggedHours);

    const projectVariance = Object.values(projStats)
      .map((p) => ({
        ...p,
        estimatedHours: round2(p.estimatedHours),
        loggedHours: round2(p.loggedHours),
        variance: round2(p.loggedHours - p.estimatedHours),
      }))
      .sort((a, b) => b.loggedHours - a.loggedHours);

    const baseTotal = totalScheduled > 0 ? totalScheduled : totalEstimated;

    return res.status(200).json({
      summary: {
        scheduledHours: round2(totalScheduled),
        estimatedHours: round2(totalEstimated),
        loggedHours: round2(totalLogged),
        utilizationRate: baseTotal > 0 ? Math.round((totalLogged / baseTotal) * 100) : 0,
      },
      employeeUtilization,
      projectVariance,
      taskVariance,
    });
  } catch (err) {
    return fail(res, 500, err.message);
  }
}

