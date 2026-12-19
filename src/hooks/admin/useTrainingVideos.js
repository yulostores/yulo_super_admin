import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";

const KEY = ["admin", "training-videos"];

export function useTrainingVideos() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => adminApi.listTrainingVideos().then((r) => r.data.data.videos),
  });
}

function useVideoMutation(mutationFn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    // Also after a failure: "the list has changed" means this copy is out of date.
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

// { id?, body }: adds without an id, edits with one.
export const useSaveTrainingVideo = () =>
  useVideoMutation(({ id, body }) =>
    id ? adminApi.updateTrainingVideo(id, body) : adminApi.addTrainingVideo(body),
  );
export const useRemoveTrainingVideo = () => useVideoMutation((id) => adminApi.removeTrainingVideo(id));
export const useReorderTrainingVideos = () => useVideoMutation((ids) => adminApi.reorderTrainingVideos(ids));
