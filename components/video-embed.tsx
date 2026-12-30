export function VideoEmbed({ url, title }: { url: string | null | undefined; title: string }) {
  if (!url) return null;
  const embed = toEmbedUrl(url);
  if (!embed) return null;
  if (embed.kind === "file") {
    return (
      <video className="mt-4 w-full rounded-lg border border-line" controls preload="metadata">
        <source src={embed.src} type="video/mp4" />
      </video>
    );
  }
  return (
    <iframe
      className="mt-4 aspect-video w-full rounded-lg border border-line"
      src={embed.src}
      title={title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  );
}

function toEmbedUrl(url: string): { kind: "file" | "iframe"; src: string } | null {
  try {
    const parsed = new URL(url);
    if (parsed.pathname.endsWith(".mp4") || parsed.hostname.includes("supabase")) {
      return { kind: "file", src: url };
    }
    if (parsed.hostname.includes("youtube.com") || parsed.hostname.includes("youtu.be")) {
      const id = parsed.hostname.includes("youtu.be")
        ? parsed.pathname.slice(1)
        : parsed.searchParams.get("v");
      return id ? { kind: "iframe", src: `https://www.youtube.com/embed/${id}` } : null;
    }
    if (parsed.hostname.includes("vimeo.com")) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      return id ? { kind: "iframe", src: `https://player.vimeo.com/video/${id}` } : null;
    }
    if (parsed.hostname.includes("loom.com")) {
      const id = parsed.pathname.split("/").filter(Boolean).pop();
      return id ? { kind: "iframe", src: `https://www.loom.com/embed/${id}` } : null;
    }
    return { kind: "iframe", src: url };
  } catch {
    return null;
  }
}
