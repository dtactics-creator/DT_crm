import { supabase, preflight, fail, V } from './_lib.js';
import { requirePermission, methodPermission, getEffectivePermissions } from './_permissions.js';
import { employeeMap, nextTaskNo } from './_join.js';
import { logAudit } from './_audit.js';
import { fetchTasks, insertTask, updateTaskRecord, deleteTaskRecord, insertTaskUpdate } from './_tasks_db.js';

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  const user = await requirePermission(req, res, methodPermission('tasks', req.method));
  if (!user) return;

  try {
    if (req.method === 'GET') {
      const { id, project_id, assigned_employee_id, status, priority, module: taskModule, scope } = req.query || {};
      const { isAdmin, employee } = await getEffectivePermissions(user);

      const employeeId = employee?.id || null;

      if (id) {
        const [{ data: task }, emps, logsMap, assigneesMap] = await Promise.all([
          fetchTasks({ id }),
          employeeMap(),
          fetchLoggedHoursMap([id]),
          fetchAssigneesMap([id]),
        ]);

        if (!task) return fail(res, 404, 'Task not found');
        return res.status(200).json(enrichTask(task, emps, logsMap, assigneesMap));
      }

      const [{ data }, emps] = await Promise.all([
        fetchTasks({ project_id, assigned_employee_id, status, priority, module: taskModule, scope, employeeId, isAdmin }),
        employeeMap()
      ]);

      let rows = data || [];
      if (scope === 'team_tasks' && !isAdmin && employeeId) {
        rows = rows.filter(t => t.assigned_employee_id && t.assigned_employee_id !== employeeId);
      }

      const taskIds = rows.map(t => t.id);
      const [logsMap, assigneesMap] = await Promise.all([
        fetchLoggedHoursMap(taskIds),
        fetchAssigneesMap(taskIds),
      ]);
      return res.status(200).json(rows.map(t => enrichTask(t, emps, logsMap, assigneesMap)));
    }

    if (req.method === 'POST') {
      const payload = validate(req.body);
      if (!payload.task_no) payload.task_no = await nextTaskNo();

      // Ensure project exists
      const { data: proj, error: projErr } = await supabase
        .from('dt_projects')
        .select('id, project_name')
        .eq('id', payload.project_id)
        .is('deleted_at', null)
        .maybeSingle();

      if (projErr || !proj) return fail(res, 400, 'Invalid project reference');

      if (payload.status === 'completed' && !payload.completed_at) {
        payload.completed_at = new Date().toISOString();
      }

      const assigneeIds = parseAssigneeIds(req.body, payload.assigned_employee_id);
      if (assigneeIds.length > 0 && !payload.assigned_employee_id) {
        payload.assigned_employee_id = assigneeIds[0];
      }

      const data = await insertTask(payload);
      await syncTaskAssignees(data.id, assigneeIds);

      // Automatically record an initial creation task update
      await insertTaskUpdate({
        task_id: data.id,
        employee_id: user.employee_id || null,
        update_note: `Task created and assigned.`,
        status_from: null,
        status_to: data.status,
      });

      await logAudit({ req, user, action: 'CREATE', module: 'Tasks', entity: 'Task', entityId: data.id, description: `Created task: ${data.title} (${data.task_no})`, newValues: data });
      const today = new Date().toISOString().slice(0, 10);
      const effectiveDate = data.scheduled_date || data.start_date;
      if (assigneeIds.length > 0 && (!effectiveDate || effectiveDate <= today)) {
        await notifyAssignedEmployees(data, assigneeIds, proj.project_name);
      }
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id } = req.body;
      if (!id) return fail(res, 400, 'Task id is required');

      const payload = validate(req.body);
      payload.updated_at = new Date().toISOString();

      const { data: oldData } = await fetchTasks({ id });
      if (!oldData) return fail(res, 404, 'Task not found');

      if (payload.status === 'completed' && oldData.status !== 'completed') {
        payload.completed_at = new Date().toISOString();
      } else if (payload.status !== 'completed') {
        payload.completed_at = null;
      }

      const assigneeIds = parseAssigneeIds(req.body, payload.assigned_employee_id);
      if (assigneeIds.length > 0 && !payload.assigned_employee_id) {
        payload.assigned_employee_id = assigneeIds[0];
      }
      const prevAssigneesMap = await fetchAssigneesMap([id]);
      const prevIds = new Set(prevAssigneesMap[id] || (oldData.assigned_employee_id ? [oldData.assigned_employee_id] : []));

      const data = await updateTaskRecord(id, payload);
      await syncTaskAssignees(id, assigneeIds);

      // Log status transition in updates if changed
      if (oldData.status !== data.status || oldData.assigned_employee_id !== data.assigned_employee_id) {
        let note = `Updated task.`;
        if (oldData.status !== data.status) note = `Status updated from ${oldData.status} to ${data.status}.`;
        await insertTaskUpdate({
          task_id: data.id,
          employee_id: user.employee_id || null,
          update_note: note,
          status_from: oldData.status,
          status_to: data.status,
        });
      }

      await logAudit({ req, user, action: 'UPDATE', module: 'Tasks', entity: 'Task', entityId: id, description: `Updated task: ${data.title}`, oldValues: oldData, newValues: data });
      const today = new Date().toISOString().slice(0, 10);
      const effectiveDate = data.scheduled_date || data.start_date;
      const newlyAssigned = assigneeIds.filter((eid) => !prevIds.has(eid));
      if (newlyAssigned.length > 0 && (!effectiveDate || effectiveDate <= today)) {
        await notifyAssignedEmployees(data, newlyAssigned);
      }
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body;
      if (!id) return fail(res, 400, 'Task id is required');

      const { data: oldData } = await fetchTasks({ id });
      await deleteTaskRecord(id);

      if (oldData) await logAudit({ req, user, action: 'DELETE', module: 'Tasks', entity: 'Task', entityId: id, description: `Deleted task: ${oldData.title}`, oldValues: oldData });
      return res.status(200).json({ ok: true });
    }

    return fail(res, 405, 'Method not allowed');
  } catch (err) {
    const isValidation = /required|valid|must|too long/i.test(err.message || '');
    return fail(res, isValidation ? 400 : 500, err.message);
  }
}

function parseAssigneeIds(body, fallbackSingleId) {
  if (Array.isArray(body?.assigned_employee_ids)) {
    return [...new Set(body.assigned_employee_ids.map((id) => V.uuid(id)).filter(Boolean))];
  }
  return fallbackSingleId ? [fallbackSingleId] : [];
}

async function fetchAssigneesMap(taskIds) {
  const map = {};
  if (!taskIds || taskIds.length === 0) return map;
  const { data } = await supabase
    .from('dt_task_assignees')
    .select('task_id, employee_id')
    .in('task_id', taskIds);
  for (const row of data || []) {
    if (!map[row.task_id]) map[row.task_id] = [];
    map[row.task_id].push(row.employee_id);
  }
  return map;
}

async function syncTaskAssignees(taskId, employeeIds) {
  await supabase.from('dt_task_assignees').delete().eq('task_id', taskId);
  if (employeeIds.length > 0) {
    await supabase.from('dt_task_assignees').insert(
      employeeIds.map((employee_id) => ({ task_id: taskId, employee_id }))
    );
  }
}

async function notifyAssignedEmployees(task, employeeIds, projectName) {
  try {
    const slot = task.scheduled_date
      ? ` · Scheduled ${task.scheduled_date}${task.start_time && task.end_time ? ` (${String(task.start_time).slice(0, 5)}–${String(task.end_time).slice(0, 5)})` : ''}`
      : '';
    const proj = projectName ? ` [${projectName}]` : '';
    const rows = employeeIds.map((uid) => ({
      user_id: uid,
      title: `Task Assigned: ${task.task_no || task.title}`,
      description: `${task.title}${proj}${slot}`,
      color: '#3366ff',
      link: '/tasks',
      is_read: false,
    }));
    await supabase.from('dt_notifications').insert(rows);
  } catch (err) {
    console.error('Failed to send task assignment notification:', err.message);
  }
}

async function fetchLoggedHoursMap(taskIds) {
  const map = {};
  if (!taskIds || taskIds.length === 0) return map;
  const { data } = await supabase
    .from('dt_task_time_logs')
    .select('task_id, hours')
    .in('task_id', taskIds);
  for (const row of data || []) {
    map[row.task_id] = Number(((map[row.task_id] || 0) + Number(row.hours || 0)).toFixed(2));
  }
  return map;
}

function enrichTask(t, emps, logsMap = {}, assigneesMap = {}) {
  const ids = assigneesMap[t.id] || (t.assigned_employee_id ? [t.assigned_employee_id] : []);
  return {
    ...t,
    assigned_employee: t.assigned_employee_id ? emps[t.assigned_employee_id] || null : null,
    assigned_employee_ids: ids,
    assigned_employees: ids.map((id) => emps[id]).filter(Boolean),
    logged_hours: logsMap[t.id] ?? 0,
  };
}

function parseTimeToMinutes(t) {
  if (!t || typeof t !== 'string') return null;
  const m = t.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function validate(body) {
  const startTime = body.start_time ? String(body.start_time).trim() : null;
  const endTime = body.end_time ? String(body.end_time).trim() : null;
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);

  if (startTime && startMins === null) throw new Error('Invalid start time format (use HH:MM)');
  if (endTime && endMins === null) throw new Error('Invalid end time format (use HH:MM)');
  if (startMins !== null && endMins !== null && endMins <= startMins) {
    throw new Error('End time must be after start time');
  }

  let estimatedHours = V.num(body.estimated_hours, { field: 'Estimated hours', min: 0, def: 0 });
  if ((!estimatedHours || estimatedHours === 0) && startMins !== null && endMins !== null) {
    estimatedHours = Number(((endMins - startMins) / 60).toFixed(2));
  }

  return {
    task_no: V.str(body.task_no, { field: 'Task No', max: 40 }),
    project_id: V.uuid(body.project_id, { required: true }),
    title: V.str(body.title, { field: 'Title', required: true, min: 2 }),
    description: V.str(body.description, { field: 'Description', max: 4000 }),
    module: V.str(body.module, { field: 'Module' }),
    assigned_employee_id: V.uuid(body.assigned_employee_id),
    status: V.str(body.status, { field: 'Status' }) || 'assigned',
    priority: V.str(body.priority, { field: 'Priority' }) || 'medium',
    start_date: V.date(body.start_date, { field: 'Start date' }),
    due_date: V.date(body.due_date, { field: 'Due date' }),
    scheduled_date: V.date(body.scheduled_date, { field: 'Scheduled date' }) || V.date(body.start_date, { field: 'Start date' }),
    start_time: startTime,
    end_time: endTime,
    estimated_hours: estimatedHours,
    attachments: Array.isArray(body.attachments) ? body.attachments : [],
    additional_notes: V.str(body.additional_notes, { field: 'Additional notes', max: 4000 }),
  };
}

