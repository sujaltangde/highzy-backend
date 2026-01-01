import { Router } from 'express';
import { MusicController } from '../controllers/music.controllers';

const router = Router();
const musicController = new MusicController();

router.get('/search', musicController.search);
router.get('/audio', musicController.getAudio);

export { router as musicRoutes };

