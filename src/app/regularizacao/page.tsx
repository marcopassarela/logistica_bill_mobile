import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import RegularizacaoForm from "./form";

export default async function RegularizacaoPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.privacySetupComplete) {
    redirect("/dashboard");
  }

  return (
    <RegularizacaoForm
      name={user.name}
      initialBirthDate={user.birthDate ?? null}
    />
  );
}