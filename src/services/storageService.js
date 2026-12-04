const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;
const CLOUDINARY_FOLDER = import.meta.env.VITE_CLOUDINARY_FOLDER;

function getCloudinaryConfig() {
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    throw new Error(
      'Uploads are not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.',
    );
  }

  return { cloudName: CLOUDINARY_CLOUD_NAME, uploadPreset: CLOUDINARY_UPLOAD_PRESET };
}

function ensureImage(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('Please select an image file.');
  }
}

function ensureAudio(file) {
  if (!file || !(file.type?.startsWith('audio/') || file.type === 'video/webm')) {
    throw new Error('Record a valid audio message first.');
  }
}

function audioExtension(file) {
  const type = file.type || '';
  if (type.includes('mp4')) return 'm4a';
  if (type.includes('ogg')) return 'ogg';
  if (type.includes('wav')) return 'wav';
  return 'webm';
}

function buildFolder(...segments) {
  return segments.filter(Boolean).join('/');
}

export async function uploadFile(folder, file, onProgress) {
  const { cloudName, uploadPreset } = getCloudinaryConfig();
  ensureImage(file);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const targetFolder = buildFolder(CLOUDINARY_FOLDER, folder);
  if (targetFolder) formData.append('folder', targetFolder);

  onProgress?.(0);

  let response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      { method: 'POST', body: formData },
    );
  } catch {
    throw new Error('Unable to reach the image upload service. Please check your connection and try again.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.secure_url) {
    throw new Error(payload.error?.message || 'Image upload failed. Please try again.');
  }

  onProgress?.(100);
  return payload.secure_url;
}

export function uploadAvatar(uid, file, onProgress) {
  return uploadFile(buildFolder('avatars', uid), file, onProgress);
}

export function uploadCover(uid, file, onProgress) {
  return uploadFile(buildFolder('covers', uid), file, onProgress);
}

export function uploadRoomBanner(roomId, file, onProgress) {
  return uploadFile(buildFolder('room-banners', roomId), file, onProgress);
}

export function uploadAttachment(roomId, uid, file, onProgress) {
  return uploadFile(buildFolder('attachments', roomId, uid), file, onProgress);
}

export async function uploadAudio(scope, uid, file, onProgress) {
  const { cloudName, uploadPreset } = getCloudinaryConfig();
  ensureAudio(file);

  const formData = new FormData();
  formData.append('file', file, file.name || `voice-${Date.now()}.${audioExtension(file)}`);
  formData.append('upload_preset', uploadPreset);

  const targetFolder = buildFolder(CLOUDINARY_FOLDER, 'attachments', scope, uid);
  if (targetFolder) formData.append('folder', targetFolder);

  onProgress?.(0);

  let response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`,
      { method: 'POST', body: formData },
    );
  } catch {
    throw new Error('Unable to reach the audio upload service. Please check your connection and try again.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.secure_url) {
    throw new Error(payload.error?.message || 'Audio upload failed. Please try again.');
  }

  onProgress?.(100);
  return payload.secure_url;
}
