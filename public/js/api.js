async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server');
  }

  if (!response.ok) {
    let message = `Request gagal (${response.status})`;
    const body = await response.json().catch(() => ({}));
    if (body.error) message = body.error;
    throw new Error(message);
  }

  return response.json();
}

export const meetingsApi = {
  list: () => request('/meetings'),
  create: data => request('/meetings', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, patch) => request(`/meetings/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: id => request(`/meetings/${id}`, { method: 'DELETE' }),
  archive: id => request(`/meetings/${id}/archive`, { method: 'POST' }),
  unarchive: id => request(`/meetings/${id}/unarchive`, { method: 'POST' }),
};

export const inventoryApi = {
  items: () => request('/inventory/items'),
  list: params => {
    const query = new URLSearchParams(params).toString();
    return request(`/inventory/entries${query ? `?${query}` : ''}`);
  },
  create: data => request('/inventory/entries', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, patch) => request(`/inventory/entries/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: id => request(`/inventory/entries/${id}`, { method: 'DELETE' }),
};

export const activitiesApi = {
  list: month => {
    const query = new URLSearchParams(month ? { month } : {}).toString();
    return request(`/activities${query ? `?${query}` : ''}`);
  },
  create: data => request('/activities', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, patch) => request(`/activities/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: id => request(`/activities/${id}`, { method: 'DELETE' }),
};

export const todosApi = {
  list: () => request('/todos'),
  create: data => request('/todos', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, patch) => request(`/todos/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: id => request(`/todos/${id}`, { method: 'DELETE' }),
};

export const dogsApi = {
  meta: () => request('/dogs/meta'),
  list: params => {
    const query = new URLSearchParams(params).toString();
    return request(`/dogs${query ? `?${query}` : ''}`);
  },
  get: id => request(`/dogs/${id}`),
  history: id => request(`/dogs/${id}/history`),
  create: data => request('/dogs', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, patch) => request(`/dogs/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  remove: id => request(`/dogs/${id}`, { method: 'DELETE' }),
};
