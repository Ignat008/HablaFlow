import { useCallback, useEffect, useRef } from 'react';
import { useLocalStorage } from './useLocalStorage';
import type { ChatMessage } from '@/types';
import { supabase } from '@/lib/supabase';

const MAX_MESSAGES = 200;

export function useChat(userId?: string) {
  const [messages, setMessages] = useLocalStorage<ChatMessage[]>(`hablaflow-chat:${userId ?? 'guest'}`, []);
  const initialServerLoad = useRef(false);

  useEffect(() => {
    const client = supabase;
    if (!client || !userId) {
      initialServerLoad.current = false;
      return;
    }
    let active = true;
    void (async () => {
      const { data } = await client
        .from('chat_messages')
        .select('message')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });
      if (active) {
        const serverMessages = (data ?? [])
          .map((row) => row.message)
          .filter((message): message is ChatMessage => Boolean(message));
        setMessages(serverMessages);
      }
      initialServerLoad.current = true;
    })();
    return () => { active = false; };
  }, [userId, setMessages]);

  useEffect(() => {
    const client = supabase;
    if (!client || !userId || !initialServerLoad.current) return;
    const timer = window.setTimeout(async () => {
      const { error: deleteError } = await client
        .from('chat_messages')
        .delete()
        .eq('user_id', userId);
      if (deleteError) {
        console.error('Unable to update chat history securely.', deleteError.code);
        return;
      }
      if (messages.length > 0) {
        const rows = messages.slice(-200).map((message) => ({
          user_id: userId,
          message,
          created_at: new Date(message.timestamp).toISOString(),
        }));
        const { error } = await client.from('chat_messages').insert(rows);
        if (error) console.error('Unable to save chat history securely.', error.code);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [messages, userId]);

  const addMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const newMsg: ChatMessage = {
      ...msg,
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-(MAX_MESSAGES - 1)), newMsg]);
    return newMsg;
  }, [setMessages]);

  const clearChat = useCallback(() => {
    setMessages([]);
  }, [setMessages]);

  return { messages, addMessage, clearChat };
}
