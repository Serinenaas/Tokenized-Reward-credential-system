import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import toast from "react-hot-toast";
import api, { assetUrl } from "../services/api";
import { Spinner } from "./ui";

/** Uploads an image to /api/uploads (admin) and returns its URL through onChange. */
export default function ImageUpload({ value, onChange, label = "Upload image" }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return toast.error("Image must be smaller than 2 MB");
    const form = new FormData();
    form.append("image", file);
    setBusy(true);
    try {
      const res = await api.post("/uploads", form, { headers: { "Content-Type": "multipart/form-data" } });
      onChange(res.url);
      toast.success("Image uploaded");
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
      input.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-3">
      {value ? (
        <div className="relative">
          <img src={assetUrl(value)} alt="" className="h-16 w-16 rounded-xl border border-mist-200 object-cover" />
          <button type="button" onClick={() => onChange(null)} className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-white shadow-card ring-1 ring-mist-200" aria-label="Remove image">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="grid h-16 w-16 place-items-center rounded-xl border border-dashed border-mist-300 text-mist-400">
          <ImagePlus className="h-6 w-6" />
        </div>
      )}
      <button type="button" className="btn-secondary btn-sm" onClick={() => input.current.click()} disabled={busy}>
        {busy && <Spinner />} {label}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" className="hidden" onChange={(e) => pick(e.target.files[0])} />
    </div>
  );
}
