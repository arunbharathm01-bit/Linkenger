import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';

const PROJECT_ID = 'demo-linkenger-rules';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const [host, portValue] = FIRESTORE_EMULATOR.split(':');
const port = Number(portValue);
const { FieldValue, Timestamp } = firebase.firestore;
const FIXTURE_TIME = Timestamp.fromMillis(1_760_000_000_000);

let testEnv;

function securityTest(name, fn) {
  test(name, { concurrency: false }, fn);
}

function userData(uid, overrides = {}) {
  const defaults = {
    uid,
    username: uid.replace(/[^a-z0-9_]/g, '').slice(0, 18) || 'member',
    displayName: `${uid[0]?.toUpperCase() || 'U'}${uid.slice(1)}`,
    email: `${uid}@example.com`,
    photoURL: '',
    coverURL: '',
    bio: 'Using Linkenger for secure chat.',
    role: 'user',
    status: 'online',
    isMuted: false,
    isBanned: false,
    createdAt: FIXTURE_TIME,
    lastSeen: FIXTURE_TIME,
    country: '',
    friends: [],
    blocked: [],
    rooms: [],
    theme: 'dark',
    notificationsEnabled: true,
  };
  return { ...defaults, ...overrides };
}

function publicUserData(profile, overrides = {}) {
  const {
    uid, username, displayName, photoURL, coverURL, bio, role, status, country, createdAt, lastSeen,
  } = profile;
  return {
    uid,
    username,
    displayName,
    photoURL,
    coverURL,
    bio,
    role,
    status,
    country,
    createdAt,
    lastSeen,
    ...overrides,
  };
}

function roomData(overrides = {}) {
  return {
    name: 'General Room',
    description: 'A room for careful security testing.',
    visibility: 'public',
    bannerURL: '',
    ownerId: 'admin',
    ownerName: 'Admin',
    moderators: [],
    members: ['alice'],
    isPinned: false,
    pinnedMessages: [],
    typing: {},
    createdAt: FIXTURE_TIME,
    updatedAt: FIXTURE_TIME,
    ...overrides,
  };
}

function roomMessage(overrides = {}) {
  return {
    roomId: 'public-room',
    uid: 'alice',
    username: 'alice',
    avatar: '',
    role: 'user',
    authorId: 'alice',
    authorName: 'Alice',
    authorPhoto: '',
    authorRole: 'user',
    text: 'A normal room message.',
    attachments: [],
    replyTo: null,
    reactions: {},
    seenBy: ['alice'],
    pinned: false,
    editedAt: null,
    deletedAt: null,
    clientMessageId: 'client-message-alice-0001',
    createdAt: FieldValue.serverTimestamp(),
    ...overrides,
  };
}

function privateMessage(overrides = {}) {
  const data = roomMessage({
    authorName: 'Alice',
    clientMessageId: 'private-message-alice-0001',
    ...overrides,
  });
  delete data.roomId;
  delete data.pinned;
  return data;
}

function memberProfile(profile, overrides = {}) {
  return {
    uid: profile.uid,
    displayName: profile.displayName,
    username: profile.username,
    photoURL: profile.photoURL,
    ...overrides,
  };
}

function privateChatData(first, second, overrides = {}) {
  return {
    members: [first.uid, second.uid],
    memberProfiles: {
      [first.uid]: memberProfile(first),
      [second.uid]: memberProfile(second),
    },
    lastMessage: '',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    ...overrides,
  };
}

function friendRequestData(from, to, overrides = {}) {
  return {
    from: from.uid,
    fromName: from.username,
    fromPhoto: from.photoURL,
    to: to.uid,
    status: 'pending',
    createdAt: FieldValue.serverTimestamp(),
    ...overrides,
  };
}

function notificationData(from, to, overrides = {}) {
  return {
    userId: to.uid,
    type: 'friend-request',
    title: 'New friend request',
    body: `${from.username} wants to connect.`,
    entityId: `${from.uid}_${to.uid}`,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
    ...overrides,
  };
}

function dbFor(uid, token = {}) {
  return testEnv.authenticatedContext(uid, token).firestore();
}

function serverTimestamp() {
  return FieldValue.serverTimestamp();
}

function arrayUnion(...items) {
  return FieldValue.arrayUnion(...items);
}

async function seedFixture() {
  const alice = userData('alice', {
    email: 'alice@example.com',
    friends: ['bob', 'diana'],
    rooms: ['main', 'public-room', 'private-room'],
  });
  const bob = userData('bob', {
    email: 'bob@example.com',
    friends: ['alice'],
    rooms: ['main', 'public-room', 'private-room'],
  });
  const carol = userData('carol', { email: 'carol@example.com' });
  const diana = userData('diana', { email: 'diana@example.com', friends: ['alice'] });
  const mallory = userData('mallory', { email: 'mallory@example.com' });
  const admin = userData('admin', {
    username: 'administrator',
    displayName: 'Administrator',
    email: 'arunbharathm01@gmail.com',
    role: 'admin',
    rooms: ['main', 'public-room', 'private-room'],
  });

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const batch = db.batch();
    [alice, bob, carol, diana, mallory, admin].forEach((profile) => {
      batch.set(db.doc(`users/${profile.uid}`), profile);
      batch.set(db.doc(`publicUsers/${profile.uid}`), publicUserData(profile));
    });
    batch.set(db.doc('rooms/main'), roomData({
      name: 'Main Room',
      description: 'The shared room that must never be deleted.',
      members: ['alice', 'bob', 'admin'],
      isPinned: true,
    }));
    batch.set(db.doc('rooms/public-room'), roomData({ members: ['alice', 'bob', 'admin'] }));
    batch.set(db.doc('rooms/private-room'), roomData({
      name: 'Private Room',
      description: 'A private room with a member ACL.',
      visibility: 'private',
      members: ['alice', 'bob', 'admin'],
    }));
    batch.set(db.doc('messages/public-alice'), roomMessage({
      createdAt: FIXTURE_TIME,
      clientMessageId: 'seed-public-message-alice',
    }));
    batch.set(db.doc('messages/private-room-alice'), roomMessage({
      roomId: 'private-room',
      createdAt: FIXTURE_TIME,
      clientMessageId: 'seed-private-room-message',
    }));
    batch.set(db.doc('privateChats/alice_bob'), privateChatData(alice, bob, {
      createdAt: FIXTURE_TIME,
      updatedAt: FIXTURE_TIME,
    }));
    batch.set(db.doc('privateChats/alice_bob/messages/alice-message'), privateMessage({
      createdAt: FIXTURE_TIME,
      clientMessageId: 'seed-private-message-alice',
    }));
    batch.set(db.doc('friendRequests/carol_alice'), friendRequestData(carol, alice, {
      createdAt: FIXTURE_TIME,
    }));
    batch.set(db.doc('notifications/carol_alice'), notificationData(carol, alice, {
      createdAt: FIXTURE_TIME,
    }));
    await batch.commit();
  });
}

before(async () => {
  const rules = await readFile(new URL('../firestore.rules', import.meta.url), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host, port, rules },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedFixture();
});

after(async () => {
  await testEnv?.cleanup();
});

// Users and private profiles
securityTest('[ALLOW] a user reads their own private profile', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('users/alice').get());
});

securityTest('[DENY] a user reads another user\'s private profile', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('users/alice').get());
});

securityTest('[ALLOW] a user updates a permitted private preference', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('users/alice').update({ theme: 'ocean', notificationsEnabled: false }));
});

securityTest('[ALLOW] a synchronized profile update changes user and public profile together', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  const batch = alice.batch();
  batch.update(alice.doc('users/alice'), { displayName: 'Alice Prime', lastSeen: serverTimestamp() });
  batch.update(alice.doc('publicUsers/alice'), { displayName: 'Alice Prime', lastSeen: serverTimestamp() });
  await assertSucceeds(batch.commit());
});

securityTest('[DENY] a user changes their own role', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('users/alice').update({ role: 'admin' }));
});

securityTest('[DENY] a user changes another user\'s private profile', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('users/alice').update({ theme: 'light' }));
});

securityTest('[DENY] a user creates a user profile with an admin role', async () => {
  const attacker = dbFor('attacker', { email: 'attacker@example.com', email_verified: true });
  const profile = userData('attacker', { email: 'attacker@example.com', role: 'admin', createdAt: serverTimestamp(), lastSeen: serverTimestamp() });
  const batch = attacker.batch();
  batch.set(attacker.doc('users/attacker'), profile);
  batch.set(attacker.doc('publicUsers/attacker'), publicUserData(profile));
  await assertFails(batch.commit());
});

securityTest('[ALLOW] the trusted verified admin identity creates an admin profile pair', async () => {
  const trusted = dbFor('trustedadmin', { email: 'arunbharathm01@gmail.com', email_verified: true });
  const profile = userData('trustedadmin', {
    username: 'trustedadmin',
    email: 'arunbharathm01@gmail.com',
    role: 'admin',
    createdAt: serverTimestamp(),
    lastSeen: serverTimestamp(),
  });
  const batch = trusted.batch();
  batch.set(trusted.doc('users/trustedadmin'), profile);
  batch.set(trusted.doc('publicUsers/trustedadmin'), publicUserData(profile));
  await assertSucceeds(batch.commit());
});

securityTest('[DENY] an unverified account using the trusted email creates an admin profile', async () => {
  const unverified = dbFor('unverifiedadmin', { email: 'arunbharathm01@gmail.com', email_verified: false });
  const profile = userData('unverifiedadmin', {
    username: 'unverifiedadmin',
    email: 'arunbharathm01@gmail.com',
    role: 'admin',
    createdAt: serverTimestamp(),
    lastSeen: serverTimestamp(),
  });
  const batch = unverified.batch();
  batch.set(unverified.doc('users/unverifiedadmin'), profile);
  batch.set(unverified.doc('publicUsers/unverifiedadmin'), publicUserData(profile));
  await assertFails(batch.commit());
});

securityTest('[DENY] a different verified email creates an admin profile', async () => {
  const other = dbFor('otheradmin', { email: 'other@example.com', email_verified: true });
  const profile = userData('otheradmin', {
    username: 'otheradmin',
    email: 'other@example.com',
    role: 'admin',
    createdAt: serverTimestamp(),
    lastSeen: serverTimestamp(),
  });
  const batch = other.batch();
  batch.set(other.doc('users/otheradmin'), profile);
  batch.set(other.doc('publicUsers/otheradmin'), publicUserData(profile));
  await assertFails(batch.commit());
});

securityTest('[DENY] a user directly adds an arbitrary friend without an accepted request', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('users/alice').update({ friends: ['bob', 'diana', 'mallory'] }));
});

securityTest('[DENY] a user writes an invalid profile preference value', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('users/alice').update({ theme: 'neon-green' }));
});

// Public users
securityTest('[ALLOW] an authenticated user reads a public profile', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertSucceeds(mallory.doc('publicUsers/alice').get());
});

securityTest('[DENY] a user changes their public role', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('publicUsers/alice').update({ role: 'admin' }));
});

securityTest('[DENY] a user changes another user\'s public profile', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('publicUsers/alice').update({ displayName: 'Not Alice' }));
});

securityTest('[DENY] a public profile rejects overlong profile data', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('publicUsers/alice').update({ bio: 'x'.repeat(221) }));
});

securityTest('[DENY] a public profile cannot drift from its private profile', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('publicUsers/alice').update({ displayName: 'Unsynchronized Alice' }));
});

// Rooms
securityTest('[ALLOW] an authenticated user reads a public room', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertSucceeds(mallory.doc('rooms/public-room').get());
});

securityTest('[ALLOW] a private-room member reads their room', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('rooms/private-room').get());
});

securityTest('[DENY] a non-member reads a private room', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('rooms/private-room').get());
});

securityTest('[DENY] an ordinary user creates a room', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('rooms/alice-room').set(roomData({
    ownerId: 'alice', ownerName: 'Alice', members: ['alice'], createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  })));
});

securityTest('[DENY] an ordinary user changes room moderators or pinned state', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('rooms/public-room').update({ moderators: ['alice'], isPinned: true }));
});

securityTest('[ALLOW] a user joins a public room by adding only themselves', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertSucceeds(mallory.doc('rooms/public-room').update({ members: arrayUnion('mallory') }));
});

securityTest('[DENY] a user joins a private room through a direct write', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('rooms/private-room').update({ members: arrayUnion('mallory') }));
});

securityTest('[DENY] the trusted admin cannot delete the main room', async () => {
  const admin = dbFor('admin', { email: 'arunbharathm01@gmail.com', email_verified: true });
  await assertFails(admin.doc('rooms/main').delete());
});

// Public messages
securityTest('[ALLOW] a room member reads a room message', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('messages/public-alice').get());
});

securityTest('[DENY] a non-member reads a private-room message', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('messages/private-room-alice').get());
});

securityTest('[ALLOW] a room member creates a message as themselves', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('messages/new-public-message').set(roomMessage({ clientMessageId: 'client-message-alice-0002' })));
});

securityTest('[DENY] a user forges another message author ID', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('messages/forged-author').set(roomMessage({
    authorId: 'alice', authorName: 'Alice', authorRole: 'user', seenBy: ['alice'], clientMessageId: 'forged-author-message-1',
  })));
});

securityTest('[DENY] a user forges an admin message role', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/forged-role').set(roomMessage({ authorRole: 'admin', clientMessageId: 'forged-role-message-001' })));
});

securityTest('[DENY] a muted user creates a room message', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('users/alice').update({ isMuted: true });
  });
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/muted-message').set(roomMessage({ clientMessageId: 'muted-message-alice-1' })));
});

securityTest('[DENY] a banned user creates a room message', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('users/alice').update({ isBanned: true });
  });
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/banned-message').set(roomMessage({ clientMessageId: 'banned-message-alice-1' })));
});

securityTest('[DENY] a user creates an oversized text message', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/oversized-text').set(roomMessage({
    text: 'x'.repeat(2001), clientMessageId: 'oversized-text-message-1',
  })));
});

securityTest('[DENY] a user creates a message with an oversized attachment payload', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/oversized-attachment').set(roomMessage({
    attachments: [`https://example.test/${'a'.repeat(20_000)}`], clientMessageId: 'oversized-attachment-1',
  })));
});

securityTest('[DENY] a user backdates a message instead of using a server timestamp', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/backdated-message').set(roomMessage({
    createdAt: Timestamp.fromMillis(1), clientMessageId: 'backdated-message-alice-1',
  })));
});

securityTest('[DENY] a user impersonates a different display identity in a message', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/impersonated-display').set(roomMessage({
    authorName: 'Official Support', authorPhoto: 'https://example.test/admin.png', clientMessageId: 'impersonated-display-001',
  })));
});

securityTest('[DENY] a user modifies another user\'s message', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('messages/public-alice').update({ text: 'Tampered', editedAt: serverTimestamp() }));
});

securityTest('[DENY] a message author changes protected message fields on update', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('messages/public-alice').update({ authorId: 'bob' }));
});

// Nested room feed and explicit ten-hour expiry
securityTest('[ALLOW] a room member writes to the normalized room message path with a ten-hour expiry', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('rooms/public-room/messages/nested-message').set(roomMessage({
    expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60 * 60 * 1000),
    clientMessageId: 'nested-message-alice-001',
  })));
});

securityTest('[DENY] a room message on the normalized path omits its expiry', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('rooms/public-room/messages/no-expiry').set(roomMessage({
    clientMessageId: 'nested-message-alice-002',
  })));
});

securityTest('[ALLOW] a user creates and removes only their own ignored-user relation', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  const ignoreRef = alice.doc('users/alice/ignored/bob');
  await assertSucceeds(ignoreRef.set({ uid: 'bob', createdAt: serverTimestamp() }));
  await assertSucceeds(ignoreRef.delete());
});

securityTest('[DENY] a user changes another member\'s ignored-user relation', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('users/alice/ignored/bob').set({ uid: 'bob', createdAt: serverTimestamp() }));
});

// Reactions
securityTest('[ALLOW] an authorized room member creates their own reaction', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('messages/public-alice/reactions/alice_👍').set({
    uid: 'alice', emoji: '👍', roomId: 'public-room', createdAt: serverTimestamp(),
  }));
});

securityTest('[DENY] a user creates a reaction on a message they cannot access', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('messages/private-room-alice/reactions/mallory_👍').set({
    uid: 'mallory', emoji: '👍', roomId: 'private-room', createdAt: serverTimestamp(),
  }));
});

securityTest('[DENY] a user forges a reaction UID', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('messages/public-alice/reactions/alice_👍').set({
    uid: 'alice', emoji: '👍', roomId: 'public-room', createdAt: serverTimestamp(),
  }));
});

securityTest('[DENY] a duplicate reaction ID is not writable as an update', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  const reaction = alice.doc('messages/public-alice/reactions/alice_👍');
  await assertSucceeds(reaction.set({ uid: 'alice', emoji: '👍', roomId: 'public-room', createdAt: serverTimestamp() }));
  await assertFails(reaction.set({ uid: 'alice', emoji: '👍', roomId: 'public-room', createdAt: serverTimestamp() }));
});

securityTest('[DENY] a user deletes another user\'s reaction', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('messages/public-alice/reactions/alice_👍').set({
    uid: 'alice', emoji: '👍', roomId: 'public-room', createdAt: serverTimestamp(),
  }));
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('messages/public-alice/reactions/alice_👍').delete());
});

// Private chats and private messages
securityTest('[ALLOW] a private-chat member reads the chat and its messages', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('privateChats/alice_bob').get());
  await assertSucceeds(alice.doc('privateChats/alice_bob/messages/alice-message').get());
});

securityTest('[DENY] a non-member cannot read a private chat or guess its message path', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('privateChats/alice_bob').get());
  await assertFails(mallory.doc('privateChats/alice_bob/messages/alice-message').get());
});

securityTest('[ALLOW] a private-chat member creates a message as themselves', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('privateChats/alice_bob/messages/new-private-message').set(privateMessage({
    clientMessageId: 'new-private-message-alice-1',
  })));
});

securityTest('[DENY] a private-chat non-member creates a message', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('privateChats/alice_bob/messages/mallory-message').set(privateMessage({
    authorId: 'mallory', authorName: 'Mallory', seenBy: ['mallory'], clientMessageId: 'mallory-private-message-1',
  })));
});

securityTest('[DENY] a private-chat member forges another message author', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('privateChats/alice_bob/messages/forged-private-author').set(privateMessage({
    authorId: 'bob', authorName: 'Bob', seenBy: ['bob'], clientMessageId: 'forged-private-author-1',
  })));
});

securityTest('[DENY] a member adds themselves or another user to an existing private chat', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('privateChats/alice_bob').update({ members: ['alice', 'mallory'] }));
});

securityTest('[DENY] a member removes another member from a private chat', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('privateChats/alice_bob').update({ members: ['bob'] }));
});

securityTest('[ALLOW] mutual unblocked friends create the deterministic private chat', async () => {
  const aliceProfile = userData('alice', { friends: ['bob', 'diana'] });
  const dianaProfile = userData('diana', { friends: ['alice'] });
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('privateChats/alice_diana').set(privateChatData(aliceProfile, dianaProfile)));
});

securityTest('[ALLOW] mutual friends create and message the new deterministic dms path', async () => {
  const aliceProfile = userData('alice', { friends: ['bob', 'diana'] });
  const bobProfile = userData('bob', { friends: ['alice'] });
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('dms/alice_bob').set(privateChatData(aliceProfile, bobProfile)));
  await assertSucceeds(alice.doc('dms/alice_bob/messages/new-dm-message').set(privateMessage({
    clientMessageId: 'new-dm-message-alice-001',
  })));
});

securityTest('[DENY] a dms write is blocked once either member ignores the other', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('dms/alice_bob').set(privateChatData(
      userData('alice', { friends: ['bob', 'diana'] }), userData('bob', { friends: ['alice'] }),
    ));
    await context.firestore().doc('users/bob/ignored/alice').set({ uid: 'alice', createdAt: FIXTURE_TIME });
  });
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('dms/alice_bob/messages/blocked-dm-message').set(privateMessage({
    clientMessageId: 'blocked-dm-message-alice-1',
  })));
});

securityTest('[DENY] a private-chat creator falsifies the other member\'s profile', async () => {
  const aliceProfile = userData('alice', { friends: ['bob', 'diana'] });
  const dianaProfile = userData('diana', { friends: ['alice'] });
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('privateChats/alice_diana').set(privateChatData(aliceProfile, dianaProfile, {
    memberProfiles: {
      alice: memberProfile(aliceProfile),
      diana: memberProfile(dianaProfile, { displayName: 'Not Diana' }),
    },
  })));
});

// Friend requests, blocks, and notifications
securityTest('[ALLOW] a user sends a legitimate friend request', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  const from = userData('mallory');
  const to = userData('diana');
  await assertSucceeds(mallory.doc('friendRequests/mallory_diana').set(friendRequestData(from, to)));
});

securityTest('[ALLOW] the recipient accepts a legitimate request in the required atomic batch', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  const batch = alice.batch();
  batch.update(alice.doc('users/alice'), {
    friends: arrayUnion('carol'),
    lastFriendRequestId: 'carol_alice',
    lastFriendUid: 'carol',
  });
  batch.update(alice.doc('users/carol'), {
    friends: arrayUnion('alice'),
    lastFriendRequestId: 'carol_alice',
    lastFriendUid: 'alice',
  });
  batch.update(alice.doc('friendRequests/carol_alice'), { status: 'accepted', updatedAt: serverTimestamp() });
  batch.delete(alice.doc('notifications/carol_alice'));
  await assertSucceeds(batch.commit());
});

securityTest('[ALLOW] a recipient rejects a pending request', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('friendRequests/carol_alice').update({ status: 'rejected', updatedAt: serverTimestamp() }));
});

securityTest('[ALLOW] a sender cancels their own pending request', async () => {
  const carol = dbFor('carol', { email: 'carol@example.com', email_verified: true });
  await assertSucceeds(carol.doc('friendRequests/carol_alice').update({ status: 'cancelled', updatedAt: serverTimestamp() }));
});

securityTest('[DENY] a user forges a friend request from another user', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  const bob = userData('bob');
  const carol = userData('carol');
  await assertFails(alice.doc('friendRequests/bob_carol').set(friendRequestData(bob, carol)));
});

securityTest('[DENY] a recipient accepts a request without the required friendship updates', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertFails(alice.doc('friendRequests/carol_alice').update({ status: 'accepted', updatedAt: serverTimestamp() }));
});

securityTest('[DENY] a user directly changes another user\'s friend list', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('users/alice').update({ friends: ['diana'] }));
});

securityTest('[ALLOW] a user creates and removes only their own block relationship', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('users/alice').update({ blocked: arrayUnion('mallory') }));
  await assertSucceeds(alice.doc('users/alice').update({ blocked: FieldValue.arrayRemove('mallory') }));
});

securityTest('[DENY] an unrelated user modifies another user\'s blocks', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('users/alice').update({ blocked: ['mallory'] }));
});

securityTest('[DENY] a block prevents direct friend-request and private-chat writes', async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('users/alice').update({ blocked: ['diana'] });
  });
  const diana = dbFor('diana', { email: 'diana@example.com', email_verified: true });
  const dianaProfile = userData('diana', { friends: ['alice'] });
  const aliceProfile = userData('alice', { friends: ['bob', 'diana'], blocked: ['diana'] });
  await assertFails(diana.doc('friendRequests/diana_alice').set(friendRequestData(dianaProfile, aliceProfile)));
  await assertFails(diana.doc('privateChats/alice_diana').set(privateChatData(aliceProfile, dianaProfile)));
});

securityTest('[ALLOW] a friend-request notification is created atomically with its request', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  const from = userData('mallory');
  const to = userData('diana');
  const batch = mallory.batch();
  batch.set(mallory.doc('friendRequests/mallory_diana'), friendRequestData(from, to));
  batch.set(mallory.doc('notifications/mallory_diana'), notificationData(from, to));
  await assertSucceeds(batch.commit());
});

securityTest('[ALLOW] only the notification recipient reads and marks it read', async () => {
  const alice = dbFor('alice', { email: 'alice@example.com', email_verified: true });
  await assertSucceeds(alice.doc('notifications/carol_alice').get());
  await assertSucceeds(alice.doc('notifications/carol_alice').update({ read: true, readAt: serverTimestamp() }));
});

securityTest('[DENY] another user reads or updates a private notification', async () => {
  const bob = dbFor('bob', { email: 'bob@example.com', email_verified: true });
  await assertFails(bob.doc('notifications/carol_alice').get());
  await assertFails(bob.doc('notifications/carol_alice').update({ read: true, readAt: serverTimestamp() }));
});

securityTest('[DENY] a user forges a notification without its corresponding request', async () => {
  const mallory = dbFor('mallory', { email: 'mallory@example.com', email_verified: true });
  await assertFails(mallory.doc('notifications/mallory_diana').set(notificationData(userData('mallory'), userData('diana'))));
});
