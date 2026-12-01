const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
    cloud_name:process.env.CLOUD_NAME,
    api_key:process.env.CLOUD_API_KEY,
    api_secret:process.env.CLOUD_API_SECRET
});

 
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'SoulToConnect',
    allowedFormats: ["png","jpg","jpeg"],
  },
});

// Execution evidence can be an image, short video, or PDF. Keep the existing
// Keep image uploads restricted to image resources.
const proofStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'SoulToConnect/booking-proofs',
    resource_type: 'auto',
    allowedFormats: ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'mp4', 'mov'],
  },
});

module.exports = {
    cloudinary,
    storage,
    proofStorage,
}
