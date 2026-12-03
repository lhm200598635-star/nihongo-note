import { Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { speakJa } from "@/lib/speech";

export function SpeakButton({ text, label = "朗读", size = "icon-touch" }: { text: string; label?: string; size?: "icon-touch" | "icon" }) {
  return (
    <Button
      type="button"
      variant="soft"
      size={size}
      aria-label={`${label}：${text}`}
      onClick={(e) => {
        e.stopPropagation();
        if (!speakJa(text)) toast.error("此浏览器不支持语音朗读");
      }}
    >
      <Volume2 />
    </Button>
  );
}
