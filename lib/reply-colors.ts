const REPLY_TONES = [
  "reply-tone reply-tone-0",
  "reply-tone reply-tone-1",
  "reply-tone reply-tone-2",
  "reply-tone reply-tone-3",
  "reply-tone reply-tone-4",
  "reply-tone reply-tone-5",
  "reply-tone reply-tone-6",
  "reply-tone reply-tone-7"
];

export const OP_AUTHOR_TONE = "bg-mist text-moss";

export function replyAuthorTone(authorId: string, postAuthorId: string, authorSequence: number) {
  if (authorId === postAuthorId) {
    return OP_AUTHOR_TONE;
  }
  const index = Math.max(0, authorSequence - 1) % REPLY_TONES.length;
  return REPLY_TONES[index];
}
