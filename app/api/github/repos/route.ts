import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cookiesStore = await cookies();
  const token = cookiesStore.get("gh_token")?.value;

  if (!token) {
    return NextResponse.json(
      { error: "GitHub connection not found. Please connect GitHub first." },
      { status: 401 }
    );
  }

  const allRepos: Array<{
    id: number;
    name: string;
    full_name: string;
    private: boolean;
    html_url: string;
    description: string | null;
    updated_at: string;
    language: string | null;
    default_branch: string;
    owner: { login: string };
  }> = [];

  for (let page = 1; page <= 5; page++) {
    const res = await fetch(
      `https://api.github.com/user/repos?per_page=100&page=${page}&sort=updated`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "GitHub token expired or unauthorized. Please reconnect GitHub." },
        { status: res.status === 401 ? 401 : 502 }
      );
    }

    const repos = await res.json();
    if (!Array.isArray(repos) || repos.length === 0) break;
    allRepos.push(...repos);
    if (repos.length < 100) break;
  }

  return NextResponse.json(
    allRepos.map((r) => ({
      id: r.id,
      name: r.name,
      full_name: r.full_name,
      private_: r.private,
      html_url: r.html_url,
      description: r.description,
      updated_at: r.updated_at,
      language: r.language,
      default_branch: r.default_branch,
      owner: r.owner.login,
    }))
  );
}
