import React, { useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CloudArrowUpIcon,
  TrashIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ChartPieIcon,
  BeakerIcon,
  MagnifyingGlassIcon,
  PhotoIcon,
  VideoCameraIcon,
  ClockIcon,
  CpuChipIcon,
  FilmIcon,
} from '@heroicons/react/24/outline';

const API_URL = "https://weed-mkk1.onrender.com";

/* ───────────── Shared Components ───────────── */

const MetricCard = ({ title, value, unit = "", icon: Icon, color = "emerald", delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, type: "spring", stiffness: 200, damping: 20 }}
    className="stat-card group"
  >
    <div className={`p-3 rounded-2xl bg-${color}-500/15 text-${color}-400 mb-3 group-hover:scale-110 transition-transform duration-300`}>
      {Icon && <Icon className="w-7 h-7" />}
    </div>
    <div className="text-3xl font-extrabold text-white tracking-tight">
      {value}<span className="text-lg font-semibold text-gray-400">{unit}</span>
    </div>
    <div className="text-xs font-semibold text-gray-500 uppercase tracking-[0.2em] mt-1">
      {title}
    </div>
  </motion.div>
);

const ModeToggle = ({ mode, setMode }) => (
  <div className="flex items-center bg-white/5 rounded-2xl p-1.5 border border-white/10 backdrop-blur-md">
    {[
      { key: "image", label: "Image", icon: PhotoIcon },
      { key: "video", label: "Video", icon: VideoCameraIcon },
    ].map((m) => (
      <button
        key={m.key}
        onClick={() => setMode(m.key)}
        className={`relative flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all duration-300 ${
          mode === m.key
            ? "text-white"
            : "text-gray-500 hover:text-gray-300"
        }`}
      >
        {mode === m.key && (
          <motion.div
            layoutId="mode-pill"
            className="absolute inset-0 bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 rounded-xl"
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
          />
        )}
        <m.icon className="w-5 h-5 relative z-10" />
        <span className="relative z-10">{m.label}</span>
      </button>
    ))}
  </div>
);

const DropZone = ({ onClick, accept, subtitle }) => (
  <div
    onClick={onClick}
    className="relative group border-2 border-dashed border-white/10 hover:border-emerald-500/50 rounded-2xl p-16 flex flex-col items-center justify-center cursor-pointer transition-all duration-500 hover:bg-white/[0.03]"
  >
    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-cyan-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-2xl" />
    <div className="p-5 rounded-2xl bg-white/5 mb-6 group-hover:scale-110 group-hover:bg-emerald-500/10 transition-all duration-300">
      <CloudArrowUpIcon className="w-12 h-12 text-gray-500 group-hover:text-emerald-400 transition-colors duration-300" />
    </div>
    <p className="text-lg font-medium text-gray-300">
      Drag & drop or <span className="text-emerald-400 underline underline-offset-4">browse</span>
    </p>
    <p className="text-sm text-gray-600 mt-2">{subtitle}</p>
  </div>
);

const ProcessingOverlay = ({ message = "Processing..." }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="absolute inset-0 z-20 bg-black/70 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center gap-6"
  >
    <div className="relative">
      <div className="w-20 h-20 rounded-full border-4 border-emerald-500/20 border-t-emerald-400 animate-spin" />
      <div className="absolute inset-0 flex items-center justify-center">
        <CpuChipIcon className="w-8 h-8 text-emerald-400 animate-pulse" />
      </div>
    </div>
    <div className="text-center">
      <p className="text-white font-bold text-lg">{message}</p>
      <p className="text-gray-400 text-sm mt-1">YOLOv8 inference in progress</p>
    </div>
    <div className="flex gap-1">
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div
          key={i}
          className="w-2 h-2 bg-emerald-400 rounded-full"
          animate={{ scale: [1, 1.5, 1], opacity: [0.3, 1, 0.3] }}
          transition={{ repeat: Infinity, duration: 1, delay: i * 0.15 }}
        />
      ))}
    </div>
  </motion.div>
);


/* ───────────── Main App ───────────── */

export default function App() {
  const [mode, setMode] = useState("video");

  // Image state
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageResults, setImageResults] = useState(null);

  // Video state
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);
  const [videoResults, setVideoResults] = useState(null);

  // Shared
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  /* ── Image Handlers ── */
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith("image/")) {
      setSelectedImage(file);
      setImagePreview(URL.createObjectURL(file));
      setImageResults(null);
      setError("");
    } else if (file) {
      setError("Please upload an image file (JPG, PNG, WEBP).");
    }
  };

  const uploadImage = async () => {
    if (!selectedImage) return;
    setLoading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", selectedImage);
    try {
      const response = await axios.post(`${API_URL}/predict`, formData);
      setImageResults(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Connection failed. Ensure backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const clearImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setImageResults(null);
    setError("");
  };

  /* ── Video Handlers ── */
  const handleVideoChange = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith("video/")) {
      setSelectedVideo(file);
      setVideoPreview(URL.createObjectURL(file));
      setVideoResults(null);
      setError("");
    } else if (file) {
      setError("Please upload a video file (MP4, AVI, MOV, MKV, WEBM).");
    }
  };

  const uploadVideo = async () => {
    if (!selectedVideo) return;
    setLoading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", selectedVideo);
    try {
      const response = await axios.post(`${API_URL}/predict-video`, formData, {
        timeout: 600000, // 10 min timeout for large videos
      });
      setVideoResults(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || "Video processing failed. Ensure backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const clearVideo = () => {
    setSelectedVideo(null);
    setVideoPreview(null);
    setVideoResults(null);
    setError("");
  };

  /* ── Weed severity helper ── */
  const getSeverity = (pct) => {
    if (pct >= 50) return { label: "Critical", color: "text-red-400", bg: "bg-red-500/15 border-red-500/30" };
    if (pct >= 25) return { label: "High", color: "text-orange-400", bg: "bg-orange-500/15 border-orange-500/30" };
    if (pct >= 10) return { label: "Moderate", color: "text-amber-400", bg: "bg-amber-500/15 border-amber-500/30" };
    return { label: "Low", color: "text-emerald-400", bg: "bg-emerald-500/15 border-emerald-500/30" };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 md:py-20 lg:py-24 min-h-screen">
      {/* ───── Header ───── */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-12"
      >
        <div className="inline-flex items-center gap-3 mb-6 bg-white/5 px-6 py-2.5 rounded-full border border-white/10 backdrop-blur-md">
          <BeakerIcon className="w-5 h-5 text-emerald-400" />
          <span className="text-xs font-bold tracking-[0.25em] uppercase text-emerald-400">
            Next-Gen Agricultural AI
          </span>
        </div>
        <h1 className="text-5xl md:text-7xl font-black mb-5 tracking-tight leading-none">
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 via-green-300 to-cyan-400">
            AI WEED
          </span>{" "}
          <span className="text-white">DETECTION</span>
        </h1>
        <p className="max-w-2xl mx-auto text-lg text-gray-500 font-light leading-relaxed mb-10">
          Upload images or videos of your field — our YOLOv8 model identifies weeds vs crops in real time with production-grade inference.
        </p>

        {/* Mode Toggle */}
        <div className="flex justify-center">
          <ModeToggle mode={mode} setMode={(m) => { setMode(m); setError(""); }} />
        </div>
      </motion.div>

      {/* ───── IMAGE MODE ───── */}
      <AnimatePresence mode="wait">
        {mode === "image" && (
          <motion.div
            key="image-mode"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start"
          >
            {/* Upload Panel */}
            <div className="glass-card overflow-hidden">
              <div className="p-6 border-b border-white/10 flex justify-between items-center">
                <h2 className="text-lg font-bold flex items-center gap-2.5">
                  <PhotoIcon className="w-5 h-5 text-emerald-400" />
                  Source Image
                </h2>
                {selectedImage && !loading && (
                  <button onClick={clearImage} className="text-gray-500 hover:text-red-400 transition-colors p-2 rounded-xl hover:bg-red-500/10">
                    <TrashIcon className="w-5 h-5" />
                  </button>
                )}
              </div>
              <div className="p-6 relative">
                {!imagePreview ? (
                  <>
                    <DropZone
                      onClick={() => imageInputRef.current?.click()}
                      subtitle="Supports JPG, PNG, WEBP (Max 10MB)"
                    />
                    <input type="file" ref={imageInputRef} onChange={handleImageChange} className="hidden" accept="image/*" />
                  </>
                ) : (
                  <div className="space-y-6">
                    <div className="relative rounded-2xl overflow-hidden border border-white/10 group">
                      <img src={imagePreview} alt="Preview" className="w-full h-auto object-cover max-h-[500px]" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          onClick={() => imageInputRef.current?.click()}
                          className="bg-white/15 backdrop-blur-md px-5 py-2.5 rounded-xl font-bold text-white hover:bg-white/25 transition-all border border-white/20 text-sm"
                        >
                          Change Image
                        </button>
                      </div>
                      <input type="file" ref={imageInputRef} onChange={handleImageChange} className="hidden" accept="image/*" />
                    </div>
                    {!imageResults && (
                      <button onClick={uploadImage} disabled={loading} className="btn-gradient w-full py-4 text-lg disabled:opacity-50 disabled:cursor-not-allowed">
                        {loading ? (
                          <div className="flex items-center gap-3">
                            <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            <span>Analyzing…</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            <MagnifyingGlassIcon className="w-5 h-5" />
                            <span>Run AI Detection</span>
                          </div>
                        )}
                      </button>
                    )}
                  </div>
                )}
                <AnimatePresence>{loading && mode === "image" && <ProcessingOverlay message="Analyzing Image…" />}</AnimatePresence>
              </div>
            </div>

            {/* Results Panel */}
            <AnimatePresence mode="wait">
              {!imageResults ? (
                <motion.div
                  key="img-placeholder"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="glass-card flex flex-col items-center justify-center p-16 text-center"
                >
                  <div className="p-6 rounded-full bg-emerald-500/10 mb-8">
                    <ChartPieIcon className="w-14 h-14 text-emerald-400/40" />
                  </div>
                  <h3 className="text-xl font-bold mb-3 text-gray-300">Awaiting Analysis</h3>
                  <p className="text-gray-500 text-sm max-w-xs">
                    Upload an image of your field to see automated classification and infestation metrics.
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="img-results"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-6"
                >
                  <div className="glass-card overflow-hidden">
                    <div className="p-6 border-b border-white/10 bg-emerald-500/5 flex items-center gap-2.5">
                      <CheckCircleIcon className="w-5 h-5 text-emerald-400" />
                      <h2 className="text-lg font-bold">Detection Map</h2>
                    </div>
                    <div className="p-6">
                      <img src={imageResults.image} alt="Analyzed" className="w-full h-auto rounded-xl border border-white/10 shadow-2xl" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <MetricCard title="Infestation" value={imageResults.weed_percentage} unit="%" icon={ChartPieIcon} color="red" delay={0.1} />
                    <MetricCard title="Weeds" value={imageResults.weed_count} icon={ExclamationCircleIcon} color="amber" delay={0.2} />
                    <MetricCard title="Crops" value={imageResults.crop_count} icon={CheckCircleIcon} color="emerald" delay={0.3} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* ───── VIDEO MODE ───── */}
        {mode === "video" && (
          <motion.div
            key="video-mode"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {!videoResults ? (
              /* Upload & Preview Phase */
              <div className="max-w-3xl mx-auto">
                <div className="glass-card overflow-hidden">
                  <div className="p-6 border-b border-white/10 flex justify-between items-center">
                    <h2 className="text-lg font-bold flex items-center gap-2.5">
                      <VideoCameraIcon className="w-5 h-5 text-emerald-400" />
                      Upload Field Video
                    </h2>
                    {selectedVideo && !loading && (
                      <button onClick={clearVideo} className="text-gray-500 hover:text-red-400 transition-colors p-2 rounded-xl hover:bg-red-500/10">
                        <TrashIcon className="w-5 h-5" />
                      </button>
                    )}
                  </div>

                  <div className="p-6 relative">
                    {!videoPreview ? (
                      <>
                        <DropZone
                          onClick={() => videoInputRef.current?.click()}
                          subtitle="Supports MP4, AVI, MOV, MKV, WEBM"
                        />
                        <input type="file" ref={videoInputRef} onChange={handleVideoChange} className="hidden" accept="video/*" />
                      </>
                    ) : (
                      <div className="space-y-6">
                        <div className="relative rounded-2xl overflow-hidden border border-white/10">
                          <video
                            src={videoPreview}
                            controls
                            className="w-full max-h-[500px] bg-black"
                          />
                        </div>

                        <div className="flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10">
                          <FilmIcon className="w-5 h-5 text-emerald-400 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{selectedVideo.name}</p>
                            <p className="text-xs text-gray-500">{(selectedVideo.size / (1024 * 1024)).toFixed(1)} MB</p>
                          </div>
                        </div>

                        {!loading && (
                          <button onClick={uploadVideo} className="btn-gradient w-full py-4 text-lg">
                            <div className="flex items-center gap-3">
                              <MagnifyingGlassIcon className="w-5 h-5" />
                              <span>Run Video Detection</span>
                            </div>
                          </button>
                        )}
                        <input type="file" ref={videoInputRef} onChange={handleVideoChange} className="hidden" accept="video/*" />
                      </div>
                    )}

                    <AnimatePresence>
                      {loading && mode === "video" && (
                        <ProcessingOverlay message="Processing Video Frames…" />
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            ) : (
              /* Results Phase */
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                {/* Processed Video */}
                <div className="glass-card overflow-hidden max-w-4xl mx-auto">
                  <div className="p-6 border-b border-white/10 bg-emerald-500/5 flex justify-between items-center">
                    <h2 className="text-lg font-bold flex items-center gap-2.5">
                      <CheckCircleIcon className="w-5 h-5 text-emerald-400" />
                      Annotated Video Result
                    </h2>
                    <button
                      onClick={clearVideo}
                      className="text-sm font-medium text-gray-400 hover:text-white transition-colors px-4 py-2 rounded-xl hover:bg-white/10 flex items-center gap-2"
                    >
                      <CloudArrowUpIcon className="w-4 h-4" />
                      New Video
                    </button>
                  </div>
                  <div className="p-6">
                    <video
                      src={`${videoResults.video_url}?t=${Date.now()}`}
                      controls
                      autoPlay
                      className="w-full rounded-xl border border-white/10 shadow-2xl bg-black"
                    />
                  </div>
                </div>

                {/* Severity Banner */}
                {(() => {
                  const sev = getSeverity(videoResults.stats.weed_percentage);
                  return (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.3 }}
                      className={`max-w-4xl mx-auto p-5 rounded-2xl border ${sev.bg} flex items-center justify-between`}
                    >
                      <div className="flex items-center gap-4">
                        <ExclamationCircleIcon className={`w-8 h-8 ${sev.color}`} />
                        <div>
                          <p className={`font-bold text-lg ${sev.color}`}>
                            {sev.label} Weed Infestation
                          </p>
                          <p className="text-gray-400 text-sm">
                            {videoResults.stats.weed_percentage}% of detected plants are weeds
                          </p>
                        </div>
                      </div>
                      <div className={`text-4xl font-black ${sev.color}`}>
                        {videoResults.stats.weed_percentage}%
                      </div>
                    </motion.div>
                  );
                })()}

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 max-w-6xl mx-auto">
                  <MetricCard title="Total Weeds" value={videoResults.stats.total_weed} icon={ExclamationCircleIcon} color="red" delay={0.1} />
                  <MetricCard title="Total Crops" value={videoResults.stats.total_crop} icon={CheckCircleIcon} color="emerald" delay={0.15} />
                  <MetricCard title="Infestation" value={videoResults.stats.weed_percentage} unit="%" icon={ChartPieIcon} color="amber" delay={0.2} />
                  <MetricCard title="Frames" value={videoResults.stats.frames_processed} icon={FilmIcon} color="cyan" delay={0.25} />
                  <MetricCard title="Duration" value={videoResults.stats.duration_seconds} unit="s" icon={ClockIcon} color="violet" delay={0.3} />
                  <MetricCard title="Process Time" value={videoResults.stats.processing_time_seconds} unit="s" icon={CpuChipIcon} color="blue" delay={0.35} />
                </div>

                {/* Frame-by-Frame Chart (simple visual) */}
                {videoResults.frame_results && videoResults.frame_results.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="glass-card overflow-hidden max-w-4xl mx-auto"
                  >
                    <div className="p-6 border-b border-white/10">
                      <h3 className="text-lg font-bold flex items-center gap-2.5">
                        <ChartPieIcon className="w-5 h-5 text-emerald-400" />
                        Frame-by-Frame Detection
                      </h3>
                    </div>
                    <div className="p-6">
                      <div className="flex items-end gap-[2px] h-40 overflow-x-auto">
                        {videoResults.frame_results.map((fr, idx) => {
                          const total = fr.weed + fr.crop;
                          const maxDetections = Math.max(
                            ...videoResults.frame_results.map((f) => f.weed + f.crop),
                            1
                          );
                          const heightPct = total > 0 ? (total / maxDetections) * 100 : 2;
                          const weedPct = total > 0 ? (fr.weed / total) * 100 : 0;

                          return (
                            <div
                              key={idx}
                              className="flex-shrink-0 group relative"
                              style={{ width: Math.max(4, Math.min(12, 800 / videoResults.frame_results.length)) + "px" }}
                            >
                              <div
                                className="w-full rounded-t-sm transition-all duration-200 group-hover:opacity-80"
                                style={{
                                  height: `${heightPct}%`,
                                  background: `linear-gradient(to top, #10b981 ${100 - weedPct}%, #ef4444 ${100 - weedPct}%)`,
                                }}
                              />
                              <div className="absolute -top-16 left-1/2 -translate-x-1/2 hidden group-hover:block bg-gray-900 border border-white/20 rounded-lg px-3 py-2 text-xs whitespace-nowrap z-10 shadow-xl">
                                <p className="text-white font-bold">Frame {fr.frame}</p>
                                <p className="text-emerald-400">Crop: {fr.crop}</p>
                                <p className="text-red-400">Weed: {fr.weed}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex items-center gap-6 mt-4 text-xs text-gray-500">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-sm bg-emerald-500" /> Crop
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-sm bg-red-500" /> Weed
                        </div>
                        <div className="ml-auto">
                          {videoResults.frame_results.length} frames analyzed
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Model Info */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.7 }}
                  className="max-w-4xl mx-auto p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/15 text-center"
                >
                  <p className="text-emerald-400/70 text-sm font-medium tracking-wide">
                    Model: YOLOv8-Production • {videoResults.stats.fps} FPS source • {videoResults.stats.total_frames} total frames • Frame skip: 2
                  </p>
                </motion.div>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error display */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="max-w-3xl mx-auto mt-8 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-3"
          >
            <ExclamationCircleIcon className="w-5 h-5 shrink-0" />
            <span className="text-sm font-medium">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="mt-32 text-center text-gray-700 text-sm font-medium">
        © 2026 AI Weed Detection Systems · Precision Agriculture Powered by YOLOv8
      </footer>
    </div>
  );
}
