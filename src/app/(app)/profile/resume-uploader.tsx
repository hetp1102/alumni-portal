"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MAX_RESUME_BYTES } from "@/lib/constants";
import { confirmResumeAction, requestResumeUploadAction } from "./actions";

export function ResumeUploader({ current }: { current?: { name: string; uploadedAt: string } | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "error" | "done"; message?: string }>({ kind: "idle" });

  async function upload(file: File) {
    if (file.type !== "application/pdf") return setStatus({ kind: "error", message: "Only PDF files are allowed." });
    if (file.size > MAX_RESUME_BYTES) return setStatus({ kind: "error", message: "Resume must be 5 MB or smaller." });
    setStatus({ kind: "busy", message: "Uploading…" });
    try {
      const ticket = await requestResumeUploadAction({ filename: file.name, size: file.size, contentType: file.type });
      if (!ticket.ok) return setStatus({ kind: "error", message: ticket.error });
      const put = await fetch(ticket.url, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: file });
      if (!put.ok) return setStatus({ kind: "error", message: "Upload failed. Check your connection and try again." });
      const result = await confirmResumeAction({ key: ticket.key, filename: file.name });
      if (!result.ok) return setStatus({ kind: "error", message: result.error ?? "Upload rejected." });
      setStatus({ kind: "done", message: "Resume uploaded." });
      router.refresh();
    } catch {
      setStatus({ kind: "error", message: "Something went wrong. Try again." });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      {current ? (
        <p className="text-sm">
          Current resume: <a className="text-indigo-800 underline" href="/api/resume" target="_blank" rel="noopener noreferrer">{current.name}</a>
          <span className="text-slate-600"> (uploaded {current.uploadedAt})</span>
        </p>
      ) : (
        <p className="text-sm text-slate-600">No resume yet. You need one before you can request a referral.</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input ref={input} id="resume" type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        <Button type="button" variant="outline" disabled={status.kind === "busy"} onClick={() => input.current?.click()}>
          {current ? "Replace resume" : "Upload resume (PDF, max 5 MB)"}
        </Button>
        <span role={status.kind === "error" ? "alert" : "status"} className={status.kind === "error" ? "text-sm text-red-800" : "text-sm text-slate-700"}>
          {status.message}
        </span>
      </div>
    </div>
  );
}
