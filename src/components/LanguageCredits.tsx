import credits from "@/lib/data/languageCredits.txt?raw";

export function LanguageCredits() {
  return (
    <details className="mt-5 text-sm text-muted-foreground">
      <summary className="cursor-pointer py-3">词典来源与发音说明</summary>
      <div className="space-y-2 break-words rounded-xl bg-muted p-3 text-xs leading-relaxed">
        {credits
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((line) => {
            const link = line.match(/https:\/\/\S+$/u)?.[0];
            return link ? (
              <p key={line}>
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary underline"
                >
                  {line.slice(0, -link.length).trim()}
                </a>
              </p>
            ) : (
              <p key={line}>{line}</p>
            );
          })}
      </div>
    </details>
  );
}
