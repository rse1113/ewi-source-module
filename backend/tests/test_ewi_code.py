"""
EWI Code Backend API Tests
Tests for The EWI Code™ — Corporate Appearance Doctrine Engine
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://corporate-attire-2.preview.emergentagent.com').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@executivewardrobe.com"
ADMIN_PASSWORD = "Admin123!"


@pytest.fixture(scope="module")
def auth_token():
    """Get authentication token for admin user"""
    response = requests.post(f"{BASE_URL}/api/auth/login", json={
        "email": ADMIN_EMAIL,
        "password": ADMIN_PASSWORD
    })
    assert response.status_code == 200, f"Login failed: {response.text}"
    return response.json().get("access_token")


@pytest.fixture(scope="module")
def auth_headers(auth_token):
    """Get headers with auth token"""
    return {"Authorization": f"Bearer {auth_token}"}


class TestEwiCodeTiers:
    """Tests for /api/ewi-code/tiers endpoint (public)"""
    
    def test_get_tiers_returns_three_tiers(self):
        """GET /api/ewi-code/tiers returns 3 tiers"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/tiers")
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 3
        assert "core" in data
        assert "executive" in data
        assert "institutional" in data
    
    def test_core_tier_price_6500(self):
        """Core tier has price $6,500"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/tiers")
        data = response.json()
        assert data["core"]["price"] == 6500
        assert data["core"]["display_price"] == "$6,500"
        assert data["core"]["max_revisions"] == 2
    
    def test_executive_tier_price_9500(self):
        """Executive tier has price $9,500"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/tiers")
        data = response.json()
        assert data["executive"]["price"] == 9500
        assert data["executive"]["display_price"] == "$9,500"
        assert data["executive"]["max_revisions"] == 3
    
    def test_institutional_tier_price_14500(self):
        """Institutional tier has price $14,500"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/tiers")
        data = response.json()
        assert data["institutional"]["price"] == 14500
        assert data["institutional"]["display_price"] == "$14,500"
        assert data["institutional"]["max_revisions"] == 5
    
    def test_tiers_have_features_list(self):
        """All tiers have features list"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/tiers")
        data = response.json()
        for tier_key in ["core", "executive", "institutional"]:
            assert "features" in data[tier_key]
            assert isinstance(data[tier_key]["features"], list)
            assert len(data[tier_key]["features"]) > 0


class TestEwiCodeAccess:
    """Tests for /api/ewi-code/access endpoint"""
    
    def test_access_requires_auth(self):
        """GET /api/ewi-code/access requires authentication"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/access")
        assert response.status_code == 401
    
    def test_admin_has_access(self, auth_headers):
        """Admin user has EWI Code access (test purchase exists)"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/access", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["has_access"] == True
        assert data["tier"] == "executive"
        assert "tier_name" in data
        assert "max_revisions" in data
        assert "purchase_id" in data
    
    def test_access_returns_tier_details(self, auth_headers):
        """Access endpoint returns tier configuration details"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/access", headers=auth_headers)
        data = response.json()
        assert data["role_depth"] == "expanded"
        assert "pdf" in data["export_formats"]
        assert data["max_departments"] == 3


class TestEwiCodeGuides:
    """Tests for /api/ewi-code/guides endpoints"""
    
    def test_guides_requires_auth(self):
        """GET /api/ewi-code/guides requires authentication"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides")
        assert response.status_code == 401
    
    def test_list_guides(self, auth_headers):
        """GET /api/ewi-code/guides returns list of guides"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # Admin has test guides
        assert len(data) >= 2
    
    def test_guide_has_required_fields(self, auth_headers):
        """Guide list items have required fields"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        data = response.json()
        guide = data[0]
        assert "id" in guide
        assert "company_name" in guide
        assert "tier" in guide
        assert "revision_number" in guide
        assert "max_revisions" in guide
        assert "status" in guide
        assert "created_at" in guide
    
    def test_get_single_guide(self, auth_headers):
        """GET /api/ewi-code/guides/{id} returns guide with content"""
        # First get list to get an ID
        list_response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        guides = list_response.json()
        guide_id = guides[0]["id"]
        
        # Get single guide
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides/{guide_id}", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == guide_id
        assert "guide_content" in data
        assert "input_data" in data
    
    def test_guide_content_structure(self, auth_headers):
        """Guide content has expected structure"""
        list_response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        guides = list_response.json()
        guide_id = guides[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides/{guide_id}", headers=auth_headers)
        content = response.json().get("guide_content", {})
        
        # Check for key sections
        assert "title" in content
        assert "introduction" in content or "approved_attire" in content
    
    def test_get_nonexistent_guide_404(self, auth_headers):
        """GET /api/ewi-code/guides/{invalid_id} returns 404"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides/000000000000000000000000", headers=auth_headers)
        assert response.status_code == 404


class TestEwiCodePDF:
    """Tests for PDF download endpoint"""
    
    def test_pdf_download_requires_auth(self):
        """GET /api/ewi-code/guides/{id}/pdf requires authentication"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides/69df744a3613f878ca807593/pdf")
        assert response.status_code == 401
    
    def test_pdf_download_returns_pdf(self, auth_headers):
        """GET /api/ewi-code/guides/{id}/pdf returns valid PDF"""
        # Get a guide ID
        list_response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        guides = list_response.json()
        guide_id = guides[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides/{guide_id}/pdf", headers=auth_headers)
        assert response.status_code == 200
        assert response.headers.get("Content-Type") == "application/pdf"
        # Check PDF magic bytes
        assert response.content[:4] == b'%PDF'
    
    def test_pdf_has_content_disposition(self, auth_headers):
        """PDF response has Content-Disposition header"""
        list_response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        guides = list_response.json()
        guide_id = guides[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/ewi-code/guides/{guide_id}/pdf", headers=auth_headers)
        assert "Content-Disposition" in response.headers
        assert "attachment" in response.headers["Content-Disposition"]


class TestEwiCodeDuplicate:
    """Tests for guide duplication endpoint"""
    
    def test_duplicate_requires_auth(self):
        """POST /api/ewi-code/guides/{id}/duplicate requires authentication"""
        response = requests.post(f"{BASE_URL}/api/ewi-code/guides/69df744a3613f878ca807593/duplicate")
        assert response.status_code == 401
    
    def test_duplicate_creates_copy(self, auth_headers):
        """POST /api/ewi-code/guides/{id}/duplicate creates a copy"""
        # Get a guide ID
        list_response = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        guides = list_response.json()
        original_count = len(guides)
        guide_id = guides[0]["id"]
        original_name = guides[0]["company_name"]
        
        # Duplicate
        response = requests.post(f"{BASE_URL}/api/ewi-code/guides/{guide_id}/duplicate", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert data["id"] != guide_id
        assert "(Copy)" in data["company_name"]
        
        # Verify count increased
        list_response2 = requests.get(f"{BASE_URL}/api/ewi-code/guides", headers=auth_headers)
        assert len(list_response2.json()) == original_count + 1


class TestEwiCodeCheckout:
    """Tests for checkout endpoint"""
    
    def test_checkout_requires_auth(self):
        """POST /api/ewi-code/checkout requires authentication"""
        response = requests.post(f"{BASE_URL}/api/ewi-code/checkout", json={
            "tier": "core",
            "origin_url": "https://example.com"
        })
        assert response.status_code == 401
    
    def test_checkout_invalid_tier(self, auth_headers):
        """POST /api/ewi-code/checkout rejects invalid tier"""
        response = requests.post(f"{BASE_URL}/api/ewi-code/checkout", json={
            "tier": "invalid_tier",
            "origin_url": "https://example.com"
        }, headers=auth_headers)
        assert response.status_code == 400
    
    def test_checkout_creates_stripe_session(self, auth_headers):
        """POST /api/ewi-code/checkout creates Stripe checkout session"""
        response = requests.post(f"{BASE_URL}/api/ewi-code/checkout", json={
            "tier": "core",
            "origin_url": "https://corporate-attire-2.preview.emergentagent.com"
        }, headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "url" in data
        assert "session_id" in data
        assert "checkout.stripe.com" in data["url"]


class TestEwiCodeCompanyProfile:
    """Tests for company profile endpoints"""
    
    def test_get_company_profile(self, auth_headers):
        """GET /api/ewi-code/company-profile returns profile or empty"""
        response = requests.get(f"{BASE_URL}/api/ewi-code/company-profile", headers=auth_headers)
        assert response.status_code == 200
        # May be empty dict if no profile saved
        assert isinstance(response.json(), dict)
    
    def test_save_company_profile(self, auth_headers):
        """POST /api/ewi-code/company-profile saves profile"""
        response = requests.post(f"{BASE_URL}/api/ewi-code/company-profile", json={
            "company_name": "Test Company",
            "brand_colors": ["#000000", "#C5A880"],
            "tagline": "Test Tagline"
        }, headers=auth_headers)
        assert response.status_code == 200
        assert response.json().get("message") == "Company profile saved"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
