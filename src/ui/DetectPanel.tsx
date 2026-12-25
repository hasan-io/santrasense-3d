import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Image, Loader2, Check, AlertTriangle, X } from "lucide-react";
import { detectImage } from "../lib/detectClient";
import { classLabel, type MappedDetection } from "../lib/detectMapping";

type T = (k: string, vars?: Record<string, string | number>) => string;

interface DetectPanelProps {
  t: T;
  onClose: () => void;
  onDetected: (detection: MappedDetection) => void;
}

export function DetectPanel({ t, onClose, onDetected }: DetectPanelProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detection, setDetection] = useState<MappedDetection | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setError(null);
      setDetection(null);
      setBusy(true);

      // Create preview
      const previewUrl = URL.createObjectURL(file);
      setPreview(previewUrl);

      try {
        const result = await detectImage(file);
        setDetection(result);
        onDetected(result);
      } catch (err: any) {
        setError(err.message || t("detect.error"));
      } finally {
        setBusy(false);
      }
    },
    [onDetected, t]
  );

  const handleCamera = useCallback(async () => {
    // For mobile/desktop camera access
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      
      // Create a video element to capture frame
      const video = document.createElement("video");
      video.srcObject = stream;
      video.play();
      
      // Wait for video to be ready
      await new Promise((resolve) => {
        video.onloadedmetadata = resolve;
      });
      
      // Capture frame from video
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(async (blob) => {
          if (blob) {
            setBusy(true);
            setError(null);
            setDetection(null);
            try {
              const result = await detectImage(blob);
              setDetection(result);
              onDetected(result);
              setPreview(URL.createObjectURL(blob));
            } catch (err: any) {
              setError(err.message || t("detect.error"));
            } finally {
              setBusy(false);
              stream.getTracks().forEach((t) => t.stop());
            }
          }
        }, "image/jpeg");
      }
    } catch (err) {
      setError(t("detect.cameraError"));
    }
  }, [onDetected, t]);

  const handleRetry = useCallback(() => {
    setError(null);
    setDetection(null);
    setPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-[600px] border border-[#31583D] bg-[#0A1B11] p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F97316]/15 text-[#F97316]">
              <Camera size={22} />
            </div>
            <div>
              <h2 className="text-[22px] font-bold text-white">{t("detect.title")}</h2>
              <p className="text-[13px] text-[#8A9B8F]">{t("detect.subtitle")}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-white hover:text-[#F97316]">
            <X size={20} />
          </button>
        </div>

        {/* Error State */}
        {error && (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#B23C2C]/15 text-[#B23C2C]">
              <AlertTriangle size={28} />
            </div>
            <p className="text-[16px] font-semibold text-white">{t("detect.errorTitle")}</p>
            <p className="text-[14px] text-[#B9C6B7]">{error}</p>
            <div className="mt-4 flex gap-3">
              <button onClick={handleRetry} className="border border-[#42614B] px-4 py-2 text-[14px] font-semibold text-white hover:bg-[#12291B]">
                {t("detect.retry")}
              </button>
              <button onClick={onClose} className="bg-[#F97316] px-4 py-2 text-[14px] font-bold text-[#08150D]">
                {t("common.close")}
              </button>
            </div>
          </div>
        )}

        {/* Success State */}
        {detection && !error && (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#5FBF74]/15 text-[#5FBF74]">
              <Check size={28} />
            </div>
            <p className="text-[18px] font-bold text-white">{t("detect.success")}</p>
            
            {/* Preview */}
            {preview && (
              <div className="relative mt-2 h-[200px] w-full overflow-hidden rounded-lg border border-[#31583D]">
                <img src={preview} alt="Detection preview" className="h-full w-full object-cover" />
              </div>
            )}

            {/* Detection Result */}
            <div className="mt-4 w-full rounded-lg border border-[#31583D] bg-[#0F291C] p-4">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#8A9B8F] uppercase tracking-wider">
                  {t("detect.result")}
                </span>
              </div>
              <div className="mt-3">
                <p className="text-[24px] font-bold text-white">
                  {classLabel(detection.appClass)}
                </p>
                <p className="text-[16px] text-[#5FBF74]">
                  {t("detect.confidence")}: {(detection.confidence * 100).toFixed(1)}%
                </p>
              </div>
              
              {/* Raw model output */}
              {detection.raw && detection.raw.length > 0 && (
                <div className="mt-4 pt-4 border-t border-[#22402D]">
                  <p className="text-[11px] text-[#6D8371] mb-2">{t("detect.rawOutput")}</p>
                  <div className="space-y-1">
                    {detection.raw.slice(0, 3).map((pred, i) => (
                      <div key={i} className="flex items-center gap-2 text-[12px]">
                        <span className="w-4 text-right text-[#6D8371]">{i + 1}.</span>
                        <span className="flex-1 text-white">{pred.label}</span>
                        <span className="text-[#8A9B8F]">{(pred.score * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Model info */}
              <p className="mt-3 text-[10px] text-[#506054] mono">
                {t("detect.model")}: {detection.model}
              </p>
            </div>

            <button onClick={onClose} className="mt-4 w-full bg-[#F97316] py-3 text-[15px] font-bold text-[#08150D] hover:bg-[#e0670f]">
              {t("common.continue")}
            </button>
          </div>
        )}

        {/* Initial State */}
        {!busy && !error && !detection && (
          <div className="flex flex-col items-center gap-6 py-8 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#31583D]/15 border-2 border-dashed border-[#31583D]">
              <Image size={32} className="text-[#8A9B8F]" />
            </div>
            <p className="text-[16px] font-semibold text-white">{t("detect.uploadText")}</p>
            <p className="text-[13px] text-[#6D8371]">{t("detect.uploadHint")}</p>
            
            <div className="mt-4 flex gap-3 w-full">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 flex flex-col items-center gap-2 border border-[#42614B] py-4 text-white hover:bg-[#12291B] transition-colors"
              >
                <Image size={20} />
                <span className="text-[13px] font-semibold">{t("detect.upload")}</span>
              </button>
              <button
                onClick={handleCamera}
                className="flex-1 flex flex-col items-center gap-2 bg-[#31583D] py-4 text-white hover:bg-[#3a6a47] transition-colors"
              >
                <Camera size={20} />
                <span className="text-[13px] font-semibold">{t("detect.camera")}</span>
              </button>
            </div>
            
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="image/*"
              capture="environment"
              className="hidden"
            />
          </div>
        )}

        {/* Loading State */}
        {busy && !detection && !error && (
          <div className="flex flex-col items-center gap-4 py-12">
            <Loader2 size={32} className="animate-spin text-[#F97316]" />
            <p className="text-[15px] font-semibold text-white">{t("detect.processing")}</p>
            <p className="text-[13px] text-[#6D8371]">{t("detect.wait")}</p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
