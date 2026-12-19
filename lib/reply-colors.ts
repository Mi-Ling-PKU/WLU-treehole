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

function replyToneIndex(postId: string, authorSequence: number) {
  let hash = 2166136261;
  for (let index = 0; index < postId.length; index += 1) {
    hash = Math.imul(hash ^ postId.charCodeAt(index), 16777619);
  }
  const offset = (hash >>> 0) % REPLY_TONES.length;
  return (offset + Math.max(0, authorSequence - 1)) % REPLY_TONES.length;
}

export function replyAuthorTone(postId: string, authorId: string, postAuthorId: string, authorSequence: number) {
  if (authorId === postAuthorId) {
    return OP_AUTHOR_TONE;
  }
  const index = replyToneIndex(postId, authorSequence);
  return `reply-tone-label ${REPLY_TONES[index]}`;
}

export function replyAuthorSurface(postId: string, authorId: string, postAuthorId: string, authorSequence: number) {
  if (authorId === postAuthorId) {
    return "";
  }
  const index = replyToneIndex(postId, authorSequence);
  return `reply-tone ${REPLY_TONES[index]}`;
}

export type ReplyFade = "none" | "right" | "left" | "both";

export function replyFadeFor(scrollLeft: number, scrollWidth: number, clientWidth: number): ReplyFade {
  const maxScroll = scrollWidth - clientWidth;
  if (maxScroll <= 1) {
    return "none";
  }
  if (scrollLeft <= 1) {
    return "right";
  }
  if (scrollLeft >= maxScroll - 1) {
    return "left";
  }
  return "both";
}
