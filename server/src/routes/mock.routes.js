import { Router } from 'express';
import { down, flaky, healthy, slow } from '../controllers/mock.controller.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/healthy', healthy);
router.get('/slow', asyncHandler(slow));
router.get('/down', down);
router.get('/flaky', flaky);

export default router;
