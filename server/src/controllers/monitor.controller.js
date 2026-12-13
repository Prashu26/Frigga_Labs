import {
  checkMonitorNow,
  createMonitor,
  deleteMonitor,
  getMonitorChecks,
  getMonitorDetail,
  getMonitorsSummary,
  listMonitors,
  updateMonitor,
} from '../services/monitor.service.js';

export async function list(request, response) {
  const monitors = await listMonitors(request.user.id, request.validated.query);

  response.status(200).json({ success: true, data: { monitors } });
}

export async function summary(request, response) {
  const summaryData = await getMonitorsSummary(request.user.id);

  response.status(200).json({ success: true, data: summaryData });
}

export async function create(request, response) {
  const monitor = await createMonitor(request.user.id, request.validated.body);

  response.status(201).json({ success: true, data: { monitor } });
}

export async function detail(request, response) {
  const detailData = await getMonitorDetail(
    request.validated.params.monitorId,
    request.user.id,
  );

  response.status(200).json({ success: true, data: detailData });
}

export async function update(request, response) {
  const monitor = await updateMonitor(
    request.validated.params.monitorId,
    request.user.id,
    request.validated.body,
  );

  response.status(200).json({ success: true, data: { monitor } });
}

export async function remove(request, response) {
  const removed = await deleteMonitor(request.validated.params.monitorId, request.user.id);

  response.status(200).json({ success: true, data: removed });
}

export async function checkNow(request, response) {
  const result = await checkMonitorNow(
    request.validated.params.monitorId,
    request.user.id,
  );

  response.status(200).json({ success: true, data: result });
}

export async function pause(request, response) {
  const monitor = await updateMonitor(
    request.validated.params.monitorId,
    request.user.id,
    { isPaused: true },
  );

  response.status(200).json({ success: true, data: { monitor } });
}

export async function resume(request, response) {
  const monitor = await updateMonitor(
    request.validated.params.monitorId,
    request.user.id,
    { isPaused: false },
  );

  response.status(200).json({ success: true, data: { monitor } });
}

export async function checks(request, response) {
  const history = await getMonitorChecks(
    request.validated.params.monitorId,
    request.user.id,
    request.validated.query,
  );

  response.status(200).json({ success: true, data: history });
}
