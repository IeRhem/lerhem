import { Suspense } from "react";
import LoginForm from "./LoginForm";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ magic?: string; expired?: string }>;
}) {
  const { magic, expired } = await searchParams;
  return (
    <LoginForm
      magicToken={typeof magic === "string" ? magic : undefined}
      sessionExpired={expired === "1"}
    />
  );
}

export default function LoginPage(props: {
  searchParams: Promise<{ magic?: string; expired?: string }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-12">
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Loading sign-in…</p>
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
