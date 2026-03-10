from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
import os
import tempfile
import asyncio
import nest_asyncio
import edge_tts
import webbrowser
import threading
from brain import get_llm_response

# Allow nested event loops for edge-tts
nest_asyncio.apply()

# Serve static folder from root URL
app = Flask(__name__, static_folder="static", static_url_path="")
CORS(app) # Allow frontend to communicate with backend

VOICE_MODEL = "ja-JP-NanamiNeural"  

async def _generate_audio(text, output_file):
    """Asynchronously generates the audio file using edge-tts."""
    communicate = edge_tts.Communicate(text, VOICE_MODEL)
    await communicate.save(output_file)

@app.route("/")
def index():
    return send_from_directory("static", "index.html")

@app.route("/chat", methods=["POST"])
def chat():
    """Receives a message from the frontend, gets an LLM response, generates TTS, and returns the audio and text."""
    data = request.json
    user_msg = data.get("message", "")
    
    if not user_msg:
        return jsonify({"error": "No message provided"}), 400
        
    # 1. Get LLM Response
    ai_reply = get_llm_response(user_msg)
    
    # 2. Generate Audio
    fd, temp_path = tempfile.mkstemp(suffix=".mp3")
    os.close(fd)
    
    # Run TTS generation blocking the request until done
    asyncio.run(_generate_audio(ai_reply, temp_path))
    
    # 3. Read the audio data to send back, then clean up the file
    with open(temp_path, "rb") as f:
        audio_data = f.read()
    
    try:
        os.remove(temp_path)
    except OSError:
        pass
        
    # We can return the audio file directly, or base64 encode it. Space is small, we will return the straight file via send_file, 
    # but since we need the text too, it's easier to create a separated endpoint or use base64. 
    import base64
    b64_audio = base64.b64encode(audio_data).decode('utf-8')
    
    return jsonify({
        "reply": ai_reply,
        "audio_base64": b64_audio
    })

def open_browser():
    # Delay opening slightly so the server has time to start
    import time
    time.sleep(1)
    webbrowser.open("http://127.0.0.1:5000")

if __name__ == "__main__":
    threading.Thread(target=open_browser, daemon=True).start()
    app.run(port=5000, debug=False) # Disable reload so it doesn't open browser twice
