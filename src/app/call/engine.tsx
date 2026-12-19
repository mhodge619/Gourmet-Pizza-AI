import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useEffect } from "react";

// The ElevenLabs voice library is large, so the call page loads this file only
// when the caller reaches for Call or Text only (see loadEngine in conversation.tsx).
// It renders nothing: it just hands the live call controls back to the page.

export type Call = ReturnType<typeof useConversation>;
export type CallOptions = NonNullable<Parameters<typeof useConversation>[0]>;
export type CallState = Pick<Call, "status" | "isSpeaking" | "isListening" | "isMuted">;

type Props = {
  options: CallOptions;
  onReady: (call: Call) => void;
  onChange: (state: CallState) => void;
};

function Bridge({ options, onReady, onChange }: Props) {
  const call = useConversation(options);
  const { status, isSpeaking, isListening, isMuted } = call;
  // Keep the page's handle on the latest controls (startSession, endSession, ...).
  useEffect(() => { onReady(call); });
  // Report only the values the screen shows, so the page re-renders when they change.
  useEffect(() => { onChange({ status, isSpeaking, isListening, isMuted }); },
    [status, isSpeaking, isListening, isMuted, onChange]);
  return null;
}

export default function Engine(props: Props) {
  return <ConversationProvider><Bridge {...props} /></ConversationProvider>;
}
