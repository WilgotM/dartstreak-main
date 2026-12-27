import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export default function SessionActions() {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [action, setAction] = useState<"delete" | "logout" | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);

  async function logOut() {
    setAction("logout");
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch {
      toast.error(t("account.signOutError"));
      setAction(null);
    }
  }

  async function deleteAccount() {
    if (action) return;
    setAction("delete");
    setDeleteFailed(false);
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session || session.user.id !== user.id)
        throw new Error("Session changed");
      const { data, error } = await supabase.functions.invoke(
        "delete-account",
        {
          headers: { Authorization: `Bearer ${session.access_token}` },
        },
      );
      if (error || data?.error || data?.success === false)
        throw new Error("Deletion failed");
    } catch {
      setAction(null);
      setDeleteFailed(true);
      return;
    }
    setDialogOpen(false);
    toast.success(t("profile.deleteAccountSuccess"));
    await logOut();
  }

  return (
    <div className="account-session">
      <button
        type="button"
        className="account-logout"
        disabled={!!action}
        onClick={logOut}
      >
        <LogOut aria-hidden size={18} />
        {action === "logout" ? t("common.loading") : t("auth.logout")}
      </button>
      <AlertDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (action) return;
          setDialogOpen(open);
          setDeleteFailed(false);
        }}
      >
        <AlertDialogTrigger asChild>
          <button type="button" className="account-delete" disabled={!!action}>
            {t("profile.deleteAccount")}
          </button>
        </AlertDialogTrigger>
        <AlertDialogContent className="account-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("profile.deleteAccountConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("profile.deleteAccountConfirmDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteFailed && (
            <p role="alert">{t("profile.deleteAccountError")}</p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!action}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!!action}
              onClick={(event) => {
                event.preventDefault();
                void deleteAccount();
              }}
            >
              {action === "delete"
                ? t("profile.deleting")
                : t("profile.deleteAccount")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
