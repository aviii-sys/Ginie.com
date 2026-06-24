import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { Camera, Loader2, Save } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import VerificationSection from "@/components/VerificationSection";
import HelperLocationSettings from "@/components/HelperLocationSettings";
import { useVerificationStatus } from "@/hooks/useVerificationStatus";

export default function ProfilePage() {
  const { profile, user, refreshProfile, mode } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { status: verificationStatus } = useVerificationStatus(user?.id);

  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [categories, setCategories] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [location, setLocation] = useState("");

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setBio(profile.bio || "");
      setSkills(profile.skills?.join(", ") || "");
      setQualifications(profile.qualifications?.join(", ") || "");
      setCategories(profile.categories?.join(", ") || "");
      setExperienceLevel(profile.experience_level || "beginner");
      setLocation(profile.location || "");
    }
  }, [profile]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/avatar.${ext}`;

    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);

    await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", user.id);
    await refreshProfile();
    setUploading(false);
    toast({ title: "Avatar updated!" });
  };

  const handleSave = async () => {
    if (!user) return;
    setLoading(true);

    const splitTrim = (s: string) => s.split(",").map(x => x.trim()).filter(Boolean);

    const { error } = await supabase.from("profiles").update({
      full_name: fullName.trim(),
      bio: bio.trim(),
      skills: splitTrim(skills),
      qualifications: splitTrim(qualifications),
      categories: splitTrim(categories),
      experience_level: experienceLevel,
      location: location.trim(),
    }).eq("user_id", user.id);

    setLoading(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      await refreshProfile();
      toast({ title: "Profile saved!" });
    }
  };

  return (
    <DashboardLayout>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-2xl">
        {/* Profile hero banner */}
        <div className="relative mb-8 overflow-hidden rounded-2xl shadow-md">
          <div className="h-36 w-full overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=800&h=300&fit=crop&q=80"
              alt="Profile"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/40 to-transparent" />
          </div>
          {/* Avatar overlapping banner */}
          <div className="relative -mt-12 flex items-end gap-4 px-6 pb-4">
            <div className="relative">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-4 border-card bg-secondary shadow-md">
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-3xl font-bold text-muted-foreground">
                    {fullName?.[0]?.toUpperCase() || "?"}
                  </span>
                )}
              </div>
              <label className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90 shadow-sm">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>
            <div className="pb-1">
              <div className="flex items-center gap-1.5">
                <p className="text-lg font-semibold text-foreground">{fullName || "Your Name"}</p>
                {verificationStatus === "approved" && <VerifiedBadge />}
              </div>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </div>

        <div className="glass-card space-y-5 rounded-xl p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input value={fullName} onChange={e => setFullName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Location</Label>
              <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="City, Country" />
            </div>
          </div>

          {/* Aadhaar Verification Section - prominently placed */}
          <VerificationSection />

          <div className="space-y-1.5">
            <Label>Bio</Label>
            <Textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell us about yourself..." rows={3} />
          </div>

          <div className="space-y-1.5">
            <Label>Skills (comma-separated)</Label>
            <Input value={skills} onChange={e => setSkills(e.target.value)} placeholder="Web Development, Design, Writing" />
          </div>

          <div className="space-y-1.5">
            <Label>Qualifications (comma-separated)</Label>
            <Input value={qualifications} onChange={e => setQualifications(e.target.value)} placeholder="BSc Computer Science, AWS Certified" />
          </div>

          <div className="space-y-1.5">
            <Label>Categories (comma-separated)</Label>
            <Input value={categories} onChange={e => setCategories(e.target.value)} placeholder="Technology, Design, Marketing" />
          </div>

          <div className="space-y-1.5">
            <Label>Experience Level</Label>
            <select
              value={experienceLevel}
              onChange={e => setExperienceLevel(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="expert">Expert</option>
            </select>
          </div>

          <Button onClick={handleSave} disabled={loading} className="w-full gradient-primary-bg text-primary-foreground">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Save Profile
          </Button>
        </div>

        {/* Helper-specific sections */}
        {mode === "helper" && (
          <div className="mt-6 space-y-6">
            <HelperLocationSettings />
          </div>
        )}
      </motion.div>
    </DashboardLayout>
  );
}
