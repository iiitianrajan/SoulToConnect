const API = import.meta.env.VITE_API_URL;

const authHeaders = (json = false) => ({
  Authorization: `Bearer ${localStorage.getItem('token')}`,
  ...(json ? { 'Content-Type': 'application/json' } : {}),
});

const readResponse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Unable to complete the request.');
  return data;
};

export const searchBirthLocations = async (query, signal) => {
  const response = await fetch(`${API}/api/kundli/locations?q=${encodeURIComponent(query)}`, {
    headers: authHeaders(), signal,
  });
  const data = await readResponse(response);
  return data.locations || [];
};

export const createBirthChart = async (person) => {
  const response = await fetch(`${API}/api/kundli/chart`, {
    method: 'POST', headers: authHeaders(true), body: JSON.stringify({ person }),
  });
  return readResponse(response);
};

export const calculateKundliMatch = async (partner1, partner2) => {
  const response = await fetch(`${API}/api/kundli/match`, {
    method: 'POST', headers: authHeaders(true), body: JSON.stringify({ partner1, partner2 }),
  });
  return readResponse(response);
};

export const toApiPerson = (person) => ({
  name: person.name.trim(), gender: person.gender, date: person.date,
  time: person.time, location: person.location,
});
