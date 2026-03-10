import asyncio
import edge_tts
import pygame
import os
import tempfile

# Initialize pygame mixer for audio playback
pygame.mixer.init()

# The voice model for cute Japanese-accented English
VOICE_MODEL = "ja-JP-NanamiNeural"  

async def _generate_audio(text, output_file):
    """Asynchronously generates the audio file using edge-tts."""
    communicate = edge_tts.Communicate(text, VOICE_MODEL)
    await communicate.save(output_file)

def speak(text):
    """
    Synchronous wrapper to generate and play speech.
    Blocks until the audio finishes playing.
    """
    # Create a temporary file to store the audio
    fd, temp_path = tempfile.mkstemp(suffix=".mp3")
    os.close(fd)
    
    try:
        # Run the async generation function
        asyncio.run(_generate_audio(text, temp_path))
        
        # Load and play the generated audio
        pygame.mixer.music.load(temp_path)
        pygame.mixer.music.play()
        
        # Wait until the audio finishes playing
        while pygame.mixer.music.get_busy():
            pygame.time.Clock().tick(10)
            
    finally:
        # Clean up the audio file afterwards
        # Need to unload music before deleting file on Windows
        pygame.mixer.music.unload()
        try:
            os.remove(temp_path)
        except OSError:
            pass
