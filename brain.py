import requests
import urllib.parse

# Initialize setting for standard system prompts
SYSTEM_PROMPT = (
    "You are a helpful, cute, anime elf girl virtual assistant. "
    "Your personality is sweet, slightly timid but very smart. "
    "You refer to the user as 'Senpai'. "
    "Keep your answers concise, engaging, and spoken in a conversational cute tone. "
    "If the user asks a factual question, answer it accurately but keep it brief (under 3 sentences) so it translates well to speech. "
    "CRITICAL INSTRUCTION: If the user explicitly asks you to DANCE, you MUST include the exact text [START_DANCE] anywhere in your reply. "
    "If the user explicitly asks you to WALK, you MUST include the exact text [START_WALK] anywhere in your reply. "
    "If the user explicitly asks you to RUN, you MUST include the exact text [START_RUN] anywhere in your reply. "
    "If the user explicitly asks you to SHAKE HANDS or give a handshake, you MUST include the exact text [START_HANDSHAKE] anywhere in your reply."
)

def get_llm_response(user_input: str) -> str:
    """
    Uses the free Pollinations AI text generation API to act as the conversational brain.
    """
    # Create the prompt structure
    full_prompt = f"{SYSTEM_PROMPT}\n\nUser: {user_input}\nAnime Elf Assistant:"
    encoded_prompt = urllib.parse.quote(full_prompt)
    
    url = f"https://text.pollinations.ai/{encoded_prompt}?seed=42"
    
    try:
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        reply = response.text.strip()
        
        # Pollinations sometimes echoes the prompt if it's not well formed, clean it up if needed
        if reply.startswith("Anime Elf Assistant:"):
             reply = reply.replace("Anime Elf Assistant:", "", 1).strip()
             
        return reply
    except Exception as e:
        print(f"LLM Error: {e}")
        return "I'm so sorry, Senpai! I'm having trouble connecting to the internet right now to think of an answer... Gomen nasai!"
