import mongoose from 'mongoose';
import SiteSetting, { PAGE_BANNER_KEYS, SPECIALITY_EQUIPMENT_KEYS, SPECIALITY_VIDEO_KEYS } from './site.model.js';
import ApiError from '../../shared/utils/ApiError.js';
import { cacheDel, cacheGet, cacheSet } from '../../config/cache.js';
import { publicFileUrl, removeStoredFile } from '../../shared/middlewares/upload.js';

export const MEDIA_FOLDER = 'site';
export const PUBLIC_SITE_KEY = 'site:public';

const videoField = (key) => `${key}Video`;
const bannerField = (key) => `pageBanners.${key}`;
const specialityVideoField = (key) => `specialityVideos.${key}`;
const getPath = (obj, dotted) => dotted.split('.').reduce((o, k) => o?.[k], obj);

// The single settings document, created on first use
function getSettings() {
  return SiteSetting.findOneAndUpdate({}, {}, { upsert: true, new: true, setDefaultsOnInsert: true });
}

const loc = (field) => ({ en: field?.en || '', hi: field?.hi || '' });

const toPublic = (s) => ({
  introVideo: s.introVideo,
  heroVideo: s.heroVideo,
  heroStats: s.heroStats.map(({ icon, value, label }) => ({ icon, value, label: loc(label) })),
  pageBanners: Object.fromEntries(PAGE_BANNER_KEYS.map((key) => [key, s.pageBanners?.[key] || ''])),
  specialityVideos: Object.fromEntries(SPECIALITY_VIDEO_KEYS.map((key) => [key, s.specialityVideos?.[key] || ''])),
  specialityEquipment: Object.fromEntries(
    SPECIALITY_EQUIPMENT_KEYS.map((key) => {
      const sec = s.specialityEquipment?.[key];
      return [
        key,
        {
          titlePrefix: loc(sec?.titlePrefix),
          titleHighlight: loc(sec?.titleHighlight),
          description: loc(sec?.description),
          machines: (sec?.machines || []).map((m) => ({
            id: String(m._id),
            preset: m.preset || '',
            image: m.image || '',
            tag: loc(m.tag),
            name: loc(m.name),
            description: loc(m.description),
            specs: (m.specs || []).map(loc),
          })),
        },
      ];
    }),
  ),
  procedures: {
    title: loc(s.procedures?.title),
    subtitle: loc(s.procedures?.subtitle),
    cards: (s.procedures?.cards || []).map((c) => ({
      id: String(c._id),
      preset: c.preset,
      image: c.image,
      title: loc(c.title),
      subtitle: loc(c.subtitle),
      description: loc(c.description),
      href: c.href,
    })),
  },
  testimonials: {
    title: loc(s.testimonials?.title),
    subtitle: loc(s.testimonials?.subtitle),
    stories: (s.testimonials?.stories || []).map((st) => ({
      id: String(st._id),
      image: st.image || '',
      quote: loc(st.quote),
      name: loc(st.name),
      location: loc(st.location),
      procedure: loc(st.procedure),
      doctor: loc(st.doctor),
      fullStory: loc(st.fullStory),
      pages: Array.isArray(st.pages) ? st.pages : ['home'],
    })),
  },
});

/* ----------------------------- Public (website) ----------------------------- */

// Redis first, then MongoDB: { introVideo, heroVideo, heroStats, pageBanners } — '' / [] = use the website's built-in video / numbers / image
export async function getPublicSettings() {
  const cached = await cacheGet(PUBLIC_SITE_KEY);
  if (cached) return { data: cached, source: 'cache' };
  const data = toPublic(await getSettings());
  await cacheSet(PUBLIC_SITE_KEY, data);
  return { data, source: 'db' };
}

/* ---------------------------------- Admin ---------------------------------- */

export function getAdminSettings() {
  return getSettings();
}

// Sets one media field (a section's video or a page's banner) in a single atomic write and deletes the
// file it replaced, so every replaced upload is removed even when two uploads overlap. The built-in
// videos and images live in the website's code, not in uploads, so they are never deleted.
// `uploadedFile` = the new file on disk, deleted again if the write fails so it never lingers unused.
async function swapMedia(path, value, uploadedFile) {
  let before;
  try {
    before = await SiteSetting.findOneAndUpdate({}, { $set: { [path]: value } }, { upsert: true, new: false }).lean();
  } catch (err) {
    if (uploadedFile) await removeStoredFile(MEDIA_FOLDER, uploadedFile);
    throw err;
  }
  const previous = getPath(before, path);
  if (previous && previous !== value) await removeStoredFile(MEDIA_FOLDER, previous);
  await cacheDel(PUBLIC_SITE_KEY);
  return getSettings();
}

// Replaces one section's video; the previously uploaded video of that section is deleted
export function setVideo(key, file) {
  if (!file) throw ApiError.badRequest('Choose a video to upload (field "video")');
  return swapMedia(videoField(key), publicFileUrl(MEDIA_FOLDER, file.filename), file.filename);
}

// Back to the built-in video: the uploaded file is deleted
export function resetVideo(key) {
  return swapMedia(videoField(key), '');
}

// Replaces one page's top banner image; the previously uploaded image of that page is deleted
export function setPageBanner(key, file) {
  if (!file) throw ApiError.badRequest('Choose an image to upload (field "image")');
  return swapMedia(bannerField(key), publicFileUrl(MEDIA_FOLDER, file.filename), file.filename);
}

// Back to the page's built-in banner: the uploaded image is deleted
export function resetPageBanner(key) {
  return swapMedia(bannerField(key), '');
}

// Replaces one speciality page's video (or the default for all of them); the previous upload is deleted
export function setSpecialityVideo(key, file) {
  if (!file) throw ApiError.badRequest('Choose a video to upload (field "video")');
  return swapMedia(specialityVideoField(key), publicFileUrl(MEDIA_FOLDER, file.filename), file.filename);
}

// Back to the default / built-in video: the uploaded file is deleted
export function resetSpecialityVideo(key) {
  return swapMedia(specialityVideoField(key), '');
}

// Replaces the home header stats. [] = back to the website's built-in numbers.
export async function updateHeroStats(body) {
  if (!Array.isArray(body?.heroStats)) throw ApiError.badRequest('Send the stats as a list (field "heroStats")');
  const heroStats = body.heroStats.map((stat) => ({ icon: stat?.icon, value: stat?.value, label: stat?.label }));
  const settings = await getSettings();
  settings.heroStats = heroStats;
  await settings.save();
  await cacheDel(PUBLIC_SITE_KEY);
  return settings;
}

const hasText = (value) => typeof value === 'string' && value.trim() !== '';

const keepIdAndImage = (previous) => {
  const byId = new Map(previous.map((item) => [String(item._id), item]));
  return (incoming) => {
    const existing = incoming?._id && byId.get(String(incoming._id));
    return { ...(existing && { _id: existing._id }), image: existing?.image || '' };
  };
};

async function removeDroppedImages(previous, saved) {
  const kept = new Set(saved.map((item) => String(item._id)));
  await Promise.all(previous.filter((item) => !kept.has(String(item._id))).map((item) => removeStoredFile(MEDIA_FOLDER, item.image)));
}

/* -------------------- Home page "Advanced Surgical Procedures" -------------------- */

// Replaces the section's heading and cards. Cards keep their `_id` (and uploaded image) when it's sent
// back; images of removed cards are deleted. Images are changed only through setProcedureImage.
// { title: {}, subtitle: {}, cards: [] } = back to the website's built-in section.
export async function updateProcedures(body) {
  if (!Array.isArray(body?.cards)) throw ApiError.badRequest('Send the cards as a list (field "cards")');
  const settings = await getSettings();
  const previous = settings.procedures?.cards || [];
  const base = keepIdAndImage(previous);

  const cards = body.cards.map((card) => ({
    ...base(card),
    preset: card?.preset ?? '',
    title: card?.title,
    subtitle: card?.subtitle,
    description: card?.description,
    href: card?.href ?? '',
  }));
  settings.procedures = { title: body.title ?? {}, subtitle: body.subtitle ?? {}, cards };
  await settings.save();

  await removeDroppedImages(previous, settings.procedures.cards);
  await cacheDel(PUBLIC_SITE_KEY);
  return settings;
}

// Sets (file) or clears (no file) one subdocument item's uploaded image; the image it replaces is deleted
async function swapListItemImage(listPath, itemId, file, notFoundMessage) {
  const value = file ? publicFileUrl(MEDIA_FOLDER, file.filename) : '';
  let before = null;
  if (mongoose.isValidObjectId(itemId)) {
    before = await SiteSetting.findOneAndUpdate(
      { [`${listPath}._id`]: itemId },
      { $set: { [`${listPath}.$.image`]: value } },
      { new: false, projection: { [`${listPath}.$`]: 1 } },
    ).lean();
  }
  if (!before) {
    if (file) await removeStoredFile(MEDIA_FOLDER, file.filename);
    throw ApiError.notFound(notFoundMessage);
  }
  const previous = getPath(before, listPath)?.[0]?.image;
  if (previous && previous !== value) await removeStoredFile(MEDIA_FOLDER, previous);
  await cacheDel(PUBLIC_SITE_KEY);
  return getSettings();
}

// Sets (file) or clears (no file) one card's uploaded image; the image it replaces is deleted
export function setProcedureImage(cardId, file) {
  return swapListItemImage('procedures.cards', cardId, file, 'Card not found. Save the cards first, then add the image.');
}

/* ------------------ Speciality pages "Equipment We Use" section ------------------ */

// Replaces one speciality key's heading and machines list. Kept machines keep their `_id` and uploaded
// image; images of removed machines are deleted. Empty heading + [] = back to shared default / built-in.
export async function updateSpecialityEquipment(key, body) {
  if (!Array.isArray(body?.machines)) throw ApiError.badRequest('Send the machines as a list (field "machines")');
  const settings = await getSettings();
  const previous = settings.specialityEquipment?.[key]?.machines || [];
  const base = keepIdAndImage(previous);

  const machines = body.machines.map((machine) => {
    // Blank spec rows are dropped; anything else is left to the schema to validate
    const specs = Array.isArray(machine?.specs) ? machine.specs.filter((s) => hasText(s?.en) || hasText(s?.hi)) : [];
    return {
      ...base(machine),
      preset: machine?.preset ?? '',
      tag: machine?.tag,
      name: machine?.name,
      description: machine?.description,
      specs,
    };
  });

  if (!settings.specialityEquipment) settings.specialityEquipment = {};
  settings.specialityEquipment[key] = {
    titlePrefix: body.titlePrefix ?? {},
    titleHighlight: body.titleHighlight ?? {},
    description: body.description ?? {},
    machines,
  };
  await settings.save();

  await removeDroppedImages(previous, settings.specialityEquipment[key].machines);
  await cacheDel(PUBLIC_SITE_KEY);
  return settings;
}

// Sets (file) or clears (no file) one equipment machine's uploaded image; the replaced image is deleted
export function setSpecialityEquipmentImage(key, machineId, file) {
  return swapListItemImage(
    `specialityEquipment.${key}.machines`,
    machineId,
    file,
    'Machine not found. Save the equipment section first, then add the image.',
  );
}

/* ------------------------------- Patients' Stories ------------------------------- */

// Replaces the section's heading and stories. Kept stories preserve their `_id` and uploaded photo;
// photos of removed stories are deleted. { title: {}, subtitle: {}, stories: [] } = back to built-in.
export async function updateTestimonials(body) {
  if (!Array.isArray(body?.stories)) throw ApiError.badRequest('Send the stories as a list (field "stories")');
  const settings = await getSettings();
  const previous = settings.testimonials?.stories || [];
  const base = keepIdAndImage(previous);

  const stories = body.stories.map((story) => ({
    ...base(story),
    quote: story?.quote,
    name: story?.name,
    location: story?.location,
    procedure: story?.procedure,
    doctor: story?.doctor,
    fullStory: story?.fullStory,
    pages: Array.isArray(story?.pages) ? [...new Set(story.pages)] : ['home'],
  }));

  settings.testimonials = { title: body.title ?? {}, subtitle: body.subtitle ?? {}, stories };
  await settings.save();

  await removeDroppedImages(previous, settings.testimonials.stories);
  await cacheDel(PUBLIC_SITE_KEY);
  return settings;
}

// Sets (file) or clears (no file) one story's patient photo; the replaced photo is deleted
export function setTestimonialImage(storyId, file) {
  return swapListItemImage('testimonials.stories', storyId, file, 'Story not found. Save the stories first, then add the photo.');
}
