import { Router } from 'express';
import {
  checkNow,
  checks,
  create,
  detail,
  list,
  pause,
  remove,
  resume,
  summary,
  update,
} from '../controllers/monitor.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createMonitorSchema,
  listMonitorsQuerySchema,
  monitorChecksQuerySchema,
  monitorIdParamsSchema,
  updateMonitorSchema,
} from '../validators/monitor.schema.js';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listMonitorsQuerySchema }), asyncHandler(list));

router.get('/summary', asyncHandler(summary));

router.post('/', validate({ body: createMonitorSchema }), asyncHandler(create));

router.get(
  '/:monitorId',
  validate({ params: monitorIdParamsSchema }),
  asyncHandler(detail),
);

router.patch(
  '/:monitorId',
  validate({ params: monitorIdParamsSchema, body: updateMonitorSchema }),
  asyncHandler(update),
);

router.delete(
  '/:monitorId',
  validate({ params: monitorIdParamsSchema }),
  asyncHandler(remove),
);

router.post(
  '/:monitorId/check',
  validate({ params: monitorIdParamsSchema }),
  asyncHandler(checkNow),
);

router.post(
  '/:monitorId/pause',
  validate({ params: monitorIdParamsSchema }),
  asyncHandler(pause),
);

router.post(
  '/:monitorId/resume',
  validate({ params: monitorIdParamsSchema }),
  asyncHandler(resume),
);

router.get(
  '/:monitorId/checks',
  validate({ params: monitorIdParamsSchema, query: monitorChecksQuerySchema }),
  asyncHandler(checks),
);

export default router;
