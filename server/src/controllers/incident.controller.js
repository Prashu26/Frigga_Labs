import {
  getIncidentForUser,
  listIncidents,
  resolveIncidentForUser,
} from '../services/incident.service.js';

export async function list(request, response) {
  const result = await listIncidents(request.user.id, request.validated.query);

  response.status(200).json({ success: true, data: result });
}

export async function detail(request, response) {
  const incident = await getIncidentForUser(
    request.validated.params.incidentId,
    request.user.id,
  );

  response.status(200).json({ success: true, data: { incident } });
}

export async function resolve(request, response) {
  const incident = await resolveIncidentForUser(
    request.validated.params.incidentId,
    request.user.id,
  );

  response.status(200).json({ success: true, data: { incident } });
}
