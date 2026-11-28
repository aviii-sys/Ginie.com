import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

/**
 * Notifications in the Ginie palette. Pinned to the light theme (the product
 * has a single light identity), so dark-mode systems don't get dark toasts.
 * Success and error states use plum and wine; never green or red.
 */
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="light"
    position="top-center"
    className="toaster group"
    toastOptions={{
      classNames: {
        toast:
          "group toast group-[.toaster]:rounded-xl group-[.toaster]:border-line group-[.toaster]:bg-white group-[.toaster]:text-ink group-[.toaster]:shadow-raised group-[.toaster]:font-body",
        title: "group-[.toast]:font-medium",
        description: "group-[.toast]:text-mist",
        success: "group-[.toaster]:[&_[data-icon]]:text-plum",
        error: "group-[.toaster]:border-wine/30 group-[.toaster]:[&_[data-icon]]:text-wine",
        actionButton: "group-[.toast]:bg-plum group-[.toast]:text-white",
        cancelButton: "group-[.toast]:bg-lavender group-[.toast]:text-plum",
      },
    }}
    {...props}
  />
);

export { Toaster, toast };
