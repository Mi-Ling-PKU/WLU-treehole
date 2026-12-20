export function NoticeParagraph({ text }: { text: string }) {
  return (
    <p>
      {text.split(/\*\*([^*]+)\*\*/g).map((part, index) =>
        index % 2 ? (
          <strong key={index} className="font-bold text-ink">
            {part.split(/==([^=]+)==/g).map((word, i) =>
              i % 2 ? <span key={i} className="text-moss">{word}</span> : word
            )}
          </strong>
        ) : part
      )}
    </p>
  );
}
