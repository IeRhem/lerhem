"use client";

import { useCallback, useState } from "react";
import type { GitHubRepoListOut, GitHubRepoOut } from "@lerhem/api-client";

export interface UseGithubReposResult {
  repos: GitHubRepoOut[];
  authenticated: boolean;
  username: string;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  reload: () => Promise<void>;
  ensureLoaded: () => void;
}

export function useGithubRepos(): UseGithubReposResult {
  const [repos, setRepos] = useState<GitHubRepoOut[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState("IeRhem");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/github/repos", {
        method: "GET",
        cache: "no-store",
      });
      const payload = (await response.json()) as
        | GitHubRepoListOut
        | { detail?: string };

      if (!response.ok || !("repos" in payload)) {
        setError(
          "detail" in payload && payload.detail
            ? payload.detail
            : "Failed to load repositories from GitHub.",
        );
        return;
      }

      setRepos(payload.repos);
      setAuthenticated(payload.authenticated);
      setUsername(payload.username);
      setLoaded(true);
    } catch {
      setError("Network error while fetching GitHub repositories.");
    } finally {
      setLoading(false);
    }
  }, []);

  const ensureLoaded = useCallback(() => {
    if (!loaded && !loading) {
      void reload();
    }
  }, [loaded, loading, reload]);

  return {
    repos,
    authenticated,
    username,
    loading,
    loaded,
    error,
    reload,
    ensureLoaded,
  };
}
