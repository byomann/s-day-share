import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

/** Shows who is signed in, with the sign-out link. */
export function AccountBar({ email, children }: { email: string; children?: React.ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <p className="text-sm text-muted-foreground">
      <span className="break-all">{email}</span>
      {children}
      {" · "}
      <button type="button" className="underline" onClick={() => void signOut()}>
        se déconnecter
      </button>
    </p>
  );
}
