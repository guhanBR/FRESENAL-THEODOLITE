import { Router } from 'express';
import { listObservations, createObservation } from '../controllers/observations.controller.js';

const router = Router();

router.get('/', listObservations);
router.post('/', createObservation);

export default router;
