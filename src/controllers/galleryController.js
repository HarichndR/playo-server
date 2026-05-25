const GalleryItem = require('../models/GalleryItem');
const cloudinary = require('../config/cloudinary');

// @GET /api/gallery — Get all gallery highlights
exports.getGalleryItems = async (req, res, next) => {
  try {
    const { sport } = req.query;
    const filter = {};
    if (sport && sport !== 'all') {
      filter.sport = sport;
    }
    const items = await GalleryItem.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, items });
  } catch (err) {
    next(err);
  }
};

// @POST /api/gallery — Admin/Staff: Upload highlights (direct base64)
exports.createGalleryItem = async (req, res, next) => {
  try {
    const { title, description, sport, media, mediaType } = req.body;
    if (!title || !media) {
      return res.status(400).json({ success: false, message: 'Title and media are required' });
    }

    // Upload to Cloudinary with auto resource_type (handles both pictures & video files)
    const result = await cloudinary.uploader.upload(media, {
      folder: 'playo_gallery',
      resource_type: 'auto',
    });

    const item = await GalleryItem.create({
      title,
      description,
      sport,
      mediaUrl: result.secure_url,
      mediaType: mediaType || (result.resource_type === 'video' ? 'video' : 'image'),
    });

    res.status(201).json({ success: true, item });
  } catch (err) {
    next(err);
  }
};

// @DELETE /api/gallery/:id — Admin/Staff: Remove gallery highlights
exports.deleteGalleryItem = async (req, res, next) => {
  try {
    const item = await GalleryItem.findByIdAndDelete(req.params.id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }
    res.json({ success: true, message: 'Gallery item deleted successfully' });
  } catch (err) {
    next(err);
  }
};
