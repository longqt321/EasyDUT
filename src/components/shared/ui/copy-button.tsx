"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      if (typeof window !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      console.error("Lỗi khi sao chép:", err);
    }
  };

  return (
    <button
      onClick={onCopy}
      type="button"
      className={`px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 text-slate-200 rounded-md border border-slate-700 transition-all flex items-center gap-1.5 text-xs font-medium cursor-pointer ${className}`}
      title="Sao chép mã"
    >
      {copied ? (
        <>
          <Check className="size-3.5 text-emerald-400" />
          <span className="text-emerald-400">Đã chép</span>
        </>
      ) : (
        <>
          <Copy className="size-3.5 text-slate-400" />
          <span>Sao chép mã</span>
        </>
      )}
    </button>
  );
}
