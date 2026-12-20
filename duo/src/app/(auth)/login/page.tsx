import { Suspense } from "react";
import { AuthForm } from "../AuthForm";

export default function Login() {
  return (
    <Suspense>
      <AuthForm mode="login" />
      {process.env.NODE_ENV !== "production" && (
        <p className="mt-4 text-center text-xs text-ink-faint">Demo: alex@demo.duo / demo1234 (after <code>npm run db:seed</code>)</p>
      )}
    </Suspense>
  );
}
