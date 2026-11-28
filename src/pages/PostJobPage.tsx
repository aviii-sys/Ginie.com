import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import CategoryArt from "@/components/ginie/CategoryArt";
import { Ripples } from "@/components/ginie/member/MemberUi";
import { CreditGlyph } from "@/components/ginie/Badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { SERVICE_CATEGORIES, URGENCY_OPTIONS } from "@/lib/categories";
import { postJob } from "@/lib/api/actions";
import { approximate, type Point } from "@/lib/api/public";
import { errorMessage } from "@/lib/api/errors";
import { MAX_IMAGE_BYTES, uploadJobImage } from "@/lib/storage";
import { categoryLabel, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/hooks/usePageTitle";

const STEPS = ["Details", "Location", "Schedule", "Credit offer"] as const;
const MAX_IMAGES = 6;
const TITLE_MIN = 3;
const TITLE_MAX = 120;
const DESCRIPTION_MAX = 1500;

const URGENCY_HINTS: Record<string, string> = {
  low: "Whenever suits",
  normal: "In the next few days",
  high: "Soon, ideally today",
  urgent: "As soon as possible",
};

const selectClass =
  "flex h-11 w-full rounded-lg border border-input bg-white px-3.5 text-base text-ink transition-[border-color,box-shadow] hover:border-lilac focus-visible:border-dusty focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lilac/50 md:text-sm";

function localDateTimeMin(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export default function PostJobPage() {
  usePageTitle("Post a job");
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const preCategory = searchParams.get("category") ?? "";
  const preSubcategory = searchParams.get("subcategory") ?? "";
  const knownPreCategory = SERVICE_CATEGORIES.some((c) => c.key === preCategory) ? preCategory : "";

  const [step, setStep] = useState(0);
  const [category, setCategory] = useState(knownPreCategory);
  const [subcategory, setSubcategory] = useState(knownPreCategory ? preSubcategory : "");
  const [customNiche, setCustomNiche] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const [locationText, setLocationText] = useState("");
  const [pinned, setPinned] = useState<Point | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [dateTime, setDateTime] = useState("");
  const [urgency, setUrgency] = useState("normal");

  const [creditReward, setCreditReward] = useState(5);
  const [submitting, setSubmitting] = useState<"idle" | "uploading" | "posting">("idle");

  const selectedCat = SERVICE_CATEGORIES.find((c) => c.key === category);
  const selectedSub = selectedCat?.subcategories.find((s) => s.name === subcategory);
  const suggested = selectedSub?.creditRange ?? null;
  const balance = profile?.credits_balance ?? null;
  const cannotAfford = balance !== null && creditReward > balance;

  // Start the reward at the low end of the suggested range when a subcategory is chosen.
  useEffect(() => {
    if (suggested) setCreditReward(Math.min(Math.max(suggested[0], 1), 20));
  }, [suggested]);

  const previews = useMemo(() => images.map((file) => URL.createObjectURL(file)), [images]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const titleLength = title.trim().length;
  const detailsValid =
    titleLength >= TITLE_MIN &&
    titleLength <= TITLE_MAX &&
    !!category &&
    (category !== "Other" || customNiche.trim().length > 0);

  const canProceed = step === 0 ? detailsValid : step === 3 ? creditReward >= 1 && creditReward <= 20 : true;

  const addImageFiles = (files: File[]) => {
    setImageError(null);
    const accepted: File[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        setImageError("Only image files can be attached.");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setImageError("Each image must be 5 MB or smaller.");
        continue;
      }
      accepted.push(file);
    }
    setImages((prev) => {
      const next = [...prev, ...accepted];
      if (next.length > MAX_IMAGES) setImageError(`You can attach up to ${MAX_IMAGES} images.`);
      return next.slice(0, MAX_IMAGES);
    });
  };

  const pinArea = () => {
    setGeoError(null);
    if (!("geolocation" in navigator)) {
      setGeoError("Your browser can't share a location. You can still describe the area above.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPinned(approximate({ lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setLocating(false);
      },
      () => {
        setGeoError("Location access was declined. You can still describe the area above.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60 * 1000 },
    );
  };

  const goBack = () => (step > 0 ? setStep(step - 1) : navigate("/services"));

  const handleSubmit = async () => {
    if (!user || submitting !== "idle") return;
    try {
      setSubmitting("uploading");
      const imageUrls: string[] = [];
      for (const file of images) imageUrls.push(await uploadJobImage(user.id, file));

      setSubmitting("posting");
      const isOther = category === "Other";
      // One database call: creates the job, deducts the reward and holds it in escrow.
      const jobId = await postJob({
        _title: title.trim(),
        _description: description.trim(),
        _category: isOther ? `Other: ${customNiche.trim()}` : category,
        _subcategory: isOther ? customNiche.trim() : subcategory,
        _location_text: locationText.trim(),
        _approx_lat: pinned?.lat ?? null,
        _approx_lng: pinned?.lng ?? null,
        _date_time: dateTime ? new Date(dateTime).toISOString() : null,
        _urgency: urgency,
        _credit_reward: creditReward,
        _images: imageUrls,
      });

      await refreshProfile();
      toast.success("Your job is live", {
        description: `${creditReward} ${creditReward === 1 ? "credit is" : "credits are"} held safely until you confirm it's done.`,
      });
      navigate(`/job/${jobId}`);
    } catch (error) {
      toast.error("Couldn't post your job", { description: errorMessage(error) });
      setSubmitting("idle");
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={goBack}
          className="mb-6 inline-flex items-center gap-1.5 rounded-md text-sm text-mist transition-colors hover:text-plum focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {step > 0 ? `Back to ${STEPS[step - 1].toLowerCase()}` : "Back to categories"}
        </button>

        <div className="max-w-2xl">
          <p className="eyebrow">Post a job</p>
          <h1 className="display-2 mt-3 text-balance">
            Ask your neighbourhood <em>for a hand</em>
          </h1>
          <p className="mt-3 text-pretty text-[15px] leading-relaxed text-mist sm:text-base">
            Describe what you need, where and when, and how many credits you'd like to offer.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-10">
          <div className="min-w-0">
            {/* Stepper */}
            <ol className="flex gap-1.5 rounded-full border border-line bg-white p-1.5 shadow-soft sm:grid sm:grid-cols-4" aria-label="Progress">
              {STEPS.map((label, i) => {
                const done = i < step;
                const current = i === step;
                return (
                  <li
                    key={label}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-1.5 transition-colors sm:justify-start sm:px-3",
                      current ? "flex-1 justify-start px-3 sm:flex-none" : "w-10 shrink-0 sm:w-auto",
                      current && "bg-plum text-white",
                      done && "bg-lavender",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                        done && "bg-plum text-white",
                        current && "bg-white text-plum",
                        !done && !current && "bg-canvas text-mist ring-1 ring-line",
                      )}
                      aria-hidden="true"
                    >
                      {done ? <Check className="h-3 w-3" /> : i + 1}
                    </span>
                    <span
                      className={cn(
                        "truncate text-xs",
                        current ? "font-medium text-white" : done ? "text-plum" : "text-mist",
                        !current && "hidden sm:inline",
                      )}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>

            <form
              className="mt-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (!canProceed) return;
                if (step < STEPS.length - 1) setStep(step + 1);
                else void handleSubmit();
              }}
            >
              <section
                key={step}
                className="animate-fade-up rounded-[24px] border border-line bg-white p-5 shadow-soft sm:p-8"
                aria-labelledby="step-title"
              >
                {step === 0 && (
                  <div className="space-y-6">
                    <StepTitle title="What do you need help with?" subtitle="A clear title helps the right neighbour find you." />

                    {knownPreCategory && preSubcategory ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-lavender/70 px-4 py-3 text-sm text-plum">
                        {selectedCat && <selectedCat.icon className="h-4 w-4" aria-hidden="true" />}
                        <span className="font-medium">{selectedCat?.label}</span>
                        <span className="text-plum/60" aria-hidden="true">/</span>
                        <span>{preSubcategory}</span>
                        <Link to="/services" className="ml-auto text-xs font-medium underline-offset-4 hover:underline">
                          Change
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        <fieldset>
                          <legend className="mb-3 text-sm font-medium text-ink">Category</legend>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                            {SERVICE_CATEGORIES.map((cat) => (
                              <label key={cat.key} className="relative cursor-pointer">
                                <input
                                  type="radio"
                                  name="category"
                                  value={cat.key}
                                  checked={category === cat.key}
                                  onChange={() => {
                                    setCategory(cat.key);
                                    setSubcategory("");
                                    setCustomNiche("");
                                  }}
                                  className="peer sr-only"
                                />
                                <span className="flex h-full items-center gap-3 rounded-2xl border border-line bg-white p-2 pr-3 transition-[border-color,background-color,box-shadow] hover:border-lilac peer-checked:border-plum peer-checked:bg-lavender/50 peer-checked:shadow-soft peer-focus-visible:ring-2 peer-focus-visible:ring-dusty">
                                  <CategoryArt category={cat.key} label={false} className="h-11 w-11 shrink-0 rounded-xl" />
                                  <span className="min-w-0 text-sm font-medium leading-tight text-ink">{cat.label}</span>
                                </span>
                                <span className="pointer-events-none absolute right-2 top-2 hidden h-4 w-4 items-center justify-center rounded-full bg-plum text-white peer-checked:flex" aria-hidden="true">
                                  <Check className="h-2.5 w-2.5" />
                                </span>
                              </label>
                            ))}
                          </div>
                        </fieldset>
                        {category && category !== "Other" && (selectedCat?.subcategories.length ?? 0) > 0 && (
                          <fieldset className="animate-fade-up">
                            <legend className="mb-3 text-sm font-medium text-ink">
                              Type of help <span className="font-normal text-mist">(optional)</span>
                            </legend>
                            <div className="flex flex-wrap gap-2">
                              {selectedCat?.subcategories.map((sub) => (
                                <label key={sub.name} className="cursor-pointer">
                                  <input
                                    type="radio"
                                    name="subcategory"
                                    value={sub.name}
                                    checked={subcategory === sub.name}
                                    onChange={() => setSubcategory(sub.name)}
                                    onClick={() => subcategory === sub.name && setSubcategory("")}
                                    className="peer sr-only"
                                  />
                                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-sm text-ink transition-colors hover:border-lilac peer-checked:border-plum peer-checked:bg-plum peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-dusty">
                                    <sub.icon className="h-4 w-4" aria-hidden="true" />
                                    {sub.name}
                                  </span>
                                </label>
                              ))}
                            </div>
                          </fieldset>
                        )}
                      </div>
                    )}

                    {category === "Other" && (
                      <div className="space-y-2">
                        <Label htmlFor="niche">What kind of help is it?</Label>
                        <Input
                          id="niche"
                          value={customNiche}
                          onChange={(e) => setCustomNiche(e.target.value)}
                          placeholder="e.g. Gardening, pet sitting, help with a form"
                          maxLength={80}
                          aria-describedby="niche-hint"
                        />
                        <p id="niche-hint" className="text-xs text-mist">
                          For anything that isn't in our categories yet.
                        </p>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <Label htmlFor="title">Title</Label>
                        <span className={cn("text-xs tabular-nums", titleLength > TITLE_MAX ? "text-wine" : "text-mist")}>
                          {titleLength}/{TITLE_MAX}
                        </span>
                      </div>
                      <Input
                        id="title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Help carrying a sofa up two floors"
                        maxLength={TITLE_MAX}
                        aria-describedby="title-hint"
                        required
                      />
                      <p id="title-hint" className="text-xs text-mist">
                        At least {TITLE_MIN} characters.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="description">
                        Details <span className="font-normal text-mist">(optional)</span>
                      </Label>
                      <Textarea
                        id="description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="What's involved, anything to bring, how long it might take…"
                        rows={5}
                        maxLength={DESCRIPTION_MAX}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="images">
                        Photos <span className="font-normal text-mist">(optional, up to {MAX_IMAGES})</span>
                      </Label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragging(true);
                        }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragging(false);
                          addImageFiles(Array.from(e.dataTransfer.files));
                        }}
                        className={cn(
                          "rounded-2xl border border-dashed p-4 transition-colors sm:p-5",
                          dragging ? "border-dusty bg-lavender/50" : "border-lilac bg-canvas/50",
                        )}
                      >
                        <div className="flex flex-wrap gap-3">
                          {previews.map((src, i) => (
                            <div key={src} className="relative h-24 w-24 overflow-hidden rounded-xl bg-lavender shadow-soft">
                              <img src={src} alt={`Attached photo ${i + 1}`} className="h-full w-full object-cover" />
                              <button
                                type="button"
                                onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-ink shadow-soft hover:text-wine focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dusty"
                                aria-label={`Remove photo ${i + 1}`}
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                          {images.length < MAX_IMAGES && (
                            <label
                              htmlFor="images"
                              className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-white text-mist transition-colors hover:border-dusty hover:text-plum focus-within:ring-2 focus-within:ring-dusty"
                            >
                              <ImagePlus className="h-5 w-5" aria-hidden="true" />
                              <span className="mt-1 text-[11px]">Add</span>
                              <input
                                id="images"
                                type="file"
                                accept="image/*"
                                multiple
                                className="sr-only"
                                onChange={(e) => {
                                  addImageFiles(Array.from(e.target.files ?? []));
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          )}
                        </div>
                        {images.length === 0 && (
                          <p className="mt-3 text-xs leading-relaxed text-mist">
                            Drag photos here, or tap Add. Up to 5 MB each. Your own photos help neighbours see what's involved.
                          </p>
                        )}
                      </div>
                      {imageError && (
                        <p className="text-xs text-wine" role="alert">
                          {imageError}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-6">
                    <StepTitle title="Where is it?" subtitle="Keep it general. Neighbours only need a rough idea to decide if they can help." />

                    <div className="space-y-2">
                      <Label htmlFor="area">Neighbourhood or area</Label>
                      <Input
                        id="area"
                        value={locationText}
                        onChange={(e) => setLocationText(e.target.value)}
                        placeholder="e.g. Rajpur Road, Dehradun"
                        maxLength={120}
                        aria-describedby="area-hint"
                      />
                      <p id="area-hint" className="text-xs leading-relaxed text-mist">
                        This is shown publicly. Don't include a house number or flat. Share the exact address in chat once you've
                        chosen a helper. Leave it blank for online help.
                      </p>
                    </div>

                    <div className="relative isolate overflow-hidden rounded-2xl border border-line bg-[linear-gradient(135deg,#FFFFFF_0%,#EAE3F3_100%)] p-5">
                      <Ripples className="absolute -right-20 -top-24 -z-10 h-72 w-72 text-plum/[0.08]" />
                      {pinned ? (
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lavender text-plum">
                            <MapPin className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-ink">Approximate area pinned (~1 km)</p>
                            <p className="mt-0.5 text-xs text-mist">
                              Your job will appear on the map within about a kilometre of where you are, never at your exact spot.
                            </p>
                          </div>
                          <Button type="button" variant="ghost" size="sm" onClick={() => setPinned(null)}>
                            Clear
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="text-sm font-medium text-ink">Show it on the map</p>
                            <p className="mt-0.5 text-xs text-mist">Optional. We round your location to about 1 km before saving it.</p>
                          </div>
                          <Button type="button" variant="outline" onClick={pinArea} disabled={locating} className="shrink-0">
                            {locating ? <Loader2 className="animate-spin" /> : <LocateFixed />}
                            Pin my approximate area
                          </Button>
                        </div>
                      )}
                      {geoError && (
                        <p className="mt-3 text-xs text-wine" role="alert">
                          {geoError}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-6">
                    <StepTitle title="When do you need it?" subtitle="Both are optional, but they help neighbours plan." />

                    <div className="space-y-2">
                      <Label htmlFor="when">
                        Preferred date and time <span className="font-normal text-mist">(optional)</span>
                      </Label>
                      <Input
                        id="when"
                        type="datetime-local"
                        value={dateTime}
                        min={localDateTimeMin()}
                        onChange={(e) => setDateTime(e.target.value)}
                        className="sm:max-w-xs"
                      />
                    </div>

                    <fieldset className="space-y-2">
                      <legend className="mb-2 text-sm font-medium text-ink">How soon?</legend>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {URGENCY_OPTIONS.map((opt) => (
                          <label key={opt.value} className="relative cursor-pointer">
                            <input
                              type="radio"
                              name="urgency"
                              value={opt.value}
                              checked={urgency === opt.value}
                              onChange={() => setUrgency(opt.value)}
                              className="peer sr-only"
                            />
                            <span className="flex h-full flex-col rounded-2xl border border-line bg-white px-4 py-3.5 transition-colors hover:border-lilac peer-checked:border-plum peer-checked:bg-lavender/60 peer-focus-visible:ring-2 peer-focus-visible:ring-dusty">
                              <span className="text-sm font-medium text-ink">{opt.label}</span>
                              <span className="mt-0.5 text-xs text-mist">{URGENCY_HINTS[opt.value]}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-6">
                    <StepTitle title="Offer some credits" subtitle="Credits are how neighbours thank each other for their time." />

                    <RequestPreview
                      className="lg:hidden"
                      category={category === "Other" && customNiche.trim() ? `Other: ${customNiche.trim()}` : category}
                      title={title}
                      locationText={locationText}
                      pinned={!!pinned}
                      dateTime={dateTime}
                      credits={creditReward}
                      photo={previews[0]}
                      photoCount={previews.length}
                    />

                    <div className="relative isolate overflow-hidden rounded-[22px] bg-plum bg-[linear-gradient(135deg,#493568_0%,#302442_100%)] p-5 text-white sm:p-7">
                      <Ripples className="absolute -right-20 -top-24 -z-10 h-80 w-80 text-lilac/[0.14]" />
                      <div className="flex items-center justify-between gap-4">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-11 w-11 rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                          onClick={() => setCreditReward((v) => Math.max(1, v - 1))}
                          disabled={creditReward <= 1}
                          aria-label="One credit fewer"
                        >
                          <Minus />
                        </Button>
                        <div className="text-center" aria-live="polite">
                          <p className="font-serif text-[64px] leading-none tabular-nums text-white">{creditReward}</p>
                          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-lilac">
                            <CreditGlyph className="h-3.5 w-3.5" />
                            {creditReward === 1 ? "credit" : "credits"}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-11 w-11 rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                          onClick={() => setCreditReward((v) => Math.min(20, v + 1))}
                          disabled={creditReward >= 20}
                          aria-label="One credit more"
                        >
                          <Plus />
                        </Button>
                      </div>
                      <Slider
                        className="mt-7 [&_[role=slider]]:border-white [&_[role=slider]]:bg-white [&>span:first-child]:bg-white/20 [&>span:first-child>span]:bg-lilac"
                        min={1}
                        max={20}
                        step={1}
                        value={[creditReward]}
                        onValueChange={([v]) => setCreditReward(v)}
                        aria-label="Credit reward"
                      />
                      <div className="mt-2 flex justify-between text-xs text-white/70">
                        <span>1</span>
                        <span>20</span>
                      </div>
                    </div>

                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div className="rounded-2xl border border-line px-4 py-3">
                        <dt className="text-xs text-mist">Suggested{selectedSub ? ` for ${selectedSub.name}` : ""}</dt>
                        <dd className="mt-0.5 font-medium text-ink">
                          {suggested ? `${suggested[0]}–${suggested[1]} credits` : "Whatever feels fair"}
                        </dd>
                      </div>
                      <div className="rounded-2xl border border-line px-4 py-3">
                        <dt className="text-xs text-mist">Your balance</dt>
                        <dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-ink">
                          <CreditGlyph className="h-3.5 w-3.5 text-plum" />
                          {balance ?? "…"} credits
                        </dd>
                      </div>
                    </dl>

                    {cannotAfford && (
                      <p className="rounded-xl bg-wine/10 px-4 py-3 text-sm text-wine" role="alert">
                        You have {balance} {balance === 1 ? "credit" : "credits"}, so lower the offer or{" "}
                        <Link to="/jobs" className="font-medium underline underline-offset-4">
                          help a neighbour
                        </Link>{" "}
                        to earn more.
                      </p>
                    )}

                    <div className="flex gap-3 rounded-xl bg-lavender/60 p-4">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-plum" aria-hidden="true" />
                      <p className="text-sm leading-relaxed text-plum">
                        When you post, these credits are held safely in escrow. They go to your helper only when you confirm the
                        job is done. If you cancel before choosing a helper, they come straight back to you.
                      </p>
                    </div>
                  </div>
                )}
              </section>

              <div className="mt-5 flex items-center justify-between gap-3">
                {step > 0 ? (
                  <Button type="button" variant="outline" onClick={() => setStep(step - 1)} disabled={submitting !== "idle"}>
                    <ArrowLeft /> Back
                  </Button>
                ) : (
                  <span />
                )}

                {step < STEPS.length - 1 ? (
                  <Button type="submit" disabled={!canProceed}>
                    Continue <ArrowRight />
                  </Button>
                ) : (
                  <Button type="submit" size="lg" disabled={!canProceed || cannotAfford || submitting !== "idle"}>
                    {submitting !== "idle" && <Loader2 className="animate-spin" />}
                    {submitting === "uploading"
                      ? "Uploading photos…"
                      : submitting === "posting"
                        ? "Posting…"
                        : `Post job · ${creditReward} ${creditReward === 1 ? "credit" : "credits"}`}
                  </Button>
                )}
              </div>
            </form>
          </div>

          <aside className="hidden lg:sticky lg:top-24 lg:block" aria-label="Preview">
            <RequestPreview
              category={category === "Other" && customNiche.trim() ? `Other: ${customNiche.trim()}` : category}
              title={title}
              locationText={locationText}
              pinned={!!pinned}
              dateTime={dateTime}
              credits={creditReward}
              photo={previews[0]}
              photoCount={previews.length}
            />
            <div className="mt-4 flex gap-3 rounded-2xl border border-line bg-white/70 p-4 text-xs leading-relaxed text-mist">
              <ShieldCheck className="h-4 w-4 shrink-0 text-plum" aria-hidden="true" />
              Only your area is shown publicly. Share exact addresses in chat once you've chosen a helper.
            </div>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}

/** A live preview of the request, as neighbours will see it in listings. */
function RequestPreview({
  category,
  title,
  locationText,
  pinned,
  dateTime,
  credits: amount,
  photo,
  photoCount,
  className,
}: {
  category: string;
  title: string;
  locationText: string;
  pinned: boolean;
  dateTime: string;
  credits: number;
  photo?: string;
  photoCount: number;
  className?: string;
}) {
  const label = categoryLabel(category);
  return (
    <div className={cn("overflow-hidden rounded-[22px] border border-line bg-white shadow-card", className)}>
      <div className="relative">
        {photo ? (
          <div className="relative aspect-[16/9] overflow-hidden bg-lavender">
            <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <span className="photo-pill absolute bottom-3 left-3 !py-0.5 text-[11px]">
              <Camera className="h-3 w-3 text-plum" aria-hidden="true" />
              {photoCount === 1 ? "Your photo" : `${photoCount} of your photos`}
            </span>
          </div>
        ) : (
          <CategoryArt category={category} label={false} className="aspect-[16/9]" />
        )}
        <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-semibold tabular-nums text-plum shadow-soft">
          <CreditGlyph className="h-4 w-4" />
          {amount}
          <span className="font-normal">{amount === 1 ? "credit" : "credits"}</span>
        </span>
      </div>
      <div className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-plum">{label || "Choose a category"}</p>
        <p className={cn("mt-2 line-clamp-2 text-[17px] font-semibold leading-snug", title.trim() ? "text-ink" : "font-normal text-mist")}>
          {title.trim() || "Your title will appear here"}
        </p>
        <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mist">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-dusty" aria-hidden="true" />
            {locationText.trim() || (pinned ? "Pinned nearby" : "Area not set")}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5 text-dusty" aria-hidden="true" />
            {dateTime ? formatDateTime(new Date(dateTime).toISOString()) : "Flexible"}
          </span>
        </div>
        <p className="mt-4 border-t border-line pt-3 text-[11px] uppercase tracking-[0.14em] text-mist">Preview</p>
      </div>
    </div>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h2 id="step-title" className="text-xl font-semibold">
        {title}
      </h2>
      <p className="mt-1 text-sm text-mist">{subtitle}</p>
    </div>
  );
}
