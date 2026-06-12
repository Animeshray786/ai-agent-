import os
import tempfile
from typing import Optional
from app.core.config import settings


# Fallback speech libraries
try:
    import speech_recognition as sr
except ImportError:
    sr = None

try:
    import pyttsx3
except ImportError:
    pyttsx3 = None

class VoiceService:
    def __init__(self):
        self.tts_engine = None
        if pyttsx3:
            try:
                self.tts_engine = pyttsx3.init()
                self.tts_engine.setProperty('rate', settings.TTS_SPEED)
                self.tts_engine.setProperty('volume', settings.TTS_VOLUME)
                print("Offline TTS Engine initialized successfully.")
            except Exception as e:
                print(f"Error initializing offline TTS: {e}")

    def speech_to_text(self, audio_filepath: str) -> str:
        """Transcribe audio file using local Whisper/SpeechRecognition fallback."""
        if not sr:
            return "[SpeechRecognition library not installed]"
            
        r = sr.Recognizer()
        try:
            # Check if file exists
            if not os.path.exists(audio_filepath):
                return "[Audio file not found]"
                
            with sr.AudioFile(audio_filepath) as source:
                audio_data = r.record(source)
                # Fallback to local recognition or standard sphinx
                # (For full local without internet, sphinx is used if installed, 
                # else Google Recognizer API is tried with a fallback response)
                try:
                    text = r.recognize_google(audio_data)
                    return text
                except sr.RequestError:
                    # offline sphinx attempt
                    try:
                        text = r.recognize_sphinx(audio_data)
                        return text
                    except Exception:
                        return "[Google STT API unavailable, Sphinx offline fail]"
                except sr.UnknownValueError:
                    return "[Unable to transcribe audio: unknown value]"
        except Exception as e:
            return f"[Transcription error: {str(e)}]"

    def text_to_speech_file(self, text: str) -> Optional[str]:
        """Synthesize text to audio and return path to file, or None if failed."""
        if not self.tts_engine:
            return None
            
        try:
            # Create a temp file in a public static directory
            static_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "static")
            os.makedirs(static_dir, exist_ok=True)
            
            temp_filename = f"tts_{hash(text) & 0xffffffff}.mp3"
            filepath = os.path.join(static_dir, temp_filename)
            
            # If already generated, return existing
            if os.path.exists(filepath):
                return f"/static/{temp_filename}"
                
            self.tts_engine.save_to_file(text, filepath)
            self.tts_engine.runAndWait()
            
            return f"/static/{temp_filename}"
        except Exception as e:
            print(f"TTS Synthesis error: {e}")
            return None

voice_service = VoiceService()
