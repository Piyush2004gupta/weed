import base64
import cv2
import numpy as np
import os
import uuid
import shutil
import time
import imageio
from collections import deque, Counter
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from ultralytics import YOLO
import io
from PIL import Image

def plant_focus_preprocess(img):
    """
    EXPERIMENTAL: High-Accuracy Preprocessing
    1. Removes background (soil, rocks) using HSV green masking
    2. Crops to the tightest plant-containing region
    """
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    
    # Precise green range - widened to catch emerging/light weeds
    lower_green = np.array([25, 30, 30])
    upper_green = np.array([95, 255, 255])
    mask = cv2.inRange(hsv, lower_green, upper_green)
    
    # Refine mask (Smaller kernel to preserve TINY weeds)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel, iterations=1)
    
    # 🎯 Find Plant Cluster Region
    cnts = cv2.findNonZero(mask)
    if cnts is not None:
        x, y, w, h = cv2.boundingRect(cnts)
        # Add safety padding
        p = 30
        x1, y1 = max(0, x-p), max(0, y-p)
        x2, y2 = min(img.shape[1], x + w + p), min(img.shape[0], y + h + p)
        
        # Crop ONLY (Keep soil context for better model recognition)
        img_crop = img[y1:y2, x1:x2]
        return img_crop, (x1, y1)
    
    # Fallback
    return img, (0, 0)

app = FastAPI(title="AI Weed Detection API")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Directories
current_dir = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(current_dir, "model", "crop_weed_model.pt")
OUTPUT_DIR = os.path.join(current_dir, "outputs")
os.makedirs(OUTPUT_DIR, exist_ok=True)

model = None

def get_model():
    global model
    if model is None:
        try:
            model = YOLO(MODEL_PATH)
            print(f"✅ Pro Level Tracking Enabled - {model.names}")
        except Exception as e:
            print(f"❌ Error loading model: {e}")
            raise HTTPException(status_code=500, detail=f"Model error: {e}")
    return model


@app.get("/")
async def root():
    return {"message": "Pro Weed Detection API Online", "mode": "Aggregation-v2"}


# ─────────────────────── IMAGE PREDICTION ───────────────────────
@app.post("/predict")
async def predict_weed(file: UploadFile = File(...)):
    model = get_model()
    try:
        contents = await file.read()
        nparr = np.frombuffer(contents, np.uint8)
        img_orig = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        # 🟢 FULL FRAME - Reverted to full frame to avoid missing peripheral weeds
        results = model(img_orig, conf=0.40)[0] 
        ox, oy = 0, 0
        
        w_c, c_c = 0, 0
        for box in results.boxes:
            if box.conf[0].item() < 0.4: continue
            label = model.names[int(box.cls[0].item())].lower()
            color = (0, 0, 255) if 'weed' in label else (0, 255, 0)
            if 'weed' in label: w_c += 1 
            else: c_c += 1
            
            # Map coordinates back to original image
            x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
            cv2.rectangle(img_orig, (x1 + ox, y1 + oy), (x2 + ox, y2 + oy), color, 4)
            
            # Pro Label
            label_text = f"{label.upper()} {int(box.conf[0].item()*100)}%"
            cv2.putText(img_orig, label_text, (x1 + ox, y1 + oy - 15), 
                        cv2.FONT_HERSHEY_DUPLEX, 0.8, color, 2)
            
        total = w_c + c_c
        pct = (w_c / total * 100) if total > 0 else 0
        _, buffer = cv2.imencode('.jpg', img_orig)
        return {
            "image": f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}",
            "weed_percentage": round(pct, 2), "weed_count": w_c, "crop_count": c_c
        }
    except Exception as e: raise HTTPException(status_code=500, detail=str(e))


# ─────────────────────── PRO AGGREGATION VIDEO PREDICTION ───────────────────────
@app.post("/predict-video")
async def predict_video(file: UploadFile = File(...)):
    model = get_model()
    
    job_id = str(uuid.uuid4())[:12]
    input_path = os.path.join(OUTPUT_DIR, f"in_{job_id}.mp4")
    output_path = os.path.join(OUTPUT_DIR, f"agg_{job_id}.mp4")

    # [PRO] BALANCED TUNING
    MIN_PERSISTENCE_FRAMES = 4 
    CONF_THRESHOLD = 0.50      # Balanced for stability
    MIN_AREA = 150             

    try:
        with open(input_path, "wb") as f: f.write(await file.read())
        cap = cv2.VideoCapture(input_path)
        fps = cap.get(cv2.CAP_PROP_FPS) or 25
        w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

        writer = imageio.get_writer(output_path, fps=fps, codec='libx264', quality=8, pixelformat='yuv420p')

        # 🧠 PRO AGGREGATION ENGINE
        # Structure: object_id -> { "classes": [weed, crop, weed...], "last_pos": (x,y) }
        tracking_history = {}
        frame_stats = []
        
        frame_idx = 0
        while True:
            ret, frame = cap.read()
            if not ret: break

            # 🟢 FULL FRAME - No more cropping to avoid losing small peripheral weeds
            ox, oy = 0, 0

            # ByteTrack Core - Running on original full-resolution frame
            results = model.track(frame, persist=True, verbose=False, conf=CONF_THRESHOLD)[0]
            
            f_weed, f_crop = 0, 0
            
            if results.boxes.id is not None:
                boxes = results.boxes.xyxy.cpu().numpy()
                ids = results.boxes.id.cpu().numpy().astype(int)
                clss = results.boxes.cls.cpu().numpy().astype(int)

                for box, obj_id, cls_idx in zip(boxes, ids, clss):
                    x1, y1, x2, y2 = map(int, box)
                    if (x2-x1)*(y2-y1) < MIN_AREA: continue

                    label = model.names[cls_idx].lower()
                    conf = box.conf[0].item() if hasattr(box, 'conf') else 0.5 
                    area = (x2-x1)*(y2-y1)
                    
                    # Store discovery history for this entity with CONFIDENCE WEIGHTS
                    if obj_id not in tracking_history:
                        tracking_history[obj_id] = {"weed_score": 0.0, "crop_score": 0.0, "frames_active": 0}
                    
                    # 🛡️ CROP-FIRST SAFETY LOGIC
                    # If it's a large plant (likely a crop based on age), be extremely skeptical of 'weed'
                    safety_multiplier = 3.0 if area > 35000 else 1.5
                    
                    if 'weed' in label:
                        tracking_history[obj_id]["weed_score"] += conf
                    else:
                        tracking_history[obj_id]["crop_score"] += (conf * safety_multiplier)
                    
                    tracking_history[obj_id]["frames_active"] += 1

                    # 🧠 INTELLIGENT VOTING (Protecting large crops)
                    # Requires Weed score to be significantly higher to flip (2.5x for large objects)
                    flip_threshold = 2.5 if area > 35000 else 1.4
                    if tracking_history[obj_id]["weed_score"] > (tracking_history[obj_id]["crop_score"] * flip_threshold):
                        true_label = "weed"
                    else:
                        true_label = "crop"
                    
                    color = (0, 0, 255) if 'weed' in true_label else (0, 255, 0)
                    if 'weed' in true_label: f_weed += 1
                    else: f_crop += 1

                    # Draw on the ORIGINAL frame using offsets
                    cv2.rectangle(frame, (x1 + ox, y1 + oy), (x2 + ox, y2 + oy), color, 3)
                    cv2.putText(frame, f"ID:{obj_id} | {true_label.upper()} {int(conf*100)}%", (x1 + ox, y1 + oy - 12), 
                                cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)

            # Dashboard Overlay
            overlay = frame.copy()
            cv2.rectangle(overlay, (w-350, 10), (w-10, 160), (30,30,30), -1)
            cv2.addWeighted(overlay, 0.6, frame, 0.4, 0, frame)
            
            cv2.putText(frame, "PRO ANALYTICS:", (w-330, 45), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255,255,255), 2)
            cv2.putText(frame, f"LIVE WEEDS: {f_weed}", (w-330, 90), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0,50,255), 2)
            cv2.putText(frame, f"LIVE CROPS: {f_crop}", (w-330, 130), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (50,255,50), 2)
            cv2.putText(frame, f"PROGRESS: {int((frame_idx/total_frames)*100)}%", (20, h-40), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255,255,255), 1)

            frame_stats.append({"frame": frame_idx, "weed": f_weed, "crop": f_crop})
            writer.append_data(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            frame_idx += 1

        cap.release()
        writer.close()
        if os.path.exists(input_path): os.remove(input_path)

        # 🏁 PRO AGGREGATION FINALE: Calculate Final Entity Census
        final_weed_entities = 0
        final_crop_entities = 0
        entities_processed = 0

        for obj_id, data in tracking_history.items():
            # Persistent check (filter glitches)
            if data["frames_active"] < MIN_PERSISTENCE_FRAMES: continue
            
            entities_processed += 1
            # Final Identity Consensus using Weighted Scores & 1.4x Security Threshold
            if data["weed_score"] > (data["crop_score"] * 1.4):
                final_weed_entities += 1
            else:
                final_crop_entities += 1

        total_inventory = final_weed_entities + final_crop_entities
        final_infestation = (final_weed_entities / total_inventory * 100) if total_inventory > 0 else 0

        return {
            "video_url": f"http://localhost:8000/video-output/{os.path.basename(output_path)}",
            "stats": {
                "total_frames": total_frames,
                "total_weed": final_weed_entities, # Now reflects UNIQUE plants
                "total_crop": final_crop_entities, # Now reflects UNIQUE plants
                "weed_percentage": round(final_infestation, 2),
                "total_unique_plants": total_inventory,
                "objects_tracked": entities_processed
            },
            "frame_results": frame_stats
        }
    except Exception as e:
        print(f"Aggregation Fail: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/video-output/{filename}")
async def serve_video(filename: str):
    file_path = os.path.join(OUTPUT_DIR, filename)
    if not os.path.exists(file_path): raise HTTPException(status_code=404)
    def iter_f():
        with open(file_path, mode="rb") as f:
            while chunk := f.read(131072): yield chunk # 128KB chunks
    return StreamingResponse(iter_f(), media_type="video/mp4", headers={"Cache-Control": "no-cache"})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
