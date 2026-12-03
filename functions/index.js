const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');

initializeApp();

const db = getFirestore();

// This deliberately uses an explicit expiry field rather than Firestore TTL.
// collectionGroup also covers future room collections without needing one job
// per room.  Work is chunked to stay below batch and function limits.
exports.cleanupExpiredMessages = onSchedule('every 30 minutes', async () => {
  let deleted = 0;
  for (let page = 0; page < 5; page += 1) {
    const expired = await db.collectionGroup('messages')
      .where('expiresAt', '<=', Timestamp.now())
      .limit(400)
      .get();
    if (expired.empty) break;

    const batch = db.batch();
    expired.docs.forEach((message) => batch.delete(message.ref));
    await batch.commit();
    deleted += expired.size;
    if (expired.size < 400) break;
  }
  console.info(`Deleted ${deleted} expired Linkenger room messages.`);
});

// Admin SDK bypasses client rules.  That keeps report recipients private and
// ensures every elevated account is notified without exposing the user list.
exports.notifyStaffAboutReport = onDocumentCreated('reports/{reportId}', async (event) => {
  const report = event.data?.data();
  if (!report) return;
  const staff = await db.collection('users')
    .where('role', 'in', ['admin', 'superadmin', 'owner'])
    .get();
  const batch = db.batch();
  staff.docs.forEach((staffMember) => {
    batch.set(db.collection('notifications').doc(`report_${event.params.reportId}_${staffMember.id}`), {
      userId: staffMember.id,
      type: 'admin-report',
      title: 'New member report',
      body: `A report was filed for ${report.targetUid || 'a member'}.`,
      entityId: event.params.reportId,
      read: false,
      createdAt: Timestamp.now(),
    });
  });
  if (!staff.empty) await batch.commit();
});
