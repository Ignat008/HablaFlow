import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@/types';

const MAX_MESSAGES = 200;

export function useChat(userId?: string, csrfToken = '') {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const initialServerLoad = useRef(false);

  useEffect(() => {
    if (!userId) {
      initialServerLoad.current = true;
      setMessages([]);
      return;
    }
    initialServerLoad.current = false;
    let active = true;
    void (async () => {
      try {
        const response = await fetch('/api/chat', { credentials: 'same-origin' });
        if (active && response.ok) {
          const data = await response.json();
          setMessages(data.messages ?? []);
        }
      } finally {
        if (active) initialServerLoad.current = true;
      }
    })();
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !csrfToken || !initialServerLoad.current) return;
    const timer = window.setTimeout(() => {
      void fetch('/api/chat', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({ messages }),
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [messages, userId, csrfToken]);

  const addMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMsg: ChatMessage = {
      ...msg,
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-(MAX_MESSAGES - 1)), newMsg]);
    return newMsg;
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    if (userId && csrfToken) {
      void fetch('/api/chat', {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: { 'X-CSRF-Token': csrfToken },
      });
    }
  }, [userId, csrfToken]);
  return { messages, addMessage, clearChat };
}
