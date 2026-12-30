import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Edit3,
  Loader2,
  Mail,
  Save,
  X,
} from "lucide-react";
import { uploadProfilePicture } from "../../services/profile/profileService";

interface ProfileHeaderCardProps {
  fullName: string;
  email: string;
  role: string;
  roleLabel?: string;
  statusLabel?: string;
  statusActive?: boolean;
  profilePictureUrl?: string;
  onPictureUploaded?: (url: string) => void;
  readOnly?: boolean;
  isEditing?: boolean;
  saving?: boolean;
  onEditClick?: () => void;
  onSaveClick?: (e: React.FormEvent) => void;
  onCancelClick?: () => void;
}

function resolveAvatarUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  const apiBase =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:9999/api";
  const origin = apiBase.startsWith("http")
    ? apiBase.replace(/\/api\/?$/, "")
    : "";
  const cleanPath = url.startsWith("/") ? url : `/${url}`;
  return `${origin}${cleanPath}`;
}

export default function ProfileHeaderCard({
  fullName,
  email,
  role,
  roleLabel,
  statusLabel,
  statusActive = true,
  profilePictureUrl,
  onPictureUploaded,
  readOnly = false,
  isEditing = false,
  saving = false,
  onEditClick,
  onSaveClick,
  onCancelClick,
}: ProfileHeaderCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [profilePictureUrl]);

  const initial = (
    fullName?.trim().charAt(0) ||
    role?.charAt(0) ||
    "U"
  ).toUpperCase();

  const resolvedAvatarSrc = !imgError
    ? resolveAvatarUrl(profilePictureUrl)
    : undefined;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    try {
      setUploading(true);
      const uploadedUrl = await uploadProfilePicture(file);
      if (onPictureUploaded) {
        onPictureUploaded(uploadedUrl);
      }
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error
          ? err.message
          : "Failed to upload profile picture.");
      setUploadError(errorMsg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Avatar + Identity */}
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <div className="group relative shrink-0">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#D9DDCE] bg-[#1F3D2E] text-xl font-semibold text-white shadow-2xs sm:h-20 sm:w-20 sm:text-2xl">
              {resolvedAvatarSrc ? (
                <img
                  src={resolvedAvatarSrc}
                  alt={fullName}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                />
              ) : (
                <span>{initial}</span>
              )}
            </div>

            {!readOnly && onPictureUploaded && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center rounded-2xl bg-black/45 text-[11px] font-medium text-white opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  title="Upload profile picture (Max 2MB, JPEG/PNG/WebP)"
                >
                  {uploading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <Camera size={16} className="mb-0.5" />
                      <span>Photo</span>
                    </>
                  )}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </>
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-words font-serif text-xl font-semibold tracking-tight text-[#1F3D2E] sm:text-2xl">
                {fullName || "User Profile"}
              </h2>

              <span className="inline-flex items-center rounded-full border border-[#E6D5C7] bg-[#F7ECE4] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#A46A4C]">
                {roleLabel || role}
              </span>

              {statusLabel && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    statusActive
                      ? "border-[#CFE2D5] bg-[#EAF3EE] text-[#285E42]"
                      : "border-[#E9DFC9] bg-[#FAF4E6] text-[#8F682A]"
                  }`}
                >
                  <CheckCircle2 size={11} />
                  {statusLabel}
                </span>
              )}
            </div>

            {email && (
              <p className="flex items-center gap-1.5 break-all text-xs text-[#6B7468] sm:text-sm">
                <Mail size={14} className="shrink-0 text-[#A46A4C]" />
                <span>{email}</span>
              </p>
            )}

            {uploadError && (
              <p className="flex items-center gap-1.5 pt-0.5 text-xs text-[#A24136]">
                <AlertCircle size={13} className="shrink-0" />
                <span>{uploadError}</span>
              </p>
            )}
          </div>
        </div>

        {/* Right: Edit / Save Actions */}
        {(onEditClick || onSaveClick || onCancelClick) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
            {!isEditing ? (
              onEditClick && (
                <button
                  type="button"
                  onClick={onEditClick}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#173D2D]"
                >
                  <Edit3 size={14} />
                  <span>Edit Profile</span>
                </button>
              )
            ) : (
              <>
                {onCancelClick && (
                  <button
                    type="button"
                    onClick={onCancelClick}
                    disabled={saving}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D9DDCE] bg-white px-3.5 py-2 text-xs font-medium text-[#4D5C4B] transition hover:bg-[#F8F6F0] hover:text-[#1F3D2E] disabled:opacity-50"
                  >
                    <X size={14} />
                    <span>Cancel</span>
                  </button>
                )}
                {onSaveClick && (
                  <button
                    type="button"
                    onClick={onSaveClick}
                    disabled={saving}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1F3D2E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#173D2D] disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save size={14} />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
