import { Router } from 'express';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import incidentRoutes from './incident.routes.js';
import mockRoutes from './mock.routes.js';
import monitorRoutes from './monitor.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/monitors', monitorRoutes);
router.use('/incidents', incidentRoutes);
router.use('/mock', mockRoutes);

export default router;
