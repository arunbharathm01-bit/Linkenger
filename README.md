# Chatsite

A production-ready real-time chatroom application inspired by TeenChat, xat, and Discord. Built with React 19, Vite, Tailwind CSS, Firebase Auth, Firestore, Cloudinary image uploads, Framer Motion, React Router, React Hook Form, Zod, React Hot Toast, React Icons, and a Socket.io client adapter for a future Node.js realtime backend.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Add your Firebase web app credentials and Cloudinary unsigned upload settings to `.env.local`, then enable Email/Password and Google providers in Firebase Authentication.

```env
VITE_CLOUDINARY_CLOUD_NAME=your-cloud-name
VITE_CLOUDINARY_UPLOAD_PRESET=your-unsigned-upload-preset
# Optional: place all app uploads under this Cloudinary folder
VITE_CLOUDINARY_FOLDER=chatsite
```

## Firebase

```bash
npm run build
firebase deploy
```

Firestore security rules are included in `firestore.rules`. Hosting rewrites are configured in `firebase.json`.

## Admin setup

Mock admin emails live in `src/config/admins.js`. On first login, matching users are created with the `admin` role. In production, manage admin elevation from trusted backend code or the Firebase console.
