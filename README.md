# Linkenger

Linkenger is a responsive real-time community chat app built with React, Vite, Firebase Authentication, Cloud Firestore, and Cloudinary. It is designed around one permanent Main Room, private chats, friendships, and admin-led room management.

## Features

- Linkenger branding, responsive layout, and persisted animated light/dark themes
- Permanent **Main Room** that is created by an admin and joined automatically by signed-in users
- Admin-only room creation, editing, pinning, and deletion (Main Room cannot be deleted or left)
- Real-time public and private chat with replies, reactions, recent-message editing, delete actions, typing, seen markers, and online state
- Cloudinary unsigned image uploads with drag-and-drop image selection and lazy media rendering
- GIPHY search, trending GIFs, preview-before-send, load-more, and recent search history
- Click-to-play, privacy-enhanced YouTube previews for `youtube.com` and `youtu.be` links
- Friend requests with incoming/outgoing live status, accept, reject, cancel, remove, and duplicate prevention
- Notification unread badges, optional sound, and browser notification permission controls

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Add your Firebase web app credentials, Cloudinary unsigned upload settings, and optional GIPHY client key to `.env.local`. Then enable Email/Password and Google providers in Firebase Authentication.

```env
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_UPLOAD_PRESET=your-unsigned-upload-preset
# Optional: place all app uploads under this Cloudinary folder
VITE_CLOUDINARY_FOLDER=linkenger
VITE_GIPHY_API_KEY=your-giphy-api-key
```

Configure the Cloudinary preset as **unsigned** and restrict it to image formats. These values are Vite client variables; never place a Cloudinary API secret in this project.

## Firebase

```bash
npm run build
firebase deploy
```

Firestore security rules are included in `firestore.rules`. Hosting rewrites are configured in `firebase.json`. The first trusted Linkenger admin session creates the `main` room; all later sign-ins join it automatically.

## Vercel deployment

Set the same `VITE_*` variables in the Vercel project settings, then deploy from the project root:

```bash
npx vercel --prod
```

Vercel builds the static Vite output. Firebase and Cloudinary configuration remain client-side environment variables managed by Vercel, not committed to the repository.

## Admin setup

Mock admin emails live in `src/config/admins.js`. On first login, matching users are created with the `admin` role. In production, manage admin elevation from trusted backend code or the Firebase console.
