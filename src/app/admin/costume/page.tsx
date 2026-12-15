import { redirect } from "next/navigation";

export default function CostumeAdminRedirect() {
  redirect("/admin?activity=fair-favorite");
}
