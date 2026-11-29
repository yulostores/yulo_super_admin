import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import client from "@/api/client";

// Team roles and accounts (super admin only) — yulo_backend routes/admin/team.routes.js.
const keys = { sections: ["admin", "team", "sections"], roles: ["admin", "team", "roles"], members: ["admin", "team", "members"] };

export const teamApi = {
  sections: () => client.get("/admin/team/sections").then((r) => r.data.data.sections),
  roles: () => client.get("/admin/team/roles").then((r) => r.data.data.roles),
  members: () => client.get("/admin/team/members").then((r) => r.data.data.members),
  createRole: (body) => client.post("/admin/team/roles", body),
  updateRole: ({ id, ...body }) => client.patch(`/admin/team/roles/${id}`, body),
  deleteRole: (id) => client.delete(`/admin/team/roles/${id}`),
  createMember: (body) => client.post("/admin/team/members", body),
  updateMember: ({ id, ...body }) => client.patch(`/admin/team/members/${id}`, body),
  deleteMember: (id) => client.delete(`/admin/team/members/${id}`),
};

export const useTeamSections = () => useQuery({ queryKey: keys.sections, queryFn: teamApi.sections, staleTime: Infinity });
export const useTeamRoles = () => useQuery({ queryKey: keys.roles, queryFn: teamApi.roles });
export const useTeamMembers = () => useQuery({ queryKey: keys.members, queryFn: teamApi.members });

export function useTeamMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.roles });
      qc.invalidateQueries({ queryKey: keys.members });
    },
  });
}
