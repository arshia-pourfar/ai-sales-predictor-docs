from typing import Dict, List
from collections import defaultdict
import numpy as np
from datetime import datetime

class BehaviorService:
    def __init__(self):
        self.sessions = defaultdict(list)
        self.search_history = defaultdict(list)
    
    async def track_mouse(self, session_id: str, event_data: Dict) -> Dict:
        """ردیابی و تحلیل حرکات موس"""
        # ذخیره رویداد
        self.sessions[session_id].append({
            **event_data,
            'timestamp': datetime.now().isoformat()
        })
        
        # تحلیل در لحظه
        analysis = await self.analyze_session(session_id)
        return analysis
    
    async def analyze_session(self, session_id: str) -> Dict:
        """تحلیل کامل نشست کاربر"""
        events = self.sessions.get(session_id, [])
        
        if not events:
            return {
                "intent": "unknown",
                "confidence": 0,
                "recommendation": "نمایش محصولات محبوب"
            }
        
        # تحلیل الگوهای موس
        hesitations = sum(1 for e in events if e.get('type') == 'hover')
        product_views = sum(1 for e in events if 'product' in str(e.get('target', '')).lower())
        price_checks = sum(1 for e in events if 'price' in str(e.get('target', '')).lower())
        
        # محاسبه امتیاز خرید
        purchase_signals = product_views * 2 + price_checks * 3
        hesitation_penalty = hesitations * 0.5
        
        intent_score = (purchase_signals - hesitation_penalty) / max(len(events), 1)
        intent_score = max(0, min(intent_score, 1))  # normalizing
        
        # تشخیص نوع کاربر
        if intent_score > 0.7:
            intent = "خرید قطعی 💰"
            recommendation = "نمایش تخفیف ویژه"
        elif intent_score > 0.4:
            intent = "در حال بررسی 🤔"
            recommendation = "نمایش محصولات مشابه"
        elif intent_score > 0.2:
            intent = "مرور عادی 👀"
            recommendation = "نمایش پرطرفدارها"
        else:
            intent = "بازدید گذری 🚶"
            recommendation = "نمایش تخفیف‌های شگفت‌انگیز"
        
        return {
            "session_id": session_id,
            "intent": intent,
            "confidence": round(intent_score, 2),
            "recommendation": recommendation,
            "signals": {
                "product_views": product_views,
                "price_checks": price_checks,
                "hesitations": hesitations
            },
            "behavior_pattern": self.detect_pattern(events)
        }
    
    def detect_pattern(self, events: List[Dict]) -> str:
        """تشخیص الگوی رفتاری"""
        if len(events) < 5:
            return "ناشناخته"
        
        # بررسی الگوهای رایج
        has_comparison = any('compare' in str(e).lower() for e in events)
        has_search = any('search' in str(e).lower() for e in events)
        
        if has_comparison and has_search:
            return "مقایسه‌گر حرفه‌ای"
        elif has_search:
            return "جویای تخفیف"
        else:
            return "مرورگر عادی"
    
    async def track_search(self, session_id: str, query: str) -> Dict:
        """ردیابی جستجوها"""
        self.search_history[session_id].append({
            'query': query,
            'timestamp': datetime.now().isoformat()
        })
        
        # تحلیل الگوی جستجو
        recent_queries = self.search_history[session_id][-5:]
        
        return {
            "session_id": session_id,
            "current_query": query,
            "search_count": len(self.search_history[session_id]),
            "related_interests": self.find_related_interests(recent_queries),
            "suggested_products": self.suggest_products(query)
        }
    
    def find_related_interests(self, queries: List[Dict]) -> List[str]:
        """پیدا کردن علایق مرتبط"""
        # منطق ساده برای دمو
        keywords = {
            "گیمینگ": ["ماوس", "کیبورد", "هدفون"],
            "اداری": ["لپ‌تاپ", "پرینتر", "میز"],
            "موبایل": ["گوشی", "کیس", "شارژر"]
        }
        
        interests = set()
        for q in queries:
            for category, items in keywords.items():
                if any(item in q['query'] for item in items):
                    interests.add(category)
        
        return list(interests) if interests else ["عمومی"]
    
    def suggest_products(self, query: str) -> List[str]:
        """پیشنهاد محصولات بر اساس جستجو"""
        suggestions = {
            "گوشی": ["گوشی سامسونگ A54", "گوشی شیائومی Note 12", "آیفون 13"],
            "لپ‌تاپ": ["لپ‌تاپ ایسوس", "مک‌بوک ایر", "لپ‌تاپ لنوو"],
            "هدفون": ["هدفون بی‌سیم سونی", "ایرپادز پرو", "هدفون گیمینگ"],
        }
        
        for key, products in suggestions.items():
            if key in query:
                return products
        
        return ["محصول ویژه ۱", "محصول ویژه ۲", "محصول پرطرفدار"]