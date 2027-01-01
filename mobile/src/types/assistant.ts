/** What the assistant can talk about. Loaded when the chat opens. */
export type AssistantInfo = {
  /** The device the user came from. Null in the general chat. */
  device: { name: string; reference: string } | null;
  suggestions: string[];
  supportPhone: string;
};

export type AssistantAnswer = {
  text: string;
  /** False when there is no reliable answer, so the app offers a call to support. */
  reliable: boolean;
};
