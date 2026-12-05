import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <p className="text-sm font-semibold tracking-[0.16em] text-slate-500 uppercase">
            КП-за-Минуту
          </p>
          <h1 className="mt-3 text-2xl font-semibold text-slate-900">
            Вход в кабинет
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Зарегистрируйтесь или войдите. Демо-кабинет доступен без пароля.
          </p>
        </div>
        <div className="mt-8">
          <AuthForm />
        </div>
      </div>
    </main>
  );
}
