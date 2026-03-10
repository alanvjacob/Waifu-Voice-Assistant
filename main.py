import customtkinter as ctk
from PIL import Image
import threading
import time
from brain import get_response
from voice_engine import speak

# Basic UI Settings
ctk.set_appearance_mode("dark")
ctk.set_default_color_theme("green") # Options include "blue", "green", "dark-blue"

class AIWaifuApp(ctk.CTk):
    def __init__(self):
        super().__init__()
        
        # Window configuration
        self.title("AI Assistant")
        self.geometry("450x600")
        self.resizable(False, False)
        # Keep window always on top like a handy widget
        self.attributes("-topmost", True)
        
        # Load Images
        try:
            idle_pil = Image.open("assets/waifu_idle.png")
            speaking_pil = Image.open("assets/waifu_speaking.png")
            # Create CustomTkinter Images, resizing to a good avatar size
            self.image_idle = ctk.CTkImage(light_image=idle_pil, dark_image=idle_pil, size=(250, 250))
            self.image_speaking = ctk.CTkImage(light_image=speaking_pil, dark_image=speaking_pil, size=(250, 250))
        except Exception as e:
            print(f"Error loading images: {e}")
            self.image_idle = None
            self.image_speaking = None
            
        self.is_speaking = False
        
        # Main Frame setup
        self.main_frame = ctk.CTkFrame(self, corner_radius=15)
        self.main_frame.pack(pady=20, padx=20, fill="both", expand=True)

        # Avatar Placeholder / Title
        self.title_label = ctk.CTkLabel(
            self.main_frame, 
            text="✨ AI Waifu Assistant ✨", 
            font=ctk.CTkFont(size=20, weight="bold")
        )
        self.title_label.pack(pady=(20, 10))

        # Avatar image display
        self.avatar_label = ctk.CTkLabel(
            self.main_frame, 
            text="" if self.image_idle else "(✿◠‿◠)", 
            image=self.image_idle,
            font=ctk.CTkFont(size=40)
        )
        self.avatar_label.pack(pady=10)

        # Chat display area
        self.chat_display = ctk.CTkTextbox(
            self.main_frame, 
            width=360, 
            height=120,
            activate_scrollbars=False,
            wrap="word",
            font=ctk.CTkFont(size=14)
        )
        self.chat_display.pack(pady=10)
        self.chat_display.insert("0.0", "H-hello senpai! Ask me a factual question and I'll search the web for you!")
        self.chat_display.configure(state="disabled")

        # Input Frame
        self.input_frame = ctk.CTkFrame(self.main_frame, fg_color="transparent")
        self.input_frame.pack(pady=(10, 20), fill="x", padx=10)

        # Text Entry
        self.entry = ctk.CTkEntry(
            self.input_frame, 
            placeholder_text="Chat with me...",
            width=270,
            height=40,
            font=ctk.CTkFont(size=14)
        )
        self.entry.pack(side="left", padx=(0, 10))
        # Bind the Enter key to the send function
        self.entry.bind("<Return>", lambda event: self.send_message())

        # Send Button
        self.send_btn = ctk.CTkButton(
            self.input_frame,
            text="Send",
            width=80,
            height=40,
            command=self.send_message
        )
        self.send_btn.pack(side="left")

    def _update_chat(self, text):
        """Helper to update the chat display text."""
        self.chat_display.configure(state="normal")
        self.chat_display.delete("0.0", "end")
        self.chat_display.insert("0.0", text)
        self.chat_display.configure(state="disabled")
        
    def _animate_speaking(self):
        """Simple animation loop that visually swaps between idle and speaking to simulate talking."""
        if not self.image_idle or not self.image_speaking:
            return
            
        while self.is_speaking:
            # Change to speaking image
            self.avatar_label.configure(image=self.image_speaking)
            time.sleep(0.15)
            # Switch back to idle to make a talking 'flap'
            if not getattr(self, 'is_speaking', False):
                break
            self.avatar_label.configure(image=self.image_idle)
            time.sleep(0.15)
            
    def _speak_and_update_ui(self, ai_text):
        """Runs the TTS function while keeping the UI responsive and disabled during speech."""
        self.is_speaking = True
        
        # Start the visual mouth flapping animation
        threading.Thread(target=self._animate_speaking, daemon=True).start()
        
        # Block this thread playing audio
        speak(ai_text)
        
        self.is_speaking = False
        
        # Re-enable input after speaking and reset avatar
        if self.image_idle:
            self.avatar_label.configure(image=self.image_idle)
        else:
             self.avatar_label.configure(text="(✿◠‿◠)")
             
        self.entry.configure(state="normal")
        self.send_btn.configure(state="normal")

    def send_message(self):
        user_text = self.entry.get()
        if not user_text.strip():
            return
            
        # Disable input while processing & speaking
        self.entry.delete(0, 'end')
        self.entry.configure(state="disabled")
        self.send_btn.configure(state="disabled")
        
        # Change expression!
        if getattr(self, 'image_idle', None) is None:
             self.avatar_label.configure(text="(O//ω//O)")
             
        # Fetch the response in a background thread so the UI doesn't freeze during web search
        threading.Thread(target=self._process_message_thread, args=(user_text,), daemon=True).start()

    def _process_message_thread(self, user_text):
        # Indicate thinking
        self._update_chat(f"Thinking about '{user_text}'...")
        
        # Get response (might block during web search)
        ai_reply = get_response(user_text)
        
        # Update text UI instantly
        self._update_chat(ai_reply)
        
        # Start voice generation
        self._speak_and_update_ui(ai_reply)

if __name__ == "__main__":
    app = AIWaifuApp()
    app.mainloop()
