"""
Test suite for Subscription Tier Features
Tests: GET /api/subscriptions/packages, GET /api/subscriptions/current, POST /api/subscriptions/checkout
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://corporate-attire-2.preview.emergentagent.com')

# Test credentials from test_credentials.md
ADMIN_EMAIL = "admin@executivewardrobe.com"
ADMIN_PASSWORD = "Admin123!"


class TestSubscriptionPackages:
    """Test GET /api/subscriptions/packages - Public endpoint"""
    
    def test_packages_returns_4_packages(self):
        """Verify packages endpoint returns exactly 4 packages"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/packages")
        assert response.status_code == 200
        
        data = response.json()
        assert len(data) == 4, f"Expected 4 packages, got {len(data)}"
        
        expected_packages = ["individual_monthly", "individual_annual", "corporate_monthly", "corporate_annual"]
        for pkg_id in expected_packages:
            assert pkg_id in data, f"Missing package: {pkg_id}"
    
    def test_individual_monthly_price(self):
        """Verify Individual Monthly is $19.99"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/packages")
        assert response.status_code == 200
        
        data = response.json()
        pkg = data.get("individual_monthly")
        assert pkg is not None
        assert pkg["amount"] == 19.99
        assert pkg["tier"] == "individual"
        assert pkg["billing"] == "monthly"
        assert pkg["display_price"] == "$19.99/mo"
    
    def test_individual_annual_price(self):
        """Verify Individual Annual is $199.99"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/packages")
        assert response.status_code == 200
        
        data = response.json()
        pkg = data.get("individual_annual")
        assert pkg is not None
        assert pkg["amount"] == 199.99
        assert pkg["tier"] == "individual"
        assert pkg["billing"] == "annual"
        assert pkg["display_price"] == "$199.99/yr"
    
    def test_corporate_monthly_price(self):
        """Verify Corporate Monthly is $49.99"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/packages")
        assert response.status_code == 200
        
        data = response.json()
        pkg = data.get("corporate_monthly")
        assert pkg is not None
        assert pkg["amount"] == 49.99
        assert pkg["tier"] == "corporate"
        assert pkg["billing"] == "monthly"
        assert pkg["display_price"] == "$49.99/mo"
    
    def test_corporate_annual_price(self):
        """Verify Corporate Annual is $499.99"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/packages")
        assert response.status_code == 200
        
        data = response.json()
        pkg = data.get("corporate_annual")
        assert pkg is not None
        assert pkg["amount"] == 499.99
        assert pkg["tier"] == "corporate"
        assert pkg["billing"] == "annual"
        assert pkg["display_price"] == "$499.99/yr"
    
    def test_all_packages_have_required_fields(self):
        """Verify all packages have required fields"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/packages")
        assert response.status_code == 200
        
        data = response.json()
        required_fields = ["id", "name", "tier", "billing", "amount", "currency", "display_price"]
        
        for pkg_id, pkg in data.items():
            for field in required_fields:
                assert field in pkg, f"Package {pkg_id} missing field: {field}"
            assert pkg["currency"] == "usd", f"Package {pkg_id} has wrong currency"


class TestSubscriptionCurrent:
    """Test GET /api/subscriptions/current - Requires authentication"""
    
    @pytest.fixture
    def auth_session(self):
        """Login and return authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip(f"Login failed: {response.status_code} - {response.text}")
        return session
    
    def test_current_subscription_requires_auth(self):
        """Verify endpoint requires authentication"""
        response = requests.get(f"{BASE_URL}/api/subscriptions/current")
        assert response.status_code == 401
    
    def test_current_subscription_returns_free_tier(self, auth_session):
        """Verify admin user is on free tier by default"""
        response = auth_session.get(f"{BASE_URL}/api/subscriptions/current")
        assert response.status_code == 200
        
        data = response.json()
        assert "tier" in data
        assert data["tier"] == "free", f"Expected free tier, got {data['tier']}"
        assert "features" in data
        assert "quick_outfit" in data["features"], "Free tier should have quick_outfit feature"
    
    def test_current_subscription_has_features_list(self, auth_session):
        """Verify subscription response includes features list"""
        response = auth_session.get(f"{BASE_URL}/api/subscriptions/current")
        assert response.status_code == 200
        
        data = response.json()
        assert "features" in data
        assert isinstance(data["features"], list)
        # Free tier should only have quick_outfit
        if data["tier"] == "free":
            assert data["features"] == ["quick_outfit"]


class TestSubscriptionCheckout:
    """Test POST /api/subscriptions/checkout - Requires authentication"""
    
    @pytest.fixture
    def auth_session(self):
        """Login and return authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code != 200:
            pytest.skip(f"Login failed: {response.status_code} - {response.text}")
        return session
    
    def test_checkout_requires_auth(self):
        """Verify checkout endpoint requires authentication"""
        response = requests.post(f"{BASE_URL}/api/subscriptions/checkout", json={
            "package_id": "individual_monthly",
            "origin_url": "https://example.com"
        })
        assert response.status_code == 401
    
    def test_checkout_rejects_invalid_package(self, auth_session):
        """Verify checkout rejects invalid package_id"""
        response = auth_session.post(f"{BASE_URL}/api/subscriptions/checkout", json={
            "package_id": "invalid_package_xyz",
            "origin_url": "https://example.com"
        })
        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        assert "Invalid package" in data["detail"]
    
    def test_checkout_creates_session_individual_monthly(self, auth_session):
        """Verify checkout creates Stripe session for individual_monthly"""
        response = auth_session.post(f"{BASE_URL}/api/subscriptions/checkout", json={
            "package_id": "individual_monthly",
            "origin_url": "https://corporate-attire-2.preview.emergentagent.com"
        })
        assert response.status_code == 200
        
        data = response.json()
        assert "url" in data, "Response should contain checkout URL"
        assert "session_id" in data, "Response should contain session_id"
        assert data["url"].startswith("https://checkout.stripe.com"), f"URL should be Stripe checkout: {data['url']}"
    
    def test_checkout_creates_session_individual_annual(self, auth_session):
        """Verify checkout creates Stripe session for individual_annual"""
        response = auth_session.post(f"{BASE_URL}/api/subscriptions/checkout", json={
            "package_id": "individual_annual",
            "origin_url": "https://corporate-attire-2.preview.emergentagent.com"
        })
        assert response.status_code == 200
        
        data = response.json()
        assert "url" in data
        assert data["url"].startswith("https://checkout.stripe.com")
    
    def test_checkout_creates_session_corporate_monthly(self, auth_session):
        """Verify checkout creates Stripe session for corporate_monthly"""
        response = auth_session.post(f"{BASE_URL}/api/subscriptions/checkout", json={
            "package_id": "corporate_monthly",
            "origin_url": "https://corporate-attire-2.preview.emergentagent.com"
        })
        assert response.status_code == 200
        
        data = response.json()
        assert "url" in data
        assert data["url"].startswith("https://checkout.stripe.com")
    
    def test_checkout_creates_session_corporate_annual(self, auth_session):
        """Verify checkout creates Stripe session for corporate_annual"""
        response = auth_session.post(f"{BASE_URL}/api/subscriptions/checkout", json={
            "package_id": "corporate_annual",
            "origin_url": "https://corporate-attire-2.preview.emergentagent.com"
        })
        assert response.status_code == 200
        
        data = response.json()
        assert "url" in data
        assert data["url"].startswith("https://checkout.stripe.com")


class TestAuthEndpoints:
    """Verify auth endpoints are working for subscription tests"""
    
    def test_login_success(self):
        """Verify login works with admin credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        
        data = response.json()
        assert "id" in data
        assert "email" in data
        assert data["email"] == ADMIN_EMAIL
        assert "subscription_tier" in data
    
    def test_login_returns_subscription_tier(self):
        """Verify login response includes subscription_tier"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        
        data = response.json()
        assert "subscription_tier" in data
        assert data["subscription_tier"] in ["free", "individual", "corporate"]


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
