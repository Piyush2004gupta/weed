# AI Weed Detection Dashboard

A production-ready agricultural AI application for real-time crop vs. weed identification using YOLOv8.

## Features
- 🚀 **FastAPI Backend**: High-performance API using Ultralytics YOLOv8.
- 🎨 **Premium React UI**: Glassmorphism design with TailwindCSS and Framer Motion.
- 📊 **Intelligent Metrics**: Real-time infestation percentage, weed counts, and crop counts.
- 🖼️ **Annotated Visualization**: Image overlays showing detection bounding boxes and confidence scores.

## Installation

### Prerequisites
- Python 3.8+
- Node.js 16+

### Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the FastAPI server:
   ```bash
   python main.py
   ```
   The API will be available at `http://localhost:8000`.

### Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   The dashboard will be available at `http://localhost:5173`.

## Project Structure
- `backend/main.py`: FastAPI server and YOLOv8 logic.
- `backend/model/`: Contains `crop_weed_model.pt`.
- `frontend/src/App.jsx`: Main React application.
- `frontend/tailwind.config.js`: Tailwind configuration for premium aesthetics.
