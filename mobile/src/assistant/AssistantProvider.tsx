import { createContext, use, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';

import { askAssistant } from '@/api/assistant';
import { useAuth } from '@/auth/AuthProvider';
import type { AssistantAnswer } from '@/types/assistant';
import { withTimeout } from '@/utils/withTimeout';

const answerTimeout = 30_000;

export type ChatMessage = { id: number; question: string } & (
  | { status: 'waiting' }
  | { status: 'failed' }
  | { status: 'answered'; answer: AssistantAnswer }
);

type AssistantContextValue = {
  chats: Partial<Record<string, ChatMessage[]>>;
  /** Without a submission ID it goes to the general chat. Ignored while an answer is awaited. */
  ask: (question: string, submissionId?: string) => void;
  retry: (message: ChatMessage, submissionId?: string) => void;
};

const AssistantContext = createContext<AssistantContextValue | null>(null);
const generalChat = 'general';

/**
 * Keeps one chat for each device in memory, never on the phone's storage. Logging out removes
 * this provider, and the chats with it.
 */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const { logOut } = useAuth();
  const [chats, setChats] = useState<AssistantContextValue['chats']>({});
  const waiting = useRef(new Set<string>());
  const lastId = useRef(0);

  const send = useCallback(
    async (id: number, question: string, submissionId?: string) => {
      const chat = submissionId ?? generalChat;
      if (waiting.current.has(chat)) return;
      waiting.current.add(chat);
      const save = (message: ChatMessage) =>
        setChats((current) => {
          const others = (current[chat] ?? []).filter((item) => item.id !== id);
          return { ...current, [chat]: [...others, message] };
        });
      save({ id, question, status: 'waiting' });
      const result = await withTimeout(
        () => askAssistant({ question, submissionId }),
        answerTimeout,
      );
      waiting.current.delete(chat);
      if (result.ok) save({ id, question, status: 'answered', answer: result.data });
      else if (result.error === 'invalidSession') await logOut();
      else save({ id, question, status: 'failed' });
    },
    [logOut],
  );

  const value = useMemo(
    () => ({
      chats,
      ask: (question: string, submissionId?: string) => {
        lastId.current += 1;
        send(lastId.current, question, submissionId);
      },
      retry: ({ id, question }: ChatMessage, submissionId?: string) => {
        send(id, question, submissionId);
      },
    }),
    [chats, send],
  );
  return <AssistantContext value={value}>{children}</AssistantContext>;
}

export function useChat(submissionId?: string) {
  const value = use(AssistantContext);
  if (!value) throw new Error('useChat must be used inside AssistantProvider');
  return {
    messages: value.chats[submissionId ?? generalChat] ?? [],
    ask: (question: string) => value.ask(question, submissionId),
    retry: (message: ChatMessage) => value.retry(message, submissionId),
  };
}
