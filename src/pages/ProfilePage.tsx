import { lazy, Suspense } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Pencil } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ProfileSettings } from "@/components/ProfileSettings";
import PlayerIdentity from "@/features/profile/PlayerIdentity";
import { useAuth } from "@/hooks/useAuth";
import "@/features/profile/profile.css";

const MemberProfile = lazy(() => import("@/pages/Profile"));
const ProfileEditor = lazy(() => import("@/features/profile/ProfileEditor"));

function Account() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const edit = params.get("edit");
  const editing = edit === "profile" || edit === "email";
  const photo = user.user_metadata?.avatar_url ?? user.user_metadata?.picture;

  return (
    <div className="account-columns" data-editing={editing}>
      <div className="account-overview">
        <PlayerIdentity
          player={profile}
          photo={typeof photo === "string" ? photo : undefined}
        />
        {!editing && (
          <div className="account-actions">
            <Link
              to="?edit=profile"
              className="pill"
              state={{ fromAccount: true }}
            >
              <Pencil aria-hidden size={16} />
              {t("account.editProfile")}
            </Link>
            <Link className="text-action" to="/stats">
              {t("stats.statistics")}
              <ArrowUpRight aria-hidden size={17} />
            </Link>
          </div>
        )}
      </div>
      {editing ? <ProfileEditor mode={edit} key={edit} /> : <ProfileSettings />}
    </div>
  );
}

export default function ProfilePage() {
  const { id } = useParams();
  const { user } = useAuth();

  return (
    <div className="page-width account-page">
      <Suspense fallback={<div className="account-placeholder" />}>
        {id && id !== user.id ? (
          <MemberProfile key={id} id={id} />
        ) : (
          <Account key={user.id} />
        )}
      </Suspense>
    </div>
  );
}
