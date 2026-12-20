export function NoticeParagraph({ text }: { text: string }) {
  return (
    <p>
      {text.split(/\*\*([^*]+)\*\*/g).map((part, index) =>
        index % 2 ? <strong key={index} className="font-bold text-moss">{part}</strong> : part
      )}
    </p>
  );
}
