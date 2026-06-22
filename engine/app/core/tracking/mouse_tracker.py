from datetime import datetime
import redis
from typing import Dict, List
import json

class MouseTracker:
    def __init__(self):
        self.redis_client = redis.Redis(
            host='localhost',
            port=6379,
            decode_responses=True
        )
    
    def track_event(self, session_id: str, event_data: Dict):
        """ذخیره رویداد موس"""
        event_data['timestamp'] = datetime.now().isoformat()
        
        # ذخیره در Redis برای دسترسی سریع
        key = f"session:{session_id}:mouse_events"
        self.redis_client.rpush(key, json.dumps(event_data))
        
        # تنظیم TTL
        self.redis_client.expire(key, 3600)  # 1 ساعت
    
    def get_session_data(self, session_id: str) -> Dict:
        """دریافت تمام داده‌های موس یک نشست"""
        key = f"session:{session_id}:mouse_events"
        events = self.redis_client.lrange(key, 0, -1)
        
        if not events:
            return {}
        
        # تحلیل رویدادها
        parsed_events = [json.loads(e) for e in events]
        return self.analyze_mouse_movements(parsed_events)
    
    def analyze_mouse_movements(self, events: List[Dict]) -> Dict:
        """تحلیل حرکات موس"""
        if not events:
            return {}
        
        # محاسبه سرعت
        speeds = self.calculate_speeds(events)
        
        # تشخیص توقف‌ها
        hesitations = self.detect_hesitations(events)
        
        # محاسبه مسافت کل
        total_distance = self.calculate_total_distance(events)
        
        return {
            'event_count': len(events),
            'avg_speed': np.mean(speeds) if speeds else 0,
            'max_speed': np.max(speeds) if speeds else 0,
            'hesitation_count': len(hesitations),
            'total_distance': total_distance,
            'avg_hesitation_duration': np.mean([h['duration'] for h in hesitations]) if hesitations else 0
        }