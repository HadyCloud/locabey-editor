import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { finishNewApp } from "@/sites/connect";
import { GithubError } from "@/sites/github";

/** GitHub sends the admin back here once the App is created. */
export async function GET(request: Request): Promise<Response> {
  const user = await requireAdmin();
  const query = new URL(request.url).searchParams;
  let done = false;
  try {
    done = await finishNewApp(user.id, query.get("state") ?? "", query.get("code") ?? "");
  } catch (e) {
    if (!(e instanceof GithubError)) throw e;
    console.error("[github]", e.message);
  }
  redirect(`/admin/github${done ? "" : "?error=1"}`);
}
