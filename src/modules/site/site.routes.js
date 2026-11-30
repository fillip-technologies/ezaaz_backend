import { Router } from 'express';
import * as siteController from './site.controller.js';
import { PAGE_BANNER_KEYS, SPECIALITY_EQUIPMENT_KEYS, SPECIALITY_VIDEO_KEYS, VIDEO_KEYS } from './site.model.js';
import { MEDIA_FOLDER } from './site.service.js';
import { protect } from '../../shared/middlewares/auth.js';
import { imageUpload, videoUpload } from '../../shared/middlewares/upload.js';
import ApiError from '../../shared/utils/ApiError.js';

// The built-in home header video is already ~40 MB
export const SITE_VIDEO_MAX_MB = 100;
// Wide banner photos (~1920px) are bigger than the usual 3 MB photo limit
export const PAGE_BANNER_MAX_MB = 5;

// Runs before the upload so an unknown key never writes a file
function checkVideoKey(req, res, next) {
  if (!VIDEO_KEYS.includes(req.params.key)) throw ApiError.notFound(`Unknown video "${req.params.key}"`);
  next();
}

function checkBannerKey(req, res, next) {
  if (!PAGE_BANNER_KEYS.includes(req.params.key)) throw ApiError.notFound(`Unknown page "${req.params.key}"`);
  next();
}

function checkSpecialityVideoKey(req, res, next) {
  if (!SPECIALITY_VIDEO_KEYS.includes(req.params.key)) throw ApiError.notFound(`Unknown speciality page "${req.params.key}"`);
  next();
}

function checkSpecialityEquipmentKey(req, res, next) {
  if (!SPECIALITY_EQUIPMENT_KEYS.includes(req.params.key)) throw ApiError.notFound(`Unknown speciality page "${req.params.key}"`);
  next();
}

// Website: which videos to play
export const publicSiteRoutes = Router();
publicSiteRoutes.get('/', siteController.getPublic);

// Admin panel: Settings → Website videos / Speciality videos / Home page stats / Page banners / Home procedures
export const adminSiteRoutes = Router();
adminSiteRoutes.use(protect);
adminSiteRoutes.get('/', siteController.get);
adminSiteRoutes.post('/videos/:key', checkVideoKey, videoUpload(MEDIA_FOLDER, 'video', SITE_VIDEO_MAX_MB), siteController.uploadVideo);
adminSiteRoutes.delete('/videos/:key', checkVideoKey, siteController.resetVideo);
adminSiteRoutes.put('/hero-stats', siteController.updateHeroStats);
adminSiteRoutes.post(
  '/speciality-videos/:key',
  checkSpecialityVideoKey,
  videoUpload(MEDIA_FOLDER, 'video', SITE_VIDEO_MAX_MB),
  siteController.uploadSpecialityVideo,
);
adminSiteRoutes.delete('/speciality-videos/:key', checkSpecialityVideoKey, siteController.resetSpecialityVideo);
adminSiteRoutes.post('/banners/:key', checkBannerKey, imageUpload(MEDIA_FOLDER, 'image', PAGE_BANNER_MAX_MB), siteController.uploadPageBanner);
adminSiteRoutes.delete('/banners/:key', checkBannerKey, siteController.resetPageBanner);
adminSiteRoutes.put('/procedures', siteController.updateProcedures);
adminSiteRoutes.post('/procedures/cards/:cardId/image', imageUpload(MEDIA_FOLDER, 'image', PAGE_BANNER_MAX_MB), siteController.uploadProcedureImage);
adminSiteRoutes.delete('/procedures/cards/:cardId/image', siteController.removeProcedureImage);
adminSiteRoutes.put('/speciality-equipment/:key', checkSpecialityEquipmentKey, siteController.updateSpecialityEquipment);
adminSiteRoutes.post(
  '/speciality-equipment/:key/machines/:machineId/image',
  checkSpecialityEquipmentKey,
  imageUpload(MEDIA_FOLDER, 'image', PAGE_BANNER_MAX_MB),
  siteController.uploadSpecialityEquipmentImage,
);
adminSiteRoutes.delete(
  '/speciality-equipment/:key/machines/:machineId/image',
  checkSpecialityEquipmentKey,
  siteController.removeSpecialityEquipmentImage,
);
adminSiteRoutes.put('/testimonials', siteController.updateTestimonials);
adminSiteRoutes.post('/testimonials/stories/:storyId/image', imageUpload(MEDIA_FOLDER, 'image', PAGE_BANNER_MAX_MB), siteController.uploadTestimonialImage);
adminSiteRoutes.delete('/testimonials/stories/:storyId/image', siteController.removeTestimonialImage);
