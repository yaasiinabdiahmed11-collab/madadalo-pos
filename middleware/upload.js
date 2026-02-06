const path = require('path');
const multer = require('multer');
const fs = require('fs');

const uploadDir = path.join(__dirname, '..', 'public', 'images');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.round(Math.random()*1e9)}${ext}`;
    cb(null, name);
  }
});

function fileFilter(req, file, cb) {
  // Accept any image/* mimetype (covers webp, svg, etc.) and common extensions as a fallback
  const allowedExt = /\.jpe?g$|\.png$|\.gif$|\.webp$|\.svg$/i;
  const mimetypeOk = file.mimetype && file.mimetype.startsWith('image/');
  const ext = path.extname(file.originalname || '').toLowerCase();
  const extOk = allowedExt.test(ext);
  if (mimetypeOk || extOk) cb(null, true);
  else cb(new Error('Only image files are allowed (jpg, png, gif, webp, svg)'));
}

const upload = multer({ storage, fileFilter, limits: { fileSize: 2 * 1024 * 1024 } }); // 2MB

module.exports = upload;