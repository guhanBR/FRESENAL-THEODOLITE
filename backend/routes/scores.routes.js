import { Router } from 'express';
import { saveScore, listScores } from '../controllers/scores.controller.js';

const router = Router();

router.get('/', listScores);
router.post('/', saveScore);

export default router;
