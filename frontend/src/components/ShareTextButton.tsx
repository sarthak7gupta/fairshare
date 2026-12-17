"use client";

import { MessageCircle } from "lucide-react";
import { copyToClipboard, whatsAppShareUrl } from "@/lib/whatsapp";

type Props = {
  message: string;
  label?: string;
  className?: string;
};

export function ShareTextButton({ message, label = "WhatsApp", className = "md-btn-secondary text-xs py-2" }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={className}
        onClick={() => void copyToClipboard(message).then(() => alert("Copied to clipboard"))}
      >
        Copy text
      </button>
      <a
        href={whatsAppShareUrl(message)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${className} inline-flex items-center gap-1.5`}
      >
        <MessageCircle className="h-3.5 w-3.5" />
        {label}
      </a>
    </div>
  );
}
