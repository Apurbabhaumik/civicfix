import api from './api';

export async function fileComplaint({ description, latitude, longitude, address, photo }) {
  const form = new FormData();
  form.append('description', description);
  form.append('latitude', latitude);
  form.append('longitude', longitude);
  if (address) form.append('address', address);
  if (photo) form.append('photo', photo);

  const { data } = await api.post('/complaints', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data.complaint;
}

export async function getMyComplaints() {
  const { data } = await api.get('/complaints/mine');
  return data.data.complaints;
}

export async function getComplaintById(id) {
  const { data } = await api.get(`/complaints/${id}`);
  return data.data.complaint;
}

export async function getComplaintsForMap(params = {}) {
  const { data } = await api.get('/complaints/map', { params });
  return data.data.complaints;
}

export async function getDepartmentQueue() {
  const { data } = await api.get('/complaints/queue');
  return data.data.complaints;
}

export async function updateComplaintStatus(id, status, note) {
  const { data } = await api.patch(`/complaints/${id}/status`, { status, note });
  return data.data.complaint;
}

export async function reassignComplaint(id, departmentId) {
  const { data } = await api.patch(`/complaints/${id}/reassign`, { departmentId });
  return data.data.complaint;
}

export async function getDepartments() {
  const { data } = await api.get('/departments');
  return data.data.departments;
}

export async function getWorkload() {
  const { data } = await api.get('/admin/workload');
  return data.data.workload;
}

export async function getResolutionStats() {
  const { data } = await api.get('/admin/resolution-stats');
  return data.data.stats;
}

export async function runSimulation(departmentId, additionalStaff) {
  const { data } = await api.post('/admin/simulate', { departmentId, additionalStaff });
  return data.data;
}

export async function getUsers() {
  const { data } = await api.get('/admin/users');
  return data.data.users;
}

export async function updateUser(id, payload) {
  const { data } = await api.patch(`/admin/users/${id}`, payload);
  return data.data.user;
}
