import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Briefcase, CalendarDays, Camera, Eye, Loader2, Star, Trash2, UserRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Ripples } from "@/components/ginie/member/MemberUi";
import UserAvatar from "@/components/ginie/UserAvatar";
import VerifiedBadge from "@/components/VerifiedBadge";
import VerificationSection from "@/components/VerificationSection";
import HelperLocationSettings from "@/components/HelperLocationSettings";
import EmailNotificationsSettings from "@/components/EmailNotificationsSettings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useVerificationStatus } from "@/hooks/useVerificationStatus";
import { usePageTitle } from "@/hooks/usePageTitle";
import { findCategory, NAMED_CATEGORIES } from "@/lib/categories";
import { uploadAvatar } from "@/lib/storage";
import { errorMessage } from "@/lib/api/errors";
import { deleteMyAccount } from "@/lib/api/actions";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const BIO_MAX = 500;
const CATEGORY_KEYS = NAMED_CATEGORIES.map((c) => ({ key: c.key, label: c.label, icon: c.icon }));

/** Shows earlier category names as the category they became, without duplicates. */
const normaliseCategories = (values: string[]) => [
  ...new Set(values.map((v) => {
    const found = findCategory(v);
    return found && found.key !== "Other" ? found.key : v;
  })),
];

const SECTIONS = [
  { id: "public-profile", label: "Public profile" },
  { id: "location", label: "Location" },
  { id: "verification", label: "Verification" },
  { id: "email", label: "Email" },
  { id: "delete-account", label: "Delete account" },
];

const splitList = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);

export default function ProfilePage() {
  const { profile, user, refreshProfile, signOut } = useAuth();
  const { status: verificationStatus } = useVerificationStatus(user?.id);
  const navigate = useNavigate();
  usePageTitle("Your profile");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteMyAccount();
      try {
        await signOut();
      } catch {
        // The session is already invalid once the account is closed.
      }
      navigate("/", { replace: true });
      toast.success("Your account has been deleted.");
    } catch (error) {
      toast.error(errorMessage(error));
      setDeleting(false);
    }
  };

  const [fullName, setFullName] = useState("");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [experienceLevel, setExperienceLevel] = useState("beginner");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || "");
    setNeighbourhood(profile.location || "");
    setBio(profile.bio || "");
    setSkills(profile.skills?.join(", ") || "");
    setQualifications(profile.qualifications?.join(", ") || "");
    setCategories(normaliseCategories(profile.categories ?? []));
    setExperienceLevel(profile.experience_level || "beginner");
  }, [profile]);

  // Keep any custom categories the member typed before chips existed.
  const customCategories = useMemo(
    () => categories.filter((c) => !CATEGORY_KEYS.some((k) => k.key === c)),
    [categories],
  );

  const toggleCategory = (key: string) =>
    setCategories((current) => (current.includes(key) ? current.filter((c) => c !== key) : [...current, key]));

  const handleAvatar = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(user.id, file);
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("user_id", user.id);
      if (error) throw error;
      await refreshProfile();
      toast.success("Photo updated");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim()) {
      toast.error("Please add your name.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim().slice(0, 100),
        location: neighbourhood.trim().slice(0, 120),
        bio: bio.trim().slice(0, BIO_MAX),
        skills: splitList(skills),
        qualifications: splitList(qualifications),
        categories,
        experience_level: experienceLevel,
      })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    await refreshProfile();
    toast.success("Profile saved");
  };

  const rating = Number(profile?.rating ?? 0);

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl animate-fade-up">
        {/* Identity */}
        <section className="relative isolate overflow-hidden rounded-[28px] bg-plum bg-[linear-gradient(135deg,#493568_0%,#302442_100%)] p-6 text-white shadow-photo sm:p-9">
          <Ripples className="absolute -right-24 -top-28 -z-10 h-[460px] w-[460px] text-lilac/[0.14]" />
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lilac">Your account</p>
          <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="relative w-fit">
              <UserAvatar src={profile?.avatar_url} name={profile?.full_name} size="xl" className="ring-4 ring-white/15" />
              <label
                htmlFor="avatar-upload"
                className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-plum-deep bg-white text-plum shadow-soft transition-colors hover:bg-lavender focus-within:ring-2 focus-within:ring-white"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
                <span className="sr-only">Change profile photo</span>
                <input id="avatar-upload" type="file" accept="image/*" onChange={handleAvatar} className="sr-only" disabled={uploading} />
              </label>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1
                  className="truncate font-serif text-[32px] font-normal leading-tight text-white sm:text-[40px]"
                  style={{ fontVariationSettings: '"opsz" 120' }}
                >
                  {profile?.full_name || "Your name"}
                </h1>
                {verificationStatus === "approved" && <VerifiedBadge size="md" tone="light" />}
              </div>
              <p className="mt-1 truncate text-sm text-white/75">
                {user?.email} <span className="text-xs">· only you can see this</span>
              </p>

              <dl className="mt-5 flex flex-wrap gap-2 text-sm">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                  <Star className={cn("h-4 w-4", rating ? "fill-lilac text-lilac" : "text-lilac")} aria-hidden="true" />
                  <dt className="sr-only">Rating</dt>
                  <dd className="text-white">{rating ? rating.toFixed(1) : "No ratings yet"}</dd>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                  <Briefcase className="h-4 w-4 text-lilac" aria-hidden="true" />
                  <dt className="sr-only">Completed jobs</dt>
                  <dd className="text-white">
                    {profile?.completed_jobs ?? 0} {profile?.completed_jobs === 1 ? "job" : "jobs"} completed
                  </dd>
                </div>
                {profile?.created_at && (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <CalendarDays className="h-4 w-4 text-lilac" aria-hidden="true" />
                    <dt className="sr-only">Member since</dt>
                    <dd className="text-white/85">Member since {formatDate(profile.created_at, "MMMM yyyy")}</dd>
                  </div>
                )}
              </dl>
            </div>

            {user && (
              <Button
                asChild
                variant="outline"
                className="h-11 shrink-0 border-white/30 bg-white/5 text-white hover:border-white/60 hover:bg-white/10 hover:text-white"
              >
                <Link to={`/helpers/${user.id}`}>
                  <Eye aria-hidden="true" /> See how others see you
                </Link>
              </Button>
            )}
          </div>
        </section>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
          <nav aria-label="Profile sections" className="hidden lg:block">
            <div className="sticky top-24 space-y-1 text-sm">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-plum">On this page</p>
              {SECTIONS.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-lg px-3 py-2 text-mist transition-colors hover:bg-white hover:text-plum"
                >
                  {section.label}
                </a>
              ))}
            </div>
          </nav>

          <div className="min-w-0">
            {/* Public profile */}
            <form
              id="public-profile"
              onSubmit={handleSave}
              aria-labelledby="public-profile-heading"
              className="scroll-mt-24 rounded-[22px] border border-line bg-white p-5 shadow-soft sm:p-7"
            >
              <div className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lavender text-plum">
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="public-profile-heading" className="text-lg font-semibold">Public profile</h2>
                  <p className="mt-0.5 text-sm text-mist">Everything in this section is visible to anyone browsing Ginie.</p>
                </div>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="full-name">Name</Label>
                  <Input
                    id="full-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    maxLength={100}
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="neighbourhood">Neighbourhood, shown publicly</Label>
                  <Input
                    id="neighbourhood"
                    value={neighbourhood}
                    onChange={(e) => setNeighbourhood(e.target.value)}
                    placeholder="e.g. Rajpur Road, Dehradun"
                    maxLength={120}
                    aria-describedby="neighbourhood-help"
                  />
                  <p id="neighbourhood-help" className="text-xs text-mist">
                    A general area is enough. Never add your house or flat number.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <Label htmlFor="bio">About you</Label>
                  <span className="text-xs tabular-nums text-mist" aria-live="polite">
                    {bio.length}/{BIO_MAX}
                  </span>
                </div>
                <Textarea
                  id="bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))}
                  placeholder="A few words about you and how you like to help."
                  rows={4}
                />
              </div>

              <fieldset className="mt-5">
                <legend className="text-sm font-medium text-ink">What can you help with?</legend>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {CATEGORY_KEYS.map((c) => {
                    const selected = categories.includes(c.key);
                    const Icon = c.icon;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCategory(c.key)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty",
                          selected ? "border-plum bg-plum text-white" : "border-line bg-white text-mist hover:border-lilac hover:text-plum",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {c.label}
                      </button>
                    );
                  })}
                  {customCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed
                      onClick={() => toggleCategory(c)}
                      className="rounded-full border border-plum bg-plum px-3.5 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="skills">Skills</Label>
                  <Input
                    id="skills"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Cooking, bike repair, maths tutoring"
                    aria-describedby="skills-help"
                  />
                  <p id="skills-help" className="text-xs text-mist">Separate with commas.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="qualifications">Qualifications</Label>
                  <Input
                    id="qualifications"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="BSc Physics, First aid certified"
                    aria-describedby="qualifications-help"
                  />
                  <p id="qualifications-help" className="text-xs text-mist">Optional. Separate with commas.</p>
                </div>
              </div>

              <div className="mt-5 max-w-xs space-y-1.5">
                <Label htmlFor="experience">Experience</Label>
                <Select value={experienceLevel} onValueChange={setExperienceLevel}>
                  <SelectTrigger id="experience" className="h-11 rounded-lg bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner</SelectItem>
                    <SelectItem value="intermediate">Intermediate</SelectItem>
                    <SelectItem value="expert">Expert</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="mt-8 flex justify-end border-t border-line pt-5">
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
                  Save profile
                </Button>
              </div>
            </form>

            <div className="mt-6 space-y-6">
              <div id="location" className="scroll-mt-24">
                <HelperLocationSettings />
              </div>
              <div id="verification" className="scroll-mt-24">
                <VerificationSection />
              </div>
              <div id="email" className="scroll-mt-24">
                <EmailNotificationsSettings />
              </div>
            </div>

            <section
              id="delete-account"
              aria-labelledby="delete-heading"
              className="mt-6 scroll-mt-24 rounded-[22px] border border-wine/25 bg-white p-5 shadow-soft sm:p-7"
            >
              <h2 id="delete-heading" className="text-lg font-semibold">Delete account</h2>
              <p className="mt-1 text-sm text-mist">If you leave Ginie:</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink/90">
                <li>Your open requests are cancelled and their credits returned.</li>
                <li>Offers you've made are withdrawn.</li>
                <li>Your profile, photos, identity documents and messages are removed.</li>
                <li>Completed jobs stay in other people's history, shown as "Former member".</li>
              </ul>
              <p className="mt-3 text-sm text-mist">
                Jobs in progress need to be finished first. This can't be undone.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5 w-full border-wine/40 text-wine hover:border-wine hover:bg-wine/5 hover:text-wine sm:w-auto"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 aria-hidden="true" /> Delete my account
              </Button>
            </section>
          </div>
        </div>
      </div>

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (deleting) return;
          setDeleteOpen(open);
          if (!open) setConfirmText("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>
              Your profile and personal data will be permanently removed and you won't be able to sign in again.
              This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-delete">
              Type <span className="font-semibold text-wine">DELETE</span> to confirm
            </Label>
            <Input
              id="confirm-delete"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={deleting}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep my account</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteAccount();
              }}
              disabled={confirmText !== "DELETE" || deleting}
              className="bg-wine text-white hover:bg-wine/90"
            >
              {deleting && <Loader2 className="animate-spin" aria-hidden="true" />}
              Delete account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
