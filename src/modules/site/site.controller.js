import ApiError from '../../shared/utils/ApiError.js';
import * as siteService from './site.service.js';

export async function getPublic(req, res) {
  const { data, source } = await siteService.getPublicSettings();
  res.set('X-Cache', source === 'cache' ? 'HIT' : 'MISS');
  res.json({ success: true, data });
}

export async function get(req, res) {
  res.json({ success: true, data: await siteService.getAdminSettings() });
}

export async function uploadVideo(req, res) {
  res.json({ success: true, data: await siteService.setVideo(req.params.key, req.file) });
}

export async function resetVideo(req, res) {
  res.json({ success: true, data: await siteService.resetVideo(req.params.key) });
}

export async function uploadSpecialityVideo(req, res) {
  res.json({ success: true, data: await siteService.setSpecialityVideo(req.params.key, req.file) });
}

export async function resetSpecialityVideo(req, res) {
  res.json({ success: true, data: await siteService.resetSpecialityVideo(req.params.key) });
}

export async function updateHeroStats(req, res) {
  res.json({ success: true, data: await siteService.updateHeroStats(req.body ?? {}) });
}

export async function uploadPageBanner(req, res) {
  res.json({ success: true, data: await siteService.setPageBanner(req.params.key, req.file) });
}

export async function resetPageBanner(req, res) {
  res.json({ success: true, data: await siteService.resetPageBanner(req.params.key) });
}

export async function updateProcedures(req, res) {
  res.json({ success: true, data: await siteService.updateProcedures(req.body ?? {}) });
}

export async function uploadProcedureImage(req, res) {
  if (!req.file) throw ApiError.badRequest('Choose an image to upload (field "image")');
  res.json({ success: true, data: await siteService.setProcedureImage(req.params.cardId, req.file) });
}

export async function removeProcedureImage(req, res) {
  res.json({ success: true, data: await siteService.setProcedureImage(req.params.cardId, null) });
}

export async function updateSpecialityEquipment(req, res) {
  res.json({ success: true, data: await siteService.updateSpecialityEquipment(req.params.key, req.body ?? {}) });
}

export async function uploadSpecialityEquipmentImage(req, res) {
  if (!req.file) throw ApiError.badRequest('Choose an image to upload (field "image")');
  res.json({ success: true, data: await siteService.setSpecialityEquipmentImage(req.params.key, req.params.machineId, req.file) });
}

export async function removeSpecialityEquipmentImage(req, res) {
  res.json({ success: true, data: await siteService.setSpecialityEquipmentImage(req.params.key, req.params.machineId, null) });
}

export async function updateTestimonials(req, res) {
  res.json({ success: true, data: await siteService.updateTestimonials(req.body ?? {}) });
}

export async function uploadTestimonialImage(req, res) {
  if (!req.file) throw ApiError.badRequest('Choose a photo to upload (field "image")');
  res.json({ success: true, data: await siteService.setTestimonialImage(req.params.storyId, req.file) });
}

export async function removeTestimonialImage(req, res) {
  res.json({ success: true, data: await siteService.setTestimonialImage(req.params.storyId, null) });
}
