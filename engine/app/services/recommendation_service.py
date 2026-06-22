import numpy as np
from typing import Dict, List
from datetime import datetime

class RecommendationService:
    def __init__(self):
        self.products_db = {
            "electronics": [
                {"name": "هدفون بی‌سیم", "price": 300000, "margin": 0.35, "stock": 50},
                {"name": "ماوس گیمینگ", "price": 150000, "margin": 0.40, "stock": 120},
                {"name": "کیبورد مکانیکال", "price": 300000, "margin": 0.30, "stock": 80},
                {"name": "مانیتور 24 اینچ", "price": 1000000, "margin": 0.25, "stock": 25},
            ],
            "accessories": [
                {"name": "کیف لپ‌تاپ", "price": 250000, "margin": 0.45, "stock": 200},
                {"name": "پد موس", "price": 80000, "margin": 0.50, "stock": 300},
                {"name": "پایه مانیتور", "price": 450000, "margin": 0.35, "stock": 40},
            ],
            "mobile": [
                {"name": "گوشی شیائومی", "price": 8500000, "margin": 0.15, "stock": 30},
                {"name": "قاب گوشی", "price": 50000, "margin": 0.60, "stock": 500},
                {"name": "شارژر فست", "price": 200000, "margin": 0.40, "stock": 150},
            ]
        }
    
    async def get_personalized_recommendations(
        self, 
        user_behavior: Dict,
        limit: int = 3
    ) -> Dict:
        """
        پیشنهاد شخصی‌سازی شده بر اساس رفتار کاربر
        """
        # تحلیل رفتار
        intent = user_behavior.get('intent', 'browsing')
        clicked_category = self.extract_category(user_behavior)
        
        # انتخاب محصولات
        if intent == 'high_purchase_intent':
            # پیشنهاد محصولات با حاشیه سود بالا
            recommendations = self.get_high_margin_products(clicked_category, limit)
            discount = None
        elif intent == 'hesitant':
            # پیشنهاد با تخفیف
            recommendations = self.get_discounted_suggestions(clicked_category, limit)
            discount = 15
        else:
            # محصولات محبوب
            recommendations = self.get_popular_products(limit)
            discount = None
        
        return {
            "user_intent": intent,
            "recommendations": recommendations,
            "discount_percent": discount,
            "message": self.get_personalized_message(intent, discount)
        }
    
    def extract_category(self, behavior: Dict) -> str:
        """تشخیص دسته مورد علاقه کاربر"""
        target = str(behavior.get('target', '')).lower()
        
        if any(word in target for word in ['headphone', 'mouse', 'keyboard', 'monitor']):
            return 'electronics'
        elif any(word in target for word in ['bag', 'pad', 'stand']):
            return 'accessories'
        else:
            return 'mobile'
    
    def get_high_margin_products(self, category: str, limit: int) -> List[Dict]:
        """محصولات با حاشیه سود بالا"""
        products = self.products_db.get(category, [])
        return sorted(products, key=lambda x: x['margin'], reverse=True)[:limit]
    
    def get_discounted_suggestions(self, category: str, limit: int) -> List[Dict]:
        """پیشنهاد با تخفیف"""
        products = self.products_db.get(category, [])
        for p in products:
            p['original_price'] = p['price']
            p['price'] = int(p['price'] * 0.85)  # 15% تخفیف
        return products[:limit]
    
    def get_popular_products(self, limit: int) -> List[Dict]:
        """محصولات محبوب در همه دسته‌ها"""
        all_products = []
        for category_products in self.products_db.values():
            all_products.extend(category_products)
        return sorted(all_products, key=lambda x: x['stock'], reverse=True)[:limit]
    
    def get_personalized_message(self, intent: str, discount: int = None) -> str:
        """پیام شخصی‌سازی شده"""
        messages = {
            'high_purchase_intent': '🔥 محصولات ویژه با بهترین کیفیت برای شما',
            'hesitant': f'🎁 {discount}٪ تخفیف ویژه برای شما فعال شد!',
            'browsing': '👀 محبوب‌ترین محصولات فروشگاه'
        }
        return messages.get(intent, '✨ پیشنهادهای ویژه ما')

    async def get_bundle_suggestions(self, product_name: str) -> Dict:
        """پیشنهاد خرید ترکیبی (Cross-sell)"""
        bundles = {
            "هدفون بی‌سیم": [
                {"name": "پد موس", "reason": "تخفیف combo 10%"},
                {"name": "کیف لپ‌تاپ", "reason": "حمل راحت‌تر"}
            ],
            "مانیتور 24 اینچ": [
                {"name": "پایه مانیتور", "reason": "ارگونومی بهتر"},
                {"name": "ماوس گیمینگ", "reason": "ست گیمینگ کامل"}
            ],
            "کیبورد مکانیکال": [
                {"name": "پد موس", "reason": "ست کامل"},
                {"name": "ماوس گیمینگ", "reason": "تجربه گیمینگ"}
            ]
        }
        
        suggestions = bundles.get(product_name, [
            {"name": "شارژر فست", "reason": "پرفروش هفته"},
            {"name": "قاب گوشی", "reason": "محافظت بیشتر"}
        ])
        
        return {
            "main_product": product_name,
            "bundle_suggestions": suggestions,
            "total_savings": "۱۵٪"
        }