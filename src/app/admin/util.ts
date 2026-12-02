import type { PublicTeam, Team } from "@/lib/types";

export const publicOf = (t: Team): PublicTeam => ({
  id: t.id,
  name: t.name,
  photo_url: t.photo_url,
  bio: t.bio,
  act_title: t.act_title,
  act_desc: t.act_desc,
  member_count: t.member_count,
  department: t.department,
  perform_order: t.perform_order,
});
