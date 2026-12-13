import { z } from 'zod';
import { INCIDENT_STATUSES } from '../models/constants.js';
import { objectIdSchema, paginationFields } from './common.schema.js';

export const listIncidentsQuerySchema = z.object({
  status: z.enum([...INCIDENT_STATUSES]).optional(),
  monitorId: objectIdSchema('Monitor ID').optional(),
  page: paginationFields.page,
  limit: paginationFields.limit,
});

export const incidentIdParamsSchema = z.object({
  incidentId: objectIdSchema('Incident ID'),
});
