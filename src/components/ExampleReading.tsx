import { useState } from "react";

export function ExampleReading({ reading }: { reading: string }) {
  const [visible, setVisible] = useState(true);
  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={visible}
        className="min-h-8 text-sm font-medium text-primary underline-offset-4 hover:underline"
        onClick={(event) => {
          event.stopPropagation();
          setVisible((value) => !value);
        }}
      >
        {visible ? "隐藏注音" : "显示注音"}
      </button>
      {visible && (
        <p lang="ja" className="font-jp text-base text-muted-foreground">
          {reading}
        </p>
      )}
    </div>
  );
}
