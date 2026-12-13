"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = { error: null };

const inputClass =
  "mt-2 block min-h-14 w-full rounded-xl border-2 border-slate-300 bg-white px-4 text-lg focus:border-teal-700 focus:outline-none";

export default function StaffLoginPage() {
  const [state, formAction] = useActionState(signIn, initialState);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <h1 className="text-2xl font-bold">Staff sign in</h1>

      {state.error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-lg text-red-900">
          {state.error}
        </p>
      )}

      <form action={formAction} className="mt-6">
        <label className="block">
          <span className="font-semibold">Email</span>
          <input name="email" type="email" required autoComplete="username" className={inputClass} />
        </label>
        <label className="mt-4 block">
          <span className="font-semibold">Password</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
          />
        </label>
        <SubmitButton />
      </form>
    </main>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-6 min-h-14 w-full rounded-xl bg-teal-700 text-lg font-bold text-white active:bg-teal-800 disabled:bg-slate-400"
    >
      {pending ? "Signing in…" : "Sign in"}
    </button>
  );
}
