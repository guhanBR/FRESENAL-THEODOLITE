import { Router } from 'express';
import { upsertPlayer, getPlayerProgress } from '../controllers/players.controller.js';

const router = Router();

router.post('/', upsertPlayer);
router.get('/:username/progress', getPlayerProgress);

export default router;
