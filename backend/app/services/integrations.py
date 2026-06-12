from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import httpx
from app.core.config import settings

class GmailService:
    def __init__(self):
        self.configured = False
        # Gmail configuration logic would go here in production (google-api-python-client)

    async def get_inbox_summary(self) -> List[Dict[str, Any]]:
        # Mock summaries
        return [
            {
                "id": "m1",
                "sender": "John Doe <john@example.com>",
                "subject": "New Lead Inquiry: Animesh Software Services",
                "summary": "Requesting pricing for custom local AI agent setup. Looking to start next month.",
                "category": "Important",
                "received_at": (datetime.utcnow() - timedelta(minutes=45)).isoformat(),
                "snippet": "Hello, I read about your local AI agent setup and wanted to check if you have availability..."
            },
            {
                "id": "m2",
                "sender": "GitHub <noreply@github.com>",
                "subject": "[GitHub] Security Alert: dependency update available",
                "summary": "A vulnerability was detected in a package used in your automation templates.",
                "category": "Updates",
                "received_at": (datetime.utcnow() - timedelta(hours=3)).isoformat(),
                "snippet": "We found a known vulnerability in one of your dependencies. Click to update..."
            },
            {
                "id": "m3",
                "sender": "Netflix <info@netflix.com>",
                "subject": "New Shows Just Added This Week!",
                "summary": "Promotional newsletter containing recommendations of new movies and sci-fi series.",
                "category": "Promotions",
                "received_at": (datetime.utcnow() - timedelta(days=1)).isoformat(),
                "snippet": "Here is what is hot this week: Sci-fi specials, new anime series and more..."
            }
        ]

    async def send_email(self, to: str, subject: str, body: str) -> bool:
        print(f"[Gmail Integration] Mock email sent to: {to} | Subject: {subject}")
        return True

    async def create_draft(self, to: str, subject: str, body: str) -> bool:
        print(f"[Gmail Integration] Mock draft created for: {to} | Subject: {subject}")
        return True


class TelegramService:
    def __init__(self):
        self.bot_token = settings.TELEGRAM_BOT_TOKEN
        self.chat_id = settings.TELEGRAM_CHAT_ID

    async def send_message(self, text: str, chat_id: Optional[str] = None) -> bool:
        target_chat = chat_id or self.chat_id
        if not self.bot_token or not target_chat:
            print(f"[Telegram Integration] Bot not configured. Mock logging message: '{text}'")
            return True
            
        url = f"https://api.telegram.org/bot{self.bot_token}/sendMessage"
        payload = {
            "chat_id": target_chat,
            "text": text,
            "parse_mode": "HTML"
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(url, json=payload)
                return res.status_code == 200
        except Exception as e:
            print(f"[Telegram Integration] Error sending message: {e}")
            return False


class GoogleSheetsService:
    def __init__(self):
        self.spreadsheet_id = settings.GOOGLE_SHEETS_SPREADSHEET_ID

    async def append_row(self, sheet_name: str, row_values: List[Any]) -> bool:
        print(f"[Google Sheets] Appending row to {sheet_name}: {row_values}")
        return True

    async def update_row(self, sheet_name: str, row_index: int, row_values: List[Any]) -> bool:
        print(f"[Google Sheets] Updating row {row_index} in {sheet_name}: {row_values}")
        return True

    async def get_rows(self, sheet_name: str) -> List[List[Any]]:
        # Mock rows for visualization
        return [
            ["Name", "Email", "Phone", "Status", "Source"],
            ["Alice Johnson", "alice@example.com", "+1234567890", "Interested", "Website"],
            ["Bob Smith", "bob@example.com", "+1987654321", "Demo Scheduled", "Cold Outreach"],
            ["Charlie Brown", "charlie@example.com", "+1555666777", "New Lead", "Telegram Bot"]
        ]


class CalendarService:
    def __init__(self):
        pass

    async def detect_conflicts(self, start_time: datetime, end_time: datetime) -> List[Dict[str, Any]]:
        # Simple conflict check mockup (conflicts with events from 15:00 to 16:00 today)
        now = datetime.utcnow()
        conflict_start = now.replace(hour=15, minute=0, second=0, microsecond=0)
        conflict_end = now.replace(hour=16, minute=0, second=0, microsecond=0)
        
        conflicts = []
        if (start_time < conflict_end) and (end_time > conflict_start):
            conflicts.append({
                "id": "e_conflict_1",
                "title": "Strategy Sync Meeting",
                "start": conflict_start.isoformat(),
                "end": conflict_end.isoformat(),
                "location": "Zoom Room 4",
                "description": "Weekly business alignment and marketing brainstorming session."
            })
        return conflicts

    async def suggest_slots(self, date_str: str) -> List[Dict[str, str]]:
        # Suggest available times on the requested date
        return [
            {"start": f"{date_str}T10:00:00", "end": f"{date_str}T10:30:00"},
            {"start": f"{date_str}T11:30:00", "end": f"{date_str}T12:00:00"},
            {"start": f"{date_str}T14:00:00", "end": f"{date_str}T14:30:00"},
            {"start": f"{date_str}T16:30:00", "end": f"{date_str}T17:00:00"}
        ]


gmail_service = GmailService()
telegram_service = TelegramService()
sheets_service = GoogleSheetsService()
calendar_service = CalendarService()
