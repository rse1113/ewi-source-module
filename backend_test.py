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

    def run_all_tests(self):
        """Run all tests"""
        self.log("🚀 Starting Executive Wardrobe API Tests - Image Generation Focus")
        self.log(f"Base URL: {self.base_url}")
        
        try:
            self.test_health_check()
            self.test_auth_flow()
            self.test_wardrobe_generation()
            self.test_pdf_generation()
            self.test_outfit_generation()
            self.test_outfit_image_regeneration()  # NEW: Test image regeneration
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