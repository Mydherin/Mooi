import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, MessagesSquare } from 'lucide-react';
import { ChatMessageItem } from './ChatMessageItem';
import { PermissionRequestCard } from './PermissionRequestCard';
import { QuestionCard } from './QuestionCard';
import { WorkingStatus } from './WorkingStatus';
import { visibleEntries } from '@/features/sessions/lib/transcript/visibleEntries';
import type { AgentCapabilities } from '@/features/sessions/types/AgentCapabilities';
import type { SessionPendingRequest } from '@/features/sessions/types/SessionPendingRequest';
import type { TranscriptEntry } from '@/features/sessions/types/TranscriptEntry';
import { Spinner } from '@/shared/components/feedback/Spinner';
import { keyboardMotion } from '@/shared/viewport/keyboardMotion';

interface ChatMessageListProps {
  sessionId: string;
  entries: TranscriptEntry[];
  pending: SessionPendingRequest[];
  providerLabel: string;
  capabilities: AgentCapabilities;
  working: boolean;
  loading?: boolean;
  busy: boolean;
  editableToolInput: boolean;
  onAllowPermission: (requestId: string, updatedInput?: Record<string, unknown>) => void;
  onDenyPermission: (requestId: string, message?: string) => void;
  onAnswerQuestion: (requestId: string, answers: Record<string, string | string[]>) => void;
}

export const ChatMessageList = ({
  sessionId,
  entries,
  pending,
  providerLabel,
  capabilities,
  working,
  loading = false,
  busy,
  editableToolInput,
  onAllowPermission,
  onDenyPermission,
  onAnswerQuestion,
}: ChatMessageListProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLUListElement>(null);
  const pinned = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const shown = useMemo(() => visibleEntries(entries, working, capabilities.thinking), [entries, working, capabilities.thinking]);
  const hasStreamingAssistant = shown.some((entry) => entry.kind === 'assistant' && entry.streaming);
  // A question or approval hands the turn to the user: the agent's activity block settles meanwhile.
  const agentBusy = working && pending.length === 0;

  useEffect(() => {
    const list = listRef.current;
    if (list && pinned.current) list.scrollTop = list.scrollHeight;
  }, [entries, pending, working]);

  useEffect(() => {
    let lastHeight = listRef.current?.clientHeight ?? 0;
    // Runs before paint: when the keyboard (or anything else) resizes the conversation, its bottom edge
    // stays where it was, so the messages shift with the composer instead of being covered or redrawn.
    const observer = new ResizeObserver(() => {
      const list = listRef.current;
      if (!list) return;
      const delta = lastHeight - list.clientHeight;
      lastHeight = list.clientHeight;
      const before = list.scrollTop;
      if (pinned.current) list.scrollTop = list.scrollHeight;
      else if (delta !== 0) list.scrollTop += delta;
      // A keyboard move: the messages slide with the composer instead of jumping ahead of it.
      if (delta !== 0 && contentRef.current) keyboardMotion.follow(contentRef.current, list.scrollTop - before);
    });
    if (listRef.current) observer.observe(listRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, []);

  const latest = () => {
    pinned.current = true;
    setShowLatest(false);
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={listRef} aria-label="Conversation history" tabIndex={0}
        onScroll={() => {
          const list = listRef.current;
          if (!list) return;
          pinned.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
          setShowLatest(!pinned.current);
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-8 sm:py-8">
        <ul ref={contentRef} className="mx-auto w-full max-w-3xl space-y-7 sm:space-y-9">
          {shown.length === 0 && pending.length === 0 ? <li className="relative isolate flex min-h-48 animate-fade-up flex-col items-center justify-center py-8 text-center sm:py-14">
            <span className="relative flex size-14 items-center justify-center rounded-2xl border border-line bg-surface text-brand shadow-raised">
              <span aria-hidden className="absolute -inset-6 -z-10 rounded-full bg-[radial-gradient(circle,var(--glow-a),transparent_70%)]" />
              {loading || working ? <Spinner className="size-6" /> : <MessagesSquare className="size-6" />}
            </span>
            <h2 className="mt-6 text-title text-ink">{loading ? 'Loading conversation…' : working ? 'Processing your message…' : 'What shall we build?'}</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-muted">{loading ? 'Restoring the messages in this session.' : 'Describe an idea, ask about your code, or work through a change together.'}</p>
          </li> : <>
            {shown.map((entry) => <ChatMessageItem key={entry.id} sessionId={sessionId} entry={entry} providerLabel={providerLabel} capabilities={capabilities}
              live={agentBusy && entry.kind === 'assistant' && entry.streaming} />)}
            {agentBusy && !hasStreamingAssistant ? (
              <li className="animate-fade-up sm:pl-11">
                <WorkingStatus label="Thinking" />
              </li>
            ) : null}
            {pending.map((request) => (
              <li key={`pending-${request.requestId}`} aria-label={request.kind === 'question' ? 'Pending question' : 'Pending permission'}>
                {request.kind === 'permission' ? (
                  <PermissionRequestCard
                    request={request}
                    editable={editableToolInput}
                    busy={busy}
                    onAllow={onAllowPermission}
                    onDeny={onDenyPermission}
                  />
                ) : (
                  <QuestionCard request={request} busy={busy} onAnswer={onAnswerQuestion} />
                )}
              </li>
            ))}
          </>}
        </ul>
      </div>
      {showLatest ? <button type="button" onClick={latest} data-keyboard-dock className="absolute bottom-3 left-1/2 flex min-h-10 -translate-x-1/2 animate-fade-up items-center gap-2 rounded-full border border-line bg-surface/90 px-4 text-footnote font-medium text-ink shadow-pop backdrop-blur-md transition-transform hover-device:hover:-translate-y-0.5 active:scale-95"><ArrowDown className="size-4" />Latest messages</button> : null}
    </div>
  );
};
