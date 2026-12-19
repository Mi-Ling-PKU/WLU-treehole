const REPLY_TONES = [
  "reply-tone-0",
  "reply-tone-1",
  "reply-tone-2",
  "reply-tone-3",
  "reply-tone-4",
  "reply-tone-5",
  "reply-tone-6",
  "reply-tone-7"
];

export const OP_AUTHOR_TONE = "bg-mist text-moss";

export function replyAuthorTone(authorId: string, postAuthorId: string, authorSequence: number) {
  if (authorId === postAuthorId) {
    return OP_AUTHOR_TONE;
  }
  const index = Math.max(0, authorSequence - 1) % REPLY_TONES.length;
  return `reply-tone-label ${REPLY_TONES[index]}`;
}

export function replyAuthorSurface(authorId: string, postAuthorId: string, authorSequence: number) {
  if (authorId === postAuthorId) {
    return "";
  }
  const index = Math.max(0, authorSequence - 1) % REPLY_TONES.length;
  return `reply-tone ${REPLY_TONES[index]}`;
}
