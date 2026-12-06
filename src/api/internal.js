import { supabase } from './supabase';

// ── Schedule ─────────────────────────────────────────────────────────────────

export async function getWeekSchedule(userId, weekStart, weekEnd) {
  const { data, error } = await supabase
    .from('schedule_entries')
    .select('*')
    .eq('crm_user_id', userId)
    .gte('date', weekStart)
    .lte('date', weekEnd)
    .order('date');
  if (error) throw error;
  return data || [];
}

export async function getTeamWeekSchedule(userIds, weekStart, weekEnd) {
  // Use individual .eq() calls instead of .in() to avoid type-casting issues
  const results = await Promise.all(
    userIds.map(id =>
      supabase
        .from('schedule_entries')
        .select('*')
        .eq('crm_user_id', id)
        .gte('date', weekStart)
        .lte('date', weekEnd)
        .then(({ data }) => data || [])
    )
  );
  return results.flat().sort((a, b) => a.date.localeCompare(b.date));
}

export async function upsertScheduleEntry(entry, autoApprove = false) {
  const { data, error } = await supabase
    .from('schedule_entries')
    .upsert({ ...entry, status: autoApprove ? 'approved' : 'pending' }, { onConflict: 'crm_user_id,date' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteScheduleEntry(id) {
  const { error } = await supabase.from('schedule_entries').delete().eq('id', id);
  if (error) throw error;
}

// ── Schedule Approval ─────────────────────────────────────────────────────────

export async function getPendingScheduleEntries(userIds) {
  if (!userIds.length) return [];
  const results = await Promise.all(
    userIds.map(id =>
      supabase.from('schedule_entries').select('*')
        .eq('crm_user_id', id).eq('status', 'pending')
        .order('date').then(({ data }) => data || [])
    )
  );
  return results.flat().sort((a, b) => a.date.localeCompare(b.date));
}

export async function approveScheduleEntry(id) {
  const { error } = await supabase.from('schedule_entries')
    .update({ status: 'approved', rejected_reason: null }).eq('id', id);
  if (error) throw error;
}

export async function rejectScheduleEntry(id, reason) {
  const { error } = await supabase.from('schedule_entries')
    .update({ status: 'rejected', rejected_reason: reason || null }).eq('id', id);
  if (error) throw error;
}

export async function getPendingModifications(userIds) {
  if (!userIds.length) return [];
  // Use individual .eq() calls instead of .in() to avoid type-casting issues (same as getPendingScheduleEntries)
  const results = await Promise.all(
    userIds.map(id =>
      supabase.from('schedule_modification_requests').select('*')
        .eq('crm_user_id', id).eq('status', 'pending')
        .order('date').then(({ data }) => data || [])
    )
  );
  return results.flat().sort((a, b) => a.date.localeCompare(b.date));
}

export async function getMyModifications(userId) {
  const { data, error } = await supabase
    .from('schedule_modification_requests').select('*')
    .eq('crm_user_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function approveModificationRequest(req) {
  const { error: e1 } = await supabase.from('schedule_entries')
    .update({ type: req.type, client_name: req.client_name || null, vacation_type: req.vacation_type || null, notes: req.notes || null, status: 'approved' })
    .eq('id', req.entry_id);
  if (e1) throw e1;
  const { error: e2 } = await supabase.from('schedule_modification_requests')
    .update({ status: 'approved' }).eq('id', req.id);
  if (e2) throw e2;
}

export async function rejectModificationRequest(id, reason) {
  const { error } = await supabase.from('schedule_modification_requests')
    .update({ status: 'rejected', rejected_reason: reason || null }).eq('id', id);
  if (error) throw error;
}

export async function createModificationRequest({ entryId, crm_user_id, employeeName, date, old_type, old_client_name, type, client_name, vacation_type, notes }) {
  const { data, error } = await supabase.from('schedule_modification_requests').insert({
    entry_id: entryId, crm_user_id: String(crm_user_id), employee_name: employeeName || null,
    date, old_type: old_type || null, old_client_name: old_client_name || null,
    type, client_name: client_name || null, vacation_type: vacation_type || null, notes: notes || null,
  }).select();
  if (error) throw error;
  if (!data?.length) throw new Error('لم يتم حفظ طلب التعديل — تحقق من صلاحيات جدول schedule_modification_requests في Supabase');
}

// ── Office Reports ────────────────────────────────────────────────────────────

export async function getOfficeReport(userId, date) {
  const { data, error } = await supabase
    .from('office_reports')
    .select('*')
    .eq('crm_user_id', userId)
    .eq('date', date)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertOfficeReport(report) {
  const existing = await getOfficeReport(report.crm_user_id, report.date);
  if (existing) {
    const { data, error } = await supabase
      .from('office_reports')
      .update(report)
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabase
    .from('office_reports')
    .insert(report)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ── Daily Logs ────────────────────────────────────────────────────────────────

export async function getMyDailyLogs(userId, date) {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('crm_user_id', userId)
    .eq('date', date)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getTeamDailyLogs(userIds, fromDate) {
  if (!userIds.length) return [];
  const results = await Promise.all(
    userIds.map(id =>
      supabase.from('daily_logs').select('*')
        .eq('crm_user_id', id).gte('date', fromDate)
        .order('created_at', { ascending: false })
        .then(({ data }) => data || [])
    )
  );
  return results.flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createDailyLog(log) {
  const { data, error } = await supabase
    .from('daily_logs')
    .insert(log)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDailyLog(id) {
  const { error } = await supabase.from('daily_logs').delete().eq('id', id);
  if (error) throw error;
}

export async function getMyWeekStats(userId) {
  const from = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return d.toISOString().split('T')[0]; })();
  const [tasks, logs] = await Promise.all([
    supabase.from('tasks').select('status,done_at,priority').eq('assigned_to', userId),
    supabase.from('daily_logs').select('type,date').eq('crm_user_id', userId).gte('date', from),
  ]);
  return {
    tasks:    tasks.data  || [],
    logs:     logs.data   || [],
    fromDate: from,
  };
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

export async function getMyTasks(userId) {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('assigned_to', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getAssignedByMeTasks(userId) {
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('assigned_by', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getTeamTasks(userIds) {
  if (!userIds.length) return [];
  const results = await Promise.all(
    userIds.map(id =>
      supabase.from('tasks').select('*')
        .eq('assigned_to', id)
        .order('created_at', { ascending: false })
        .then(({ data }) => data || [])
    )
  );
  return results.flat().sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function createTask(task) {
  const { data, error } = await supabase
    .from('tasks')
    .insert(task)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markTaskDone(taskId, completionNotes = null) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status: 'done', done_at: new Date().toISOString(), completion_notes: completionNotes })
    .eq('id', taskId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function markTaskPending(taskId) {
  const { data, error } = await supabase
    .from('tasks')
    .update({ status: 'pending', done_at: null })
    .eq('id', taskId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTask(taskId, updates) {
  const { data, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', taskId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTask(taskId) {
  const { error } = await supabase.from('tasks').delete().eq('id', taskId);
  if (error) throw error;
}

// ── Notifications ─────────────────────────────────────────────────────────────

export async function getMyNotifications(userId) {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('to_user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id);
  if (error) throw error;
}

export async function markAllNotificationsRead(userId) {
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('to_user_id', userId);
  if (error) throw error;
}

export async function createNotification(notif) {
  const { error } = await supabase.from('notifications').insert(notif);
  if (error) throw error;
}

export async function getUnreadCount(userId) {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('to_user_id', userId)
    .eq('is_read', false);
  if (error) return 0;
  return count || 0;
}

// ── Teams ─────────────────────────────────────────────────────────────────────

export async function getTeams() {
  const { data, error } = await supabase.from('teams').select('*').order('name');
  if (error) throw error;
  return data || [];
}

export async function createTeam(name) {
  const { data, error } = await supabase.from('teams').insert({ name }).select().single();
  if (error) throw error;
  return data;
}

export async function renameTeam(id, name) {
  const { error } = await supabase.from('teams').update({ name }).eq('id', id);
  if (error) throw error;
}

export async function deleteTeam(id) {
  const { error } = await supabase.from('teams').delete().eq('id', id);
  if (error) throw error;
}

// ── Team Members ──────────────────────────────────────────────────────────────

export async function getTeamMembers() {
  const { data, error } = await supabase
    .from('team_members')
    .select('*, teams(id, name)')
    .order('display_name');
  if (error) throw error;
  return data || [];
}

export async function getMyTeamRecord(userId) {
  try {
    // First check if table has any members at all (RLS or empty table detection)
    const { data: allData, error: allErr } = await supabase
      .from('team_members')
      .select('crm_user_id, role, team_id', { count: 'exact' })
      .limit(1);
    // If table is inaccessible or empty → treat caller as admin (chicken-and-egg bootstrap)
    if (allErr || !allData || allData.length === 0) {
      return { role: 'admin', team_id: null, crm_user_id: userId, _bootstrap: true };
    }
    const { data } = await supabase
      .from('team_members')
      .select('*, teams(id, name)')
      .eq('crm_user_id', String(userId))
      .maybeSingle();
    // User not in team_members yet → bootstrap as admin so they can set themselves up
    if (!data) {
      return { role: 'admin', team_id: null, crm_user_id: userId, _bootstrap: true };
    }
    return data;
  } catch {
    return { role: 'admin', team_id: null, crm_user_id: userId, _bootstrap: true };
  }
}

export async function upsertTeamMember({ crm_user_id, display_name, role, team_id }) {
  const { error } = await supabase.from('team_members').upsert(
    { crm_user_id: String(crm_user_id), display_name, role, team_id: team_id || null, updated_at: new Date().toISOString() },
    { onConflict: 'crm_user_id' }
  );
  if (error) throw error;
}

export async function deleteTeamMember(crm_user_id) {
  const { error } = await supabase.from('team_members').delete().eq('crm_user_id', String(crm_user_id));
  if (error) throw error;
}
