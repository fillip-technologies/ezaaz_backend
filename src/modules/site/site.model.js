import mongoose from 'mongoose';
import { localized, maxItems } from '../../shared/utils/schemas.js';

// Videos the admin can replace from Settings → Website videos. '' = the website uses its built-in default.
export const VIDEO_KEYS = ['intro', 'hero'];

// Pages whose top banner image the admin can replace from Settings → Page banners. '' = the page's built-in image.
// Must match PAGE_BANNERS in the website's features/site/pageBanners.js.
export const PAGE_BANNER_KEYS = [
  'about', 'doctors', 'contact', 'blogs', 'bookAppointment', 'appointmentBooking', 'research', 'caseStudies',
  'emergency', 'diagnosis', 'radiology',
  'laparoscopic', 'roboticSurgery', 'cancer', 'hernia', 'orthopaedics', 'generalSurgery', 'gastrointestinal',
  'physiotherapy', 'anaesthesia', 'plasticSurgery', 'urology', 'generalInternal', 'gynaecology',
];

// Icons the website can show next to a home header stat
export const STAT_ICONS = ['operations', 'experience', 'patients', 'doctors', 'beds', 'heart', 'ambulance', 'award'];
export const MAX_HERO_STATS = 6;

// One number in the stats bar at the bottom of the home page header, e.g. "15,000+ Total Successful Operations"
const heroStatSchema = new mongoose.Schema(
  {
    icon: { type: String, enum: STAT_ICONS, default: 'operations' },
    value: { type: String, trim: true, required: [true, 'Enter the number, e.g. 15,000+'], maxlength: 20 },
    label: { type: localized(60, true), default: () => ({}) },
  },
  { _id: false },
);

// Speciality pages whose video the admin can replace (Settings → Speciality videos). `default` plays on
// every speciality page without its own video; '' everywhere = the website's built-in video.
// Must match SPECIALITY_VIDEO_PAGES in the website's features/site/specialityVideos.js.
export const SPECIALITY_VIDEO_KEYS = [
  'default',
  'laparoscopic', 'roboticSurgery', 'cancer', 'hernia', 'orthopaedics', 'generalSurgery', 'gastrointestinal',
  'physiotherapy', 'anaesthesia', 'plasticSurgery', 'urology', 'generalInternal', 'gynaecology',
];

const specialityVideosSchema = new mongoose.Schema(
  Object.fromEntries(SPECIALITY_VIDEO_KEYS.map((key) => [key, { type: String, default: '' }])),
  { _id: false },
);

// Speciality pages whose "Advanced Technology & Equipment We Use" section can be edited from
// Settings → Speciality equipment. `default` holds shared machines for pages without their own.
// Must match SPECIALITY_EQUIPMENT_KEYS in the website's features/site/specialityEquipment.js.
export const SPECIALITY_EQUIPMENT_KEYS = [
  'default',
  'laparoscopic', 'roboticSurgery', 'cancer', 'hernia', 'orthopaedics', 'generalSurgery', 'gastrointestinal',
  'anaesthesia', 'plasticSurgery', 'urology', 'generalInternal', 'gynaecology',
];

// Built-in photos a machine can show when no image is uploaded.
// Must match EQUIPMENT_PRESET_IMAGES in the website's features/site/specialityEquipment.js.
export const EQUIPMENT_PRESETS = ['ot-suite', 'c-arm', 'lap-tower', 'anesthesia', 'robotic-console', 'micro-surgery'];
export const MAX_EQUIPMENT_MACHINES = 8;
export const MAX_EQUIPMENT_SPECS = 8;

const equipmentMachineSchema = new mongoose.Schema({
  preset: { type: String, enum: ['', ...EQUIPMENT_PRESETS], default: '' },
  image: { type: String, default: '' }, // set only through the machine image upload
  tag: { type: localized(60, true), default: () => ({}) },
  name: { type: localized(120, true), default: () => ({}) },
  description: { type: localized(600), default: () => ({}) },
  specs: { type: [localized(120, true)], default: [], validate: maxItems(MAX_EQUIPMENT_SPECS) },
});

// Empty heading / description = the page's built-in text; no machines = shared default / built-in machines
const equipmentSectionSchema = new mongoose.Schema(
  {
    titlePrefix: { type: localized(100), default: () => ({}) },
    titleHighlight: { type: localized(100), default: () => ({}) },
    description: { type: localized(500), default: () => ({}) },
    machines: { type: [equipmentMachineSchema], default: [], validate: maxItems(MAX_EQUIPMENT_MACHINES) },
  },
  { _id: false },
);

const specialityEquipmentSchema = new mongoose.Schema(
  Object.fromEntries(SPECIALITY_EQUIPMENT_KEYS.map((key) => [key, { type: equipmentSectionSchema, default: () => ({}) }])),
  { _id: false },
);

// Home page "Advanced Surgical Procedures" cards. A card without an uploaded image shows the built-in
// image named by `preset`. Must match BUILT_IN_PROCEDURES in the website's features/home/procedureCards.js.
export const PROCEDURE_PRESETS = ['laparoscopic', 'robotic', 'general-surgery', 'orthopedic', 'gynaecology'];
export const MAX_PROCEDURE_CARDS = 9;

const procedureCardSchema = new mongoose.Schema({
  preset: { type: String, enum: ['', ...PROCEDURE_PRESETS], default: '' },
  image: { type: String, default: '' }, // set only through the card image upload
  title: { type: localized(80, true), default: () => ({}) },
  subtitle: { type: localized(120), default: () => ({}) },
  description: { type: localized(400), default: () => ({}) },
  // Where the card leads: a website path (/speciality/hernia), a #section or a full link
  href: {
    type: String,
    trim: true,
    maxlength: 300,
    default: '',
    match: [/^$|^(\/(?!\/)|#|https?:\/\/)\S*$/i, 'Use a page path like /speciality/hernia, or a full https:// link'],
  },
});

// Empty title / subtitle = the website's built-in heading; no cards = the built-in cards
const proceduresSchema = new mongoose.Schema(
  {
    title: { type: localized(120), default: () => ({}) },
    subtitle: { type: localized(400), default: () => ({}) },
    cards: { type: [procedureCardSchema], default: [], validate: maxItems(MAX_PROCEDURE_CARDS) },
  },
  { _id: false },
);

// One image URL per page in PAGE_BANNER_KEYS
const pageBannersSchema = new mongoose.Schema(
  Object.fromEntries(PAGE_BANNER_KEYS.map((key) => [key, { type: String, default: '' }])),
  { _id: false },
);

// Pages where "Patients' Stories" (TestimonialsSection) can appear.
// Must match TESTIMONIAL_PAGES in the website's features/site/testimonialPages.js.
export const TESTIMONIAL_PAGE_KEYS = [
  'home',
  'laparoscopic', 'roboticSurgery', 'cancer', 'hernia', 'orthopaedics', 'generalSurgery', 'gastrointestinal',
  'anaesthesia', 'plasticSurgery', 'urology', 'generalInternal', 'gynaecology',
];
export const MAX_TESTIMONIALS = 20;

const testimonialStorySchema = new mongoose.Schema({
  image: { type: String, default: '' }, // set only through the story photo upload
  quote: { type: localized(400, true), default: () => ({}) },
  name: { type: localized(80, true), default: () => ({}) },
  location: { type: localized(100), default: () => ({}) },
  procedure: { type: localized(120), default: () => ({}) },
  doctor: { type: localized(100), default: () => ({}) },
  fullStory: { type: localized(1500), default: () => ({}) },
  pages: { type: [{ type: String, enum: TESTIMONIAL_PAGE_KEYS }], default: ['home'] },
});

// Empty title / subtitle = the website's built-in heading; no stories = the built-in stories
const testimonialsSchema = new mongoose.Schema(
  {
    title: { type: localized(120), default: () => ({}) },
    subtitle: { type: localized(500), default: () => ({}) },
    stories: { type: [testimonialStorySchema], default: [], validate: maxItems(MAX_TESTIMONIALS) },
  },
  { _id: false },
);

// One document holding site-wide settings
const siteSettingSchema = new mongoose.Schema(
  {
    // Full-screen welcome video shown the first time a visitor opens the home page
    introVideo: { type: String, default: '' },
    // Background video of the home page header (hero) section
    heroVideo: { type: String, default: '' },
    // Home header stats bar. Empty = the website shows its built-in numbers.
    heroStats: { type: [heroStatSchema], default: [], validate: maxItems(MAX_HERO_STATS) },
    // Video on each speciality page
    specialityVideos: { type: specialityVideosSchema, default: () => ({}) },
    // "Equipment We Use" section on each speciality page
    specialityEquipment: { type: specialityEquipmentSchema, default: () => ({}) },
    // Home page "Advanced Surgical Procedures" section
    procedures: { type: proceduresSchema, default: () => ({}) },
    // "Patients' Stories" section shared across Home and selected speciality pages
    testimonials: { type: testimonialsSchema, default: () => ({}) },
    // Top banner image of each inner page
    pageBanners: { type: pageBannersSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  },
);

const SiteSetting = mongoose.model('SiteSetting', siteSettingSchema);

export default SiteSetting;
