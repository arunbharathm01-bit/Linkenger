import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../lib/firebase';

export function uploadFile(path, file, onProgress) {
  return new Promise((resolve, reject) => {
    const fileRef = ref(storage, path);
    const task = uploadBytesResumable(fileRef, file);
    task.on(
      'state_changed',
      (snapshot) => {
        const percent = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress?.(percent);
      },
      reject,
      async () => {
        resolve(await getDownloadURL(task.snapshot.ref));
      },
    );
  });
}

export function uploadAvatar(uid, file, onProgress) {
  return uploadFile(`avatars/${uid}/${Date.now()}-${file.name}`, file, onProgress);
}

export function uploadCover(uid, file, onProgress) {
  return uploadFile(`covers/${uid}/${Date.now()}-${file.name}`, file, onProgress);
}

export function uploadRoomBanner(roomId, file, onProgress) {
  return uploadFile(`room-banners/${roomId}/${Date.now()}-${file.name}`, file, onProgress);
}

export function uploadAttachment(roomId, uid, file, onProgress) {
  return uploadFile(`attachments/${roomId}/${uid}/${Date.now()}-${file.name}`, file, onProgress);
}
