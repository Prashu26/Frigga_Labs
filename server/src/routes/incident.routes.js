import { Router } from 'express';
import { detail, list, resolve } from '../controllers/incident.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  incidentIdParamsSchema,
  listIncidentsQuerySchema,
} from '../validators/incident.schema.js';

const router = Router();

router.use(authenticate);

router.get('/', validate({ query: listIncidentsQuerySchema }), asyncHandler(list));

router.get(
  '/:incidentId',
  validate({ params: incidentIdParamsSchema }),
  asyncHandler(detail),
);

router.post(
  '/:incidentId/resolve',
  validate({ params: incidentIdParamsSchema }),
  asyncHandler(resolve),
);

export default router;
