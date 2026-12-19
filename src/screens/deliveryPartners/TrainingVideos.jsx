import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/admin/useConfirm";
import { useToast } from "@/components/admin/Toaster";
import {
  useRemoveTrainingVideo,
  useReorderTrainingVideos,
  useSaveTrainingVideo,
  useTrainingVideos,
} from "@/hooks/admin/useTrainingVideos";
import AdminLayout from "../AdminLayout";

/**
 * The rider app's training videos: YouTube links, in the order riders see them. Riders don't have
 * to finish them to go online (client, 2026-12-20).
 */
export default function TrainingVideos() {
  const toast = useToast();
  const confirm = useConfirm();
  const videos = useTrainingVideos();
  const save = useSaveTrainingVideo();
  const remove = useRemoveTrainingVideo();
  const reorder = useReorderTrainingVideos();
  const [editing, setEditing] = useState(null); // null | "new" | video
  const list = videos.data ?? [];
  const busy = save.isPending || remove.isPending || reorder.isPending;

  const move = (index, delta) => {
    const ids = list.map((v) => v._id);
    [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
    reorder.mutate(ids, { onError: (err) => toast.error(err, "Could not change the order.") });
  };

  const toggle = (v) =>
    save.mutate(
      { id: v._id, body: { isActive: !v.isActive } },
      {
        onSuccess: () => toast.success(v.isActive ? `${v.title} is hidden from riders` : `${v.title} is shown to riders`),
        onError: (err) => toast.error(err, "Could not change this video."),
      },
    );

  const askRemove = (v) =>
    confirm.ask({
      title: `Remove ${v.title}?`,
      description:
        "Riders will no longer see it, and the record of who watched it is deleted. The video stays on YouTube. To take it away for a while, switch it off instead.",
      confirmLabel: "Remove",
      tone: "danger",
      onConfirm: () =>
        remove.mutateAsync(v._id, {
          onSuccess: () => toast.success(`${v.title} removed`),
          onError: (err) => toast.error(err, "Could not remove this video."),
        }),
    });

  return (
    <AdminLayout
      title="Training videos"
      breadcrumb="Delivery Partners"
      subtitle="YouTube videos riders can watch in the app, in this order. Watching them isn't required to go online."
      action={
        editing === null ? (
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" /> Add video
          </Button>
        ) : null
      }
    >
      {editing !== null ? (
        <VideoForm
          key={editing === "new" ? "new" : editing._id}
          video={editing === "new" ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <Card>
        <CardContent className="p-4">
          {videos.isError ? (
            <p role="alert" className="text-sm text-brand-maroon">
              {videos.error?.message ?? "Could not load the training videos."}
            </p>
          ) : videos.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No training videos yet. Add a YouTube link and riders will see it in the app.
            </p>
          ) : (
            <ol className="divide-y divide-brand-cream/60">
              {list.map((v, i) => (
                <li key={v._id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="flex shrink-0">
                    <Button size="icon" variant="ghost" aria-label={`Move ${v.title} up`} disabled={i === 0 || busy} onClick={() => move(i, -1)}>
                      <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Move ${v.title} down`}
                      disabled={i === list.length - 1 || busy}
                      onClick={() => move(i, 1)}
                    >
                      <ArrowDown aria-hidden="true" />
                    </Button>
                  </div>
                  <img
                    src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    className="h-[68px] w-[120px] shrink-0 rounded-lg bg-brand-cream/40 object-cover"
                  />
                  <div className="min-w-[180px] flex-1">
                    <p className="text-sm font-semibold">
                      {i + 1}. {v.title}
                    </p>
                    {v.description ? <p className="text-xs text-muted-foreground">{v.description}</p> : null}
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-orange"
                    >
                      Open on YouTube <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={v.isActive} disabled={busy} onCheckedChange={() => toggle(v)} aria-label={`Show ${v.title} to riders`} />
                    {v.isActive ? "Shown" : "Hidden"}
                  </label>
                  <div className="flex">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(v)} aria-label={`Edit ${v.title}`}>
                      <Pencil aria-hidden="true" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => askRemove(v)} aria-label={`Remove ${v.title}`}>
                      <Trash2 aria-hidden="true" /> Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
      {confirm.dialog}
    </AdminLayout>
  );
}

function VideoForm({ video, onDone }) {
  const toast = useToast();
  const save = useSaveTrainingVideo();
  const [f, setF] = useState({ url: video?.url ?? "", title: video?.title ?? "", description: video?.description ?? "" });
  const [error, setError] = useState(null);
  const set = (k) => (e) => {
    setF((x) => ({ ...x, [k]: e.target.value }));
    setError(null);
  };

  async function submit(e) {
    e.preventDefault();
    const url = f.url.trim();
    const title = f.title.trim();
    if (!url) return setError("Paste the video's YouTube link.");
    if (video && !title) return setError("Enter a title.");
    try {
      await save.mutateAsync({
        id: video?._id,
        body: { url, description: f.description.trim(), ...(title ? { title } : {}) },
      });
      toast.success(video ? "Video saved" : "Video added. Riders can watch it now.");
      onDone();
    } catch (err) {
      setError(err.message ?? "Could not save this video.");
    }
  }

  return (
    <Card className="mb-4">
      <CardContent className="p-5">
        <form onSubmit={submit} noValidate className="space-y-4">
          <h2 className="text-base font-bold">{video ? "Edit video" : "Add a video"}</h2>
          <div className="space-y-1.5">
            <Label htmlFor="tv-url">YouTube link</Label>
            <Input id="tv-url" value={f.url} maxLength={500} autoFocus placeholder="https://www.youtube.com/watch?v=…" onChange={set("url")} />
            <p className="text-xs text-muted-foreground">
              The video must be Public or Unlisted on YouTube. Private videos can&apos;t be played in the app.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tv-title">{video ? "Title" : "Title (leave empty to use YouTube's)"}</Label>
            <Input id="tv-title" value={f.title} maxLength={120} onChange={set("title")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tv-description">Description (optional)</Label>
            <Textarea id="tv-description" value={f.description} maxLength={500} onChange={set("description")} />
          </div>
          {error ? (
            <p role="alert" className="text-sm font-medium text-brand-maroon">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onDone} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : video ? "Save" : "Add video"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
