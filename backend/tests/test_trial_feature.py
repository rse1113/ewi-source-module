"""
Test suite for 7-day free trial feature
Tests: Registration with trial, trial subscription status, trial user access to features
"""
import pytest
import requests
import os
import uuid
from datetime import datetime

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestTrialRegistration:
    """Test that new user registration creates trial subscription"""
    
    def test_register_creates_trial_subscription(self):
        """POST /api/auth/register should create user with trial subscription"""
        unique_email = f"test_trial_{uuid.uuid4().hex[:8]}@test.com"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "Trial Test User"
        })
        
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        
        # Verify user created with individual tier (trial)
        assert data.get("subscription_tier") == "individual", f"Expected individual tier, got {data.get('subscription_tier')}"
        assert data.get("email") == unique_email
        assert data.get("name") == "Trial Test User"
        print(f"✓ Registration creates user with individual tier (trial)")
        
        # Store cookies for subsequent tests
        return response.cookies
    
    def test_register_duplicate_email_fails(self):
        """POST /api/auth/register should fail for duplicate email"""
        # First registration
        unique_email = f"test_dup_{uuid.uuid4().hex[:8]}@test.com"
        response1 = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "First User"
        })
        assert response1.status_code == 200
        
        # Second registration with same email
        response2 = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "Second User"
        })
        assert response2.status_code == 400, f"Expected 400 for duplicate email, got {response2.status_code}"
        print(f"✓ Duplicate email registration correctly rejected")


class TestTrialSubscriptionStatus:
    """Test GET /api/subscriptions/current for trial users"""
    
    @pytest.fixture
    def trial_user_session(self):
        """Create a new trial user and return session"""
        unique_email = f"test_sub_{uuid.uuid4().hex[:8]}@test.com"
        session = requests.Session()
        
        response = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "Subscription Test User"
        })
        assert response.status_code == 200, f"Registration failed: {response.text}"
        return session
    
    def test_trial_user_subscription_current(self, trial_user_session):
        """GET /api/subscriptions/current for trial user should return is_trial=true"""
        response = trial_user_session.get(f"{BASE_URL}/api/subscriptions/current")
        
        assert response.status_code == 200, f"Failed to get subscription: {response.text}"
        data = response.json()
        
        # Verify trial status
        assert data.get("tier") == "individual", f"Expected individual tier, got {data.get('tier')}"
        assert data.get("is_trial") == True, f"Expected is_trial=True, got {data.get('is_trial')}"
        assert data.get("status") == "trial", f"Expected status=trial, got {data.get('status')}"
        
        # Verify trial_days_remaining > 0 (should be 6 or 7 days)
        trial_days = data.get("trial_days_remaining", 0)
        assert trial_days > 0, f"Expected trial_days_remaining > 0, got {trial_days}"
        assert trial_days <= 7, f"Expected trial_days_remaining <= 7, got {trial_days}"
        
        print(f"✓ Trial user subscription: tier={data['tier']}, is_trial={data['is_trial']}, days_remaining={trial_days}")
        
        # Verify features include individual tier features
        features = data.get("features", [])
        expected_features = ["quick_outfit", "wardrobe_generator", "outfit_engine", "digital_closet", "pdf_export", "outfit_images"]
        for feature in expected_features:
            assert feature in features, f"Expected feature '{feature}' in trial user features"
        print(f"✓ Trial user has access to all Individual tier features: {features}")
    
    def test_trial_user_has_expires_at(self, trial_user_session):
        """Trial subscription should have expires_at date"""
        response = trial_user_session.get(f"{BASE_URL}/api/subscriptions/current")
        
        assert response.status_code == 200
        data = response.json()
        
        assert data.get("expires_at") is not None, "Trial subscription should have expires_at"
        print(f"✓ Trial subscription has expires_at: {data.get('expires_at')}")


class TestAdminUserNoTrial:
    """Test that existing admin user does NOT have trial (free tier)"""
    
    @pytest.fixture
    def admin_session(self):
        """Login as admin user"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@executivewardrobe.com",
            "password": "Admin123!"
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        return session
    
    def test_admin_is_free_tier(self, admin_session):
        """Admin user should be on free tier (no trial)"""
        response = admin_session.get(f"{BASE_URL}/api/subscriptions/current")
        
        assert response.status_code == 200, f"Failed to get admin subscription: {response.text}"
        data = response.json()
        
        assert data.get("tier") == "free", f"Expected admin to be free tier, got {data.get('tier')}"
        assert data.get("is_trial") == False, f"Expected admin is_trial=False, got {data.get('is_trial')}"
        
        print(f"✓ Admin user is on free tier with is_trial=False")
    
    def test_admin_has_limited_features(self, admin_session):
        """Admin user (free tier) should only have quick_outfit feature"""
        response = admin_session.get(f"{BASE_URL}/api/subscriptions/current")
        
        assert response.status_code == 200
        data = response.json()
        
        features = data.get("features", [])
        assert "quick_outfit" in features, "Free tier should have quick_outfit"
        assert "wardrobe_generator" not in features, "Free tier should NOT have wardrobe_generator"
        assert "digital_closet" not in features, "Free tier should NOT have digital_closet"
        
        print(f"✓ Admin (free tier) has limited features: {features}")


class TestTrialUserProfile:
    """Test user profile endpoint for trial users"""
    
    @pytest.fixture
    def trial_user_session(self):
        """Create a new trial user and return session"""
        unique_email = f"test_profile_{uuid.uuid4().hex[:8]}@test.com"
        session = requests.Session()
        
        response = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "Profile Test User"
        })
        assert response.status_code == 200
        return session
    
    def test_trial_user_profile_shows_trial_status(self, trial_user_session):
        """GET /api/user/profile should show trial subscription details"""
        response = trial_user_session.get(f"{BASE_URL}/api/user/profile")
        
        assert response.status_code == 200, f"Failed to get profile: {response.text}"
        data = response.json()
        
        # Verify subscription info in profile
        assert data.get("subscription_tier") == "individual", f"Expected individual tier in profile"
        
        subscription = data.get("subscription", {})
        assert subscription.get("status") == "trial", f"Expected subscription status=trial"
        assert subscription.get("tier") == "individual", f"Expected subscription tier=individual"
        assert subscription.get("expires_at") is not None, "Trial should have expires_at"
        
        print(f"✓ Profile shows trial subscription: tier={subscription.get('tier')}, status={subscription.get('status')}")


class TestTrialUserLogin:
    """Test login for trial users"""
    
    def test_login_returns_subscription_tier(self):
        """POST /api/auth/login should return subscription_tier for trial user"""
        # First create a trial user
        unique_email = f"test_login_{uuid.uuid4().hex[:8]}@test.com"
        password = "Test123!"
        
        reg_response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": password,
            "name": "Login Test User"
        })
        assert reg_response.status_code == 200
        
        # Now login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": unique_email,
            "password": password
        })
        
        assert login_response.status_code == 200, f"Login failed: {login_response.text}"
        data = login_response.json()
        
        assert data.get("subscription_tier") == "individual", f"Expected individual tier on login, got {data.get('subscription_tier')}"
        print(f"✓ Login returns subscription_tier=individual for trial user")


class TestAuthMe:
    """Test GET /api/auth/me for trial users"""
    
    @pytest.fixture
    def trial_user_session(self):
        """Create a new trial user and return session"""
        unique_email = f"test_me_{uuid.uuid4().hex[:8]}@test.com"
        session = requests.Session()
        
        response = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "Me Test User"
        })
        assert response.status_code == 200
        return session
    
    def test_auth_me_returns_subscription_tier(self, trial_user_session):
        """GET /api/auth/me should return subscription_tier for trial user"""
        response = trial_user_session.get(f"{BASE_URL}/api/auth/me")
        
        assert response.status_code == 200, f"Failed to get /auth/me: {response.text}"
        data = response.json()
        
        assert data.get("subscription_tier") == "individual", f"Expected individual tier, got {data.get('subscription_tier')}"
        print(f"✓ /auth/me returns subscription_tier=individual for trial user")


class TestTrialUserFeatureAccess:
    """Test that trial users can access Individual tier features"""
    
    @pytest.fixture
    def trial_user_session(self):
        """Create a new trial user and return session"""
        unique_email = f"test_access_{uuid.uuid4().hex[:8]}@test.com"
        session = requests.Session()
        
        response = session.post(f"{BASE_URL}/api/auth/register", json={
            "email": unique_email,
            "password": "Test123!",
            "name": "Access Test User"
        })
        assert response.status_code == 200
        return session
    
    def test_trial_user_can_access_closet(self, trial_user_session):
        """Trial user should be able to access digital closet endpoints"""
        # Get closet items (should return empty list, not 403)
        response = trial_user_session.get(f"{BASE_URL}/api/closet/items")
        
        assert response.status_code == 200, f"Trial user should access closet, got {response.status_code}: {response.text}"
        print(f"✓ Trial user can access /api/closet/items")
    
    def test_trial_user_can_access_wardrobe_guides(self, trial_user_session):
        """Trial user should be able to access wardrobe guides endpoints"""
        response = trial_user_session.get(f"{BASE_URL}/api/wardrobe/guides")
        
        assert response.status_code == 200, f"Trial user should access wardrobe guides, got {response.status_code}"
        print(f"✓ Trial user can access /api/wardrobe/guides")
    
    def test_trial_user_can_access_outfit_history(self, trial_user_session):
        """Trial user should be able to access outfit history"""
        response = trial_user_session.get(f"{BASE_URL}/api/outfit/history")
        
        assert response.status_code == 200, f"Trial user should access outfit history, got {response.status_code}"
        print(f"✓ Trial user can access /api/outfit/history")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
