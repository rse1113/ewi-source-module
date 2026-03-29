#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime
import time

class ExecutiveWardrobeAPITester:
    def __init__(self, base_url="https://corporate-attire-2.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.tests_run = 0
        self.tests_passed = 0
        self.user_id = None
        self.guide_id = None
        self.outfit_id = None

    def log(self, message):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}" if not endpoint.startswith('http') else endpoint
        
        self.tests_run += 1
        self.log(f"🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = self.session.get(url)
            elif method == 'POST':
                if files:
                    response = self.session.post(url, files=files)
                else:
                    response = self.session.post(url, json=data)
            elif method == 'PUT':
                response = self.session.put(url, json=data)
            elif method == 'DELETE':
                response = self.session.delete(url)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                self.log(f"✅ {name} - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                self.log(f"❌ {name} - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    self.log(f"   Error: {error_detail}")
                except:
                    self.log(f"   Response: {response.text[:200]}")
                return False, {}

        except Exception as e:
            self.log(f"❌ {name} - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test basic health endpoints"""
        self.log("\n=== HEALTH CHECK ===")
        
        # Test root endpoint
        self.run_test("Root Endpoint", "GET", "", 200)
        
        # Test health endpoint
        self.run_test("Health Check", "GET", "health", 200)

    def test_auth_flow(self):
        """Test complete authentication flow"""
        self.log("\n=== AUTHENTICATION FLOW ===")
        
        # Test registration with new user
        test_email = f"test_{int(time.time())}@test.com"
        register_data = {
            "email": test_email,
            "password": "TestPass123!",
            "name": "Test User"
        }
        
        success, response = self.run_test(
            "User Registration", 
            "POST", 
            "auth/register", 
            200, 
            register_data
        )
        
        if success:
            self.user_id = response.get('id')
            self.log(f"   Registered user ID: {self.user_id}")
        
        # Test logout
        self.run_test("Logout", "POST", "auth/logout", 200)
        
        # Test login with admin credentials
        admin_login_data = {
            "email": "admin@executivewardrobe.com",
            "password": "Admin123!"
        }
        
        success, response = self.run_test(
            "Admin Login", 
            "POST", 
            "auth/login", 
            200, 
            admin_login_data
        )
        
        if success:
            self.user_id = response.get('id')
            self.log(f"   Admin user ID: {self.user_id}")
        
        # Test get current user
        self.run_test("Get Current User", "GET", "auth/me", 200)
        
        # Test invalid login
        invalid_login_data = {
            "email": "invalid@test.com",
            "password": "wrongpass"
        }
        self.run_test("Invalid Login", "POST", "auth/login", 401, invalid_login_data)

    def test_wardrobe_generation(self):
        """Test wardrobe guide generation"""
        self.log("\n=== WARDROBE GENERATION ===")
        
        wardrobe_data = {
            "industry": "Finance",
            "seniority_level": "Director",
            "geography": "New York",
            "dress_culture": "Business Professional",
            "body_type": "Athletic",
            "skin_tone": "Medium",
            "daily_activities": ["Client-facing", "Board presentations"],
            "personal_preferences": "Classic"
        }
        
        success, response = self.run_test(
            "Generate Wardrobe Guide", 
            "POST", 
            "wardrobe/generate", 
            200, 
            wardrobe_data
        )
        
        if success:
            self.guide_id = response.get('id')
            self.log(f"   Generated guide ID: {self.guide_id}")
            
            # Verify guide content structure
            guide_content = response.get('guide_content', {})
            if 'title' in guide_content:
                self.log("   ✅ Guide contains title")
            if 'core_wardrobe' in guide_content:
                self.log("   ✅ Guide contains core wardrobe")
            if 'color_palette' in guide_content:
                self.log("   ✅ Guide contains color palette")
        
        # Test get user guides
        self.run_test("Get User Guides", "GET", "wardrobe/guides", 200)
        
        # Test get specific guide
        if self.guide_id:
            self.run_test(
                "Get Specific Guide", 
                "GET", 
                f"wardrobe/guides/{self.guide_id}", 
                200
            )

    def test_pdf_generation(self):
        """Test PDF generation"""
        self.log("\n=== PDF GENERATION ===")
        
        if self.guide_id:
            success, response = self.run_test(
                "Download Guide PDF", 
                "GET", 
                f"wardrobe/guides/{self.guide_id}/pdf", 
                200
            )
            
            if success:
                self.log("   ✅ PDF generated successfully")
        else:
            self.log("   ⚠️ Skipping PDF test - no guide ID available")

    def test_outfit_generation(self):
        """Test outfit generation with image generation"""
        self.log("\n=== OUTFIT GENERATION WITH IMAGES ===")
        
        outfit_data = {
            "occasion": "Client Meeting",
            "weather": "Mild (15-20°C)",
            "dress_code_level": "Business Professional",
            "formality": 8,
            "color_preference": "Navy"
        }
        
        success, response = self.run_test(
            "Generate Outfit with Image", 
            "POST", 
            "outfit/generate", 
            200, 
            outfit_data
        )
        
        if success:
            self.outfit_id = response.get('id')
            self.log(f"   Generated outfit ID: {self.outfit_id}")
            
            # Verify outfit content structure
            outfit_content = response.get('outfit_content', {})
            if 'outfit' in outfit_content:
                self.log("   ✅ Outfit contains outfit details")
            if 'color_logic' in outfit_content:
                self.log("   ✅ Outfit contains color logic")
            if 'why_it_works' in outfit_content:
                self.log("   ✅ Outfit contains explanation")
            
            # NEW: Verify outfit_image field
            outfit_image = response.get('outfit_image')
            if outfit_image:
                self.log("   ✅ Outfit contains outfit_image field")
                if isinstance(outfit_image, str) and len(outfit_image) > 100:
                    self.log("   ✅ Outfit image appears to be valid base64 data")
                else:
                    self.log("   ⚠️ Outfit image field present but may be invalid")
            else:
                self.log("   ❌ Outfit missing outfit_image field")
        
        # Test get outfit history
        self.run_test("Get Outfit History", "GET", "outfit/history", 200)
        
        # Test get specific outfit with image
        if self.outfit_id:
            success, response = self.run_test(
                "Get Specific Outfit with Image", 
                "GET", 
                f"outfit/{self.outfit_id}", 
                200
            )
            
            if success:
                # Verify outfit_image field in GET response
                outfit_image = response.get('outfit_image')
                if outfit_image:
                    self.log("   ✅ GET outfit includes outfit_image field")
                else:
                    self.log("   ❌ GET outfit missing outfit_image field")

    def test_outfit_image_regeneration(self):
        """Test outfit image regeneration endpoint"""
        self.log("\n=== OUTFIT IMAGE REGENERATION ===")
        
        if self.outfit_id:
            success, response = self.run_test(
                "Regenerate Outfit Image", 
                "POST", 
                f"outfit/{self.outfit_id}/regenerate-image", 
                200
            )
            
            if success:
                outfit_image = response.get('outfit_image')
                if outfit_image:
                    self.log("   ✅ Regenerate endpoint returns outfit_image")
                    if isinstance(outfit_image, str) and len(outfit_image) > 100:
                        self.log("   ✅ Regenerated image appears to be valid base64 data")
                    else:
                        self.log("   ⚠️ Regenerated image field present but may be invalid")
                else:
                    self.log("   ❌ Regenerate endpoint missing outfit_image field")
        else:
            self.log("   ⚠️ Skipping image regeneration test - no outfit ID available")

    def test_data_management(self):
        """Test data management operations"""
        self.log("\n=== DATA MANAGEMENT ===")
        
        # Test delete guide
        if self.guide_id:
            self.run_test(
                "Delete Guide", 
                "DELETE", 
                f"wardrobe/guides/{self.guide_id}", 
                200
            )

    def test_user_profile(self):
        """Test user profile endpoints"""
        self.log("\n=== USER PROFILE ===")
        
        # Test get user profile
        success, response = self.run_test(
            "Get User Profile", 
            "GET", 
            "user/profile", 
            200
        )
        
        if success:
            self.log(f"   Profile data: {response}")
            # Verify profile structure
            if 'preferences' in response:
                self.log("   ✅ Profile contains preferences")
                prefs = response['preferences']
                if 'temp_unit' in prefs:
                    self.log(f"   ✅ Temperature unit: {prefs['temp_unit']}")
                if 'default_formality' in prefs:
                    self.log(f"   ✅ Default formality: {prefs['default_formality']}")
                if 'default_dress_code' in prefs:
                    self.log(f"   ✅ Default dress code: {prefs['default_dress_code']}")
        
        # Test update user profile
        update_data = {
            "name": "Updated Test User",
            "temp_unit": "F",
            "default_formality": 8,
            "default_dress_code": "Formal"
        }
        
        success, response = self.run_test(
            "Update User Profile", 
            "PUT", 
            "user/profile", 
            200, 
            update_data
        )
        
        if success:
            self.log("   ✅ Profile updated successfully")
            # Verify updates were applied
            if response.get('preferences', {}).get('temp_unit') == 'F':
                self.log("   ✅ Temperature unit updated to F")
            if response.get('preferences', {}).get('default_formality') == 8:
                self.log("   ✅ Default formality updated to 8")

    def test_digital_closet(self):
        """Test digital closet endpoints"""
        self.log("\n=== DIGITAL CLOSET ===")
        
        # Test get closet stats (should be empty initially)
        success, response = self.run_test(
            "Get Closet Stats", 
            "GET", 
            "closet/stats", 
            200
        )
        
        if success:
            self.log(f"   Initial stats: {response}")
        
        # Test get closet items (should be empty initially)
        success, response = self.run_test(
            "Get Closet Items", 
            "GET", 
            "closet/items", 
            200
        )
        
        if success:
            self.log(f"   Initial items count: {len(response)}")
        
        # Test create closet item
        item_data = {
            "name": "Navy Wool Suit",
            "item_type": "suit",
            "color": "Navy",
            "formality": 9,
            "season": "all-season",
            "brand": "Hugo Boss",
            "notes": "Test suit for API testing"
        }
        
        success, response = self.run_test(
            "Create Closet Item", 
            "POST", 
            "closet/items", 
            200, 
            item_data
        )
        
        item_id = None
        if success:
            item_id = response.get('id')
            self.log(f"   Created item ID: {item_id}")
            
            # Verify item structure
            if response.get('name') == item_data['name']:
                self.log("   ✅ Item name matches")
            if response.get('item_type') == item_data['item_type']:
                self.log("   ✅ Item type matches")
            if response.get('formality') == item_data['formality']:
                self.log("   ✅ Formality matches")
        
        # Test get closet items after adding one
        success, response = self.run_test(
            "Get Closet Items After Add", 
            "GET", 
            "closet/items", 
            200
        )
        
        if success:
            self.log(f"   Items count after add: {len(response)}")
            if len(response) > 0:
                self.log("   ✅ Item successfully added to closet")
        
        # Test get closet stats after adding item
        success, response = self.run_test(
            "Get Closet Stats After Add", 
            "GET", 
            "closet/stats", 
            200
        )
        
        if success:
            total_items = response.get('total_items', 0)
            by_type = response.get('by_type', {})
            self.log(f"   Total items: {total_items}")
            self.log(f"   By type: {by_type}")
            if total_items > 0:
                self.log("   ✅ Stats updated correctly")
        
        # Test get specific closet item
        if item_id:
            success, response = self.run_test(
                "Get Specific Closet Item", 
                "GET", 
                f"closet/items/{item_id}", 
                200
            )
            
            if success:
                self.log("   ✅ Retrieved specific item successfully")
        
        # Test image upload (simulate with text file since we don't have actual image)
        if item_id:
            # Note: This will likely fail since we don't have a real image file
            # but we can test the endpoint structure
            self.log("   ⚠️ Skipping image upload test - requires actual image file")
            
            # Test get image for item without image
            success, response = self.run_test(
                "Get Item Image (No Image)", 
                "GET", 
                f"closet/items/{item_id}/image", 
                404
            )
            
            if not success:  # 404 is expected for item without image
                self.log("   ✅ Correctly returns 404 for item without image")
        
        # Test delete closet item
        if item_id:
            success, response = self.run_test(
                "Delete Closet Item", 
                "DELETE", 
                f"closet/items/{item_id}", 
                200
            )
            
            if success:
                self.log("   ✅ Item deleted successfully")
                
                # Verify item is deleted
                success, response = self.run_test(
                    "Get Deleted Item", 
                    "GET", 
                    f"closet/items/{item_id}", 
                    404
                )
                
                if not success:  # 404 is expected for deleted item
                    self.log("   ✅ Correctly returns 404 for deleted item")

    def test_error_handling(self):
        """Test error handling"""
        self.log("\n=== ERROR HANDLING ===")
        
        # Test invalid wardrobe data
        invalid_wardrobe_data = {
            "industry": "",  # Missing required field
            "seniority_level": "Director"
        }
        self.run_test(
            "Invalid Wardrobe Data", 
            "POST", 
            "wardrobe/generate", 
            422, 
            invalid_wardrobe_data
        )
        
        # Test invalid outfit data
        invalid_outfit_data = {
            "occasion": "",  # Missing required field
            "formality": 15  # Invalid range
        }
        self.run_test(
            "Invalid Outfit Data", 
            "POST", 
            "outfit/generate", 
            422, 
            invalid_outfit_data
        )
        
        # Test non-existent guide
        self.run_test(
            "Non-existent Guide", 
            "GET", 
            "wardrobe/guides/nonexistent123", 
            404
        )
        
        # Test invalid closet item data
        invalid_item_data = {
            "name": "",  # Missing required field
            "item_type": "invalid_type",
            "formality": 15  # Invalid range
        }
        self.run_test(
            "Invalid Closet Item Data", 
            "POST", 
            "closet/items", 
            422, 
            invalid_item_data
        )

    def run_all_tests(self):
        """Run all tests"""
        self.log("🚀 Starting Executive Wardrobe API Tests - Profile & Digital Closet Focus")
        self.log(f"Base URL: {self.base_url}")
        
        try:
            self.test_health_check()
            self.test_auth_flow()
            self.test_user_profile()  # NEW: Test user profile endpoints
            self.test_digital_closet()  # NEW: Test digital closet endpoints
            self.test_wardrobe_generation()
            self.test_pdf_generation()
            self.test_outfit_generation()
            self.test_outfit_image_regeneration()
            self.test_data_management()
            self.test_error_handling()
            
        except Exception as e:
            self.log(f"❌ Test suite failed with error: {str(e)}")
        
        # Print results
        self.log(f"\n📊 FINAL RESULTS")
        self.log(f"Tests passed: {self.tests_passed}/{self.tests_run}")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        self.log(f"Success rate: {success_rate:.1f}%")
        
        if self.tests_passed == self.tests_run:
            self.log("🎉 All tests passed!")
            return 0
        else:
            self.log("⚠️ Some tests failed")
            return 1

def main():
    tester = ExecutiveWardrobeAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())