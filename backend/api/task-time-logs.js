import { supabase, preflight, fail, V } from './_lib.js';
import { requirePermission, methodPermission, getEffectivePermissions } from './_permissions.js';
import { employeeMap } from './_join.js';
import { logAudit } from './_audit.js';

function parseTimeToMinutes(t) {
  if (!t || typeof t !== 'string') return null;
  const m = t.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export default async function handler(req, res) {
  if (preflight(req, res)) return;
  const perm = req.method === 'POST' ? 'tasks.view' : methodPermission('tasks', req.method);
  const user = await requirePermission(req, res, perm);
  if (!user) return;

  try {
    const { isAdmin, employee } = await getEffectivePermissions(user);
    const currentEmployeeId = employee?.id || null;

    if (req.method === 'GET') {
      const { task_id, employee_id, from, to } = req.query || {};
      let q = supabase
        .from('dt_task_time_logs')
        .select('*')
        .order('log_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (task_id) q = q.eq('task_id', task_id);
      if (employee_id) q = q.eq('employee_id', employee_id);
      if (from) q = q.gte('log_date', from);
      if (to) q = q.lte('log_date', to);

      const [{ data, error }, emps] = await Promise.all([q, employeeMap()]);
      if (error) throw error;

      const enriched = (data || []).map((row) => ({
        ...row,
        employee: row.employee_id ? emps[row.employee_id] || null : null,
      }));
      return res.status(200).json(enriched);
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const task_id = V.uuid(body.task_id, { required: true });
      const log_date = V.date(body.log_date, { field: 'Log date' }) || new Date().toISOString().slice(0, 10);
      const start_time = body.start_time ? String(body.start_time).trim() : null;
      const end_time = body.end_time ? String(body.end_time).trim() : null;
      const notes = V.str(body.notes, { field: 'Notes', max: 1000 });

      const startMins = parseTimeToMinutes(start_time);
      const endMins = parseTimeToMinutes(end_time);
      if (start_time && startMins === null) return fail(res, 400, 'Invalid start time format (use HH:MM)');
      if (end_time && endMins === null) return fail(res, 400, 'Invalid end time format (use HH:MM)');
      if (startMins !== null && endMins !== null && endMins <= startMins) {
        return fail(res, 400, 'End time must be after start time');
      }

      let hours = body.hours !== undefined && body.hours !== '' && body.hours !== null
        ? V.num(body.hours, { field: 'Hours', min: 0.01 })
        : null;

      if ((hours === null || hours === 0) && startMins !== null && endMins !== null) {
        hours = Number(((endMins - startMins) / 60).toFixed(2));
      }
      if (!hours || hours <= 0) {
        return fail(res, 400, 'Hours must be greater than 0 (or provide valid start & end time)');
      }

      const employee_id = isAdmin && body.employee_id
        ? V.uuid(body.employee_id)
        : currentEmployeeId;

      const { data, error } = await supabase
        .from('dt_task_time_logs')
        .insert({
          task_id,
          employee_id,
          log_date,
          start_time,
          end_time,
          hours,
          notes,
        })
        .select('*')
        .single();

      if (error) throw error;

      const emps = await employeeMap();
      await logAudit({
        req,
        user,
        action: 'CREATE',
        module: 'Tasks',
        entity: 'TaskTimeLog',
        entityId: data.id,
        description: `Logged ${hours}h on task ${task_id} (${log_date})`,
        newValues: data,
      });

      return res.status(201).json({
        ...data,
        employee: data.employee_id ? emps[data.employee_id] || null : null,
      });
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      const id = body.id;
      if (!id) return fail(res, 400, 'Time log id is required');

      const { data: existing, error: fetchErr } = await supabase
        .from('dt_task_time_logs')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) return fail(res, 404, 'Time log not found');

      if (!isAdmin && existing.employee_id && existing.employee_id !== currentEmployeeId) {
        return fail(res, 403, 'You can only edit your own time logs');
      }

      const log_date = V.date(body.log_date, { field: 'Log date' }) || existing.log_date;
      const start_time = body.start_time !== undefined ? (body.start_time ? String(body.start_time).trim() : null) : existing.start_time;
      const end_time = body.end_time !== undefined ? (body.end_time ? String(body.end_time).trim() : null) : existing.end_time;
      const notes = body.notes !== undefined ? V.str(body.notes, { field: 'Notes', max: 1000 }) : existing.notes;

      const startMins = parseTimeToMinutes(start_time);
      const endMins = parseTimeToMinutes(end_time);
      if (start_time && startMins === null) return fail(res, 400, 'Invalid start time format (use HH:MM)');
      if (end_time && endMins === null) return fail(res, 400, 'Invalid end time format (use HH:MM)');
      if (startMins !== null && endMins !== null && endMins <= startMins) {
        return fail(res, 400, 'End time must be after start time');
      }

      let hours = existing.hours;
      if (startMins !== null && endMins !== null) {
        hours = Number(((endMins - startMins) / 60).toFixed(2));
      }

      const { data, error } = await supabase
        .from('dt_task_time_logs')
        .update({
          log_date,
          start_time,
          end_time,
          hours,
          notes,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw error;

      const emps = await employeeMap();
      await logAudit({
        req,
        user,
        action: 'UPDATE',
        module: 'Tasks',
        entity: 'TaskTimeLog',
        entityId: id,
        description: `Updated time log (${hours}h on ${log_date})`,
        oldValues: existing,
        newValues: data,
      });

      return res.status(200).json({
        ...data,
        employee: data.employee_id ? emps[data.employee_id] || null : null,
      });
    }

    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query?.id;
      if (!id) return fail(res, 400, 'Time log id is required');

      const { data: existing, error: fetchErr } = await supabase
        .from('dt_task_time_logs')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) return fail(res, 404, 'Time log not found');

      if (!isAdmin && existing.employee_id && existing.employee_id !== currentEmployeeId) {
        return fail(res, 403, 'You can only delete your own time logs');
      }

      const { error } = await supabase.from('dt_task_time_logs').delete().eq('id', id);
      if (error) throw error;

      await logAudit({
        req,
        user,
        action: 'DELETE',
        module: 'Tasks',
        entity: 'TaskTimeLog',
        entityId: id,
        description: `Deleted time log (${existing.hours}h on ${existing.log_date})`,
        oldValues: existing,
      });

      return res.status(200).json({ ok: true });
    }

    return fail(res, 405, 'Method not allowed');
  } catch (err) {
    const isValidation = /required|valid|must|too long|format/i.test(err.message || '');
    return fail(res, isValidation ? 400 : 500, err.message);
  }
}

