"use client";

import { deleteFile } from "@/lib/actions/files";

export function DeleteFileButton({ fileId, exchangeId }: { fileId: string; exchangeId: string }) {
  return (
    <form
      action={deleteFile.bind(null, fileId, exchangeId)}
      onSubmit={(e) => {
        if (!confirm("Delete this file?")) e.preventDefault();
      }}
    >
      <button type="submit" className="text-xs text-[var(--text3)] hover:text-[var(--accent5)]">
        Delete
      </button>
    </form>
  );
}
