import { useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, ImagePlus, ArrowLeft, ArrowRight, MapPin, Calendar, AlertTriangle, Coins, FileText, Check, Upload } from "lucide-react";
import { SERVICE_CATEGORIES, URGENCY_OPTIONS } from "@/lib/categories";

const STEPS = [
  { label: "Details", icon: FileText },
  { label: "Location", icon: MapPin },
  { label: "Schedule", icon: Calendar },
  { label: "Credit Offer", icon: Coins },
];

export default function PostJobPage() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  const preCategory = searchParams.get("category") || "";
  const preSubcategory = searchParams.get("subcategory") || "";

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(preCategory);
  const [subcategory, setSubcategory] = useState(preSubcategory);
  const [locationText, setLocationText] = useState("");
  const [dateTime, setDateTime] = useState("");
  const [urgency, setUrgency] = useState("normal");
  const [creditReward, setCreditReward] = useState(5);
  const [images, setImages] = useState<File[]>([]);
  const [customNiche, setCustomNiche] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  const selectedCat = SERVICE_CATEGORIES.find(c => c.key === category);
  const subcategories = selectedCat?.subcategories ?? [];

  const suggestedRange = useMemo(() => {
    const sub = selectedCat?.subcategories.find(s => s.name === subcategory);
    return sub?.creditRange ?? [1, 20];
  }, [selectedCat, subcategory]);

  const addImageFiles = (files: File[]) => {
    const imageFiles = files.filter(f => f.type.startsWith("image/"));
    setImages(prev => [...prev, ...imageFiles].slice(0, 5));
  };

  const handleImageAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    addImageFiles(Array.from(e.target.files || []));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addImageFiles(Array.from(e.dataTransfer.files));
  };

  const canProceed = () => {
    if (step === 0) {
      if (!title.trim() || !category) return false;
      if (category === "Other" && !customNiche.trim()) return false;
      return true;
    }
    if (step === 1) return true;
    if (step === 2) return true;
    if (step === 3) return creditReward >= 1 && creditReward <= 20;
    return false;
  };

  const handleSubmit = async () => {
    if (!user || !profile) return;
    if (profile.credits_balance < creditReward) {
      toast({ title: "Insufficient credits", description: `You have ${profile.credits_balance} credits but need ${creditReward}.`, variant: "destructive" });
      return;
    }

    setLoading(true);

    const imageUrls: string[] = [];
    for (const file of images) {
      const ext = file.name.split(".").pop();
      const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("job-images").upload(path, file);
      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage.from("job-images").getPublicUrl(path);
        imageUrls.push(publicUrl);
      }
    }

    const finalCategory = category === "Other" ? `Other: ${customNiche.trim()}` : category;
    const finalSubcategory = category === "Other" ? customNiche.trim() : subcategory;

    const { data: job, error: jobError } = await supabase.from("jobs").insert({
      poster_id: user.id,
      title: title.trim(),
      description: description.trim(),
      category: finalCategory,
      subcategory: finalSubcategory,
      location_text: locationText.trim(),
      date_time: dateTime || null,
      urgency,
      credit_reward: creditReward,
      images: imageUrls,
    }).select().single();

    if (jobError) {
      toast({ title: "Error", description: jobError.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    const newBalance = profile.credits_balance - creditReward;
    await supabase.from("profiles").update({ credits_balance: newBalance }).eq("user_id", user.id);
    await supabase.from("transactions").insert({
      user_id: user.id, type: "credit_deducted",
      amount: creditReward, description: `Escrow for job: ${title.trim()}`, balance_after: newBalance,
    });
    await supabase.from("escrow").insert({ job_id: job.id, payer_id: user.id, amount: creditReward });

    await refreshProfile();
    setLoading(false);
    toast({ title: "Job posted!", description: "Your request has been posted successfully." });
    navigate(`/job/${job.id}`);
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl">
        {/* Back */}
        <button onClick={() => step > 0 ? setStep(step - 1) : navigate("/services")} className="mb-4 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> {step > 0 ? "Previous step" : "Back to services"}
        </button>

        {/* Progress */}
        <div className="mb-6">
          <div className="mb-3 flex justify-between">
            {STEPS.map((s, i) => (
              <div key={s.label} className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${i <= step ? "text-primary" : "text-muted-foreground"}`}>
                {i < step ? <Check className="h-3.5 w-3.5" /> : <s.icon className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{s.label}</span>
              </div>
            ))}
          </div>
          <Progress value={progress} className="h-1.5" />
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.25 }}
            className="glass-card rounded-2xl p-6"
          >
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Service Details</h2>
                  <p className="text-sm text-muted-foreground">Tell us what you need help with</p>
                </div>

                {preCategory && preSubcategory && (
                  <div className="flex items-center gap-2 rounded-lg bg-primary/5 px-3 py-2 text-sm text-primary">
                    {selectedCat && <selectedCat.icon className="h-4 w-4" />}
                    {preCategory} → {preSubcategory}
                  </div>
                )}

                {!preCategory && (
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" /> Category *</Label>
                    <select value={category} onChange={e => { setCategory(e.target.value); setSubcategory(""); setCustomNiche(""); }}
                      className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <option value="">Select category</option>
                      {SERVICE_CATEGORIES.map(cat => <option key={cat.key} value={cat.key}>{cat.label}</option>)}
                    </select>
                  </div>
                )}

                {category === "Other" && (
                  <div className="space-y-4">
                    <div className="rounded-lg bg-primary/5 border border-primary/10 p-3">
                      <p className="text-sm text-primary font-medium">🌟 Custom Service Request</p>
                      <p className="text-xs text-muted-foreground mt-1">Describe any service you need — civil engineering, architecture, surveying, or any professional help not listed in our categories.</p>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-2"><Upload className="h-4 w-4 text-muted-foreground" /> Service Type *</Label>
                      <Input value={customNiche} onChange={e => setCustomNiche(e.target.value)} placeholder="E.g. Civil engineering advice, Structural consultation, Pet grooming..." maxLength={80} />
                      <p className="text-xs text-muted-foreground">Name the type of service you need</p>
                    </div>
                  </div>
                )}

                {!preSubcategory && category !== "Other" && subcategories.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>Subcategory</Label>
                    <select value={subcategory} onChange={e => setSubcategory(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <option value="">Select subcategory</option>
                      {subcategories.map(sub => <option key={sub.name} value={sub.name}>{sub.name}</option>)}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" /> Title *</Label>
                  <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="E.g. Need deep cleaning for 2BHK apartment" maxLength={100} />
                </div>

                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Provide more details about the task..." rows={4} maxLength={1000} />
                </div>

                <div className="space-y-1.5">
                  <Label>Images (up to 5)</Label>
                  <div
                    onDragOver={e => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDrop}
                    className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
                      dragging ? "border-primary bg-primary/5" : "border-border"
                    }`}
                  >
                    <div className="flex flex-wrap gap-3">
                      {images.map((img, i) => (
                        <div key={i} className="relative h-20 w-20 overflow-hidden rounded-lg bg-secondary">
                          <img src={URL.createObjectURL(img)} alt="" className="h-full w-full object-cover" />
                          <button type="button" onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))}
                            className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-xs text-destructive-foreground">×</button>
                        </div>
                      ))}
                      {images.length < 5 && (
                        <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                          <ImagePlus className="h-5 w-5" />
                          <span className="mt-1 text-[10px]">Add</span>
                          <input type="file" accept="image/*" multiple onChange={handleImageAdd} className="hidden" />
                        </label>
                      )}
                    </div>
                    {images.length === 0 && (
                      <p className="mt-2 text-center text-xs text-muted-foreground">
                        Drag & drop images here, or click the + to browse
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Location</h2>
                  <p className="text-sm text-muted-foreground">Where is this task located?</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-2"><MapPin className="h-4 w-4 text-muted-foreground" /> Address or Area</Label>
                  <Input value={locationText} onChange={e => setLocationText(e.target.value)} placeholder="City, area, or full address" maxLength={200} />
                </div>
                <p className="text-xs text-muted-foreground">Leave blank if this is a remote / online task.</p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Schedule</h2>
                  <p className="text-sm text-muted-foreground">When do you need this done?</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-2"><Calendar className="h-4 w-4 text-muted-foreground" /> Preferred Date & Time</Label>
                  <Input type="datetime-local" value={dateTime} onChange={e => setDateTime(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-muted-foreground" /> Urgency</Label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {URGENCY_OPTIONS.map(opt => (
                      <button key={opt.value} type="button" onClick={() => setUrgency(opt.value)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${urgency === opt.value
                          ? "border-primary bg-primary/5 text-primary shadow-sm"
                          : "border-border bg-card text-muted-foreground hover:border-primary/40"
                        }`}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Credit Offer</h2>
                  <p className="text-sm text-muted-foreground">How many credits will you pay?</p>
                </div>
                <div className="rounded-xl bg-secondary/50 p-4">
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Suggested range</span>
                    <span className="font-medium text-primary">{suggestedRange[0]}–{suggestedRange[1]} credits</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Your balance</span>
                    <span className="font-medium text-foreground">{profile?.credits_balance ?? 0} credits</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-2"><Coins className="h-4 w-4 text-primary" /> Credit Reward (1–20)</Label>
                  <Input type="number" min={1} max={20} value={creditReward} onChange={e => setCreditReward(Number(e.target.value))} />
                </div>
                {creditReward > (profile?.credits_balance ?? 0) && (
                  <p className="text-sm text-destructive">You don't have enough credits.</p>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <div className="mt-4 flex justify-between">
          <div />
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep(step + 1)} disabled={!canProceed()} className="gradient-primary-bg text-primary-foreground">
              Next <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={loading || !canProceed() || creditReward > (profile?.credits_balance ?? 0)}
              className="gradient-primary-bg text-primary-foreground">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Coins className="mr-2 h-4 w-4" />}
              Post Job ({creditReward} credits)
            </Button>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
