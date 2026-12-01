import { useCallback, useEffect, useRef, useState } from 'react';

function messageTime(message) {
  return message.createdAt?.toMillis?.() || 0;
}

function composeMessages(serverMessages, pendingMessages, failedClientMessageIds) {
  const receivedClientMessageIds = new Set(
    serverMessages
      .filter((message) => !failedClientMessageIds.has(message.clientMessageId))
      .map((message) => message.clientMessageId)
      .filter(Boolean),
  );

  const merged = [
    ...serverMessages.filter((message) => !failedClientMessageIds.has(message.clientMessageId)),
    ...[...pendingMessages.values()].filter((message) => !receivedClientMessageIds.has(message.clientMessageId)),
  ];

  return merged.sort((left, right) => messageTime(left) - messageTime(right));
}

/**
 * Keeps one realtime subscription as the source of truth while temporarily
 * merging local sends until their Firestore document appears in that stream.
 */
export function useOptimisticMessages(conversationKey, subscribe) {
  const [messages, setMessages] = useState([]);
  const serverMessagesRef = useRef([]);
  const pendingMessagesRef = useRef(new Map());
  const failedClientMessageIdsRef = useRef(new Set());

  const refresh = useCallback(() => {
    setMessages(composeMessages(
      serverMessagesRef.current,
      pendingMessagesRef.current,
      failedClientMessageIdsRef.current,
    ));
  }, []);

  useEffect(() => {
    let active = true;
    serverMessagesRef.current = [];
    pendingMessagesRef.current.clear();
    failedClientMessageIdsRef.current.clear();
    setMessages([]);

    const unsubscribe = subscribe((nextMessages) => {
      if (!active) return;
      serverMessagesRef.current = nextMessages;
      nextMessages.forEach((message) => {
        if (message.clientMessageId) pendingMessagesRef.current.delete(message.clientMessageId);
      });
      refresh();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [conversationKey, refresh, subscribe]);

  const addOptimisticMessage = useCallback((message) => {
    failedClientMessageIdsRef.current.delete(message.clientMessageId);
    pendingMessagesRef.current.set(message.clientMessageId, message);
    refresh();
  }, [refresh]);

  const rejectOptimisticMessage = useCallback((message) => {
    pendingMessagesRef.current.delete(message.clientMessageId);
    // A failed local write can briefly remain in a local Firestore snapshot.
    // Hide it until the SDK removes that rejected mutation from the listener.
    failedClientMessageIdsRef.current.add(message.clientMessageId);
    refresh();
  }, [refresh]);

  return { messages, addOptimisticMessage, rejectOptimisticMessage };
}
